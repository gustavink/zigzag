const fs = require("node:fs/promises");
const path = require("node:path");
const { Pool } = require("pg");
const { imageContentType } = require("./store-storage");

const collections = [
  { key: "categories", table: "zz_categories" },
  { key: "products", table: "zz_products", links: [["category_id", "categories", "category"]] },
  { key: "vipPlans", table: "zz_vip_plans" },
  { key: "events", table: "zz_events", links: [["product_id", "products", "productId"]] },
  { key: "customers", table: "zz_customers", optional: true, derived: true },
  { key: "coupons", table: "zz_coupons", optional: true },
  { key: "orders", table: "zz_orders", links: [["customer_id", "customers", "customerId", "discordUser.id"]] },
  { key: "deliveries", table: "zz_deliveries", optional: true, derived: true,
    links: [["order_id", "orders", "orderId"]] },
  { key: "vipSubscriptions", table: "zz_vip_subscriptions", optional: true,
    links: [["customer_id", "customers", "customerId"], ["plan_id", "vipPlans", "planId"]] },
  { key: "vipRenewals", table: "zz_vip_renewals", optional: true,
    links: [["subscription_id", "vipSubscriptions", "subscriptionId"]] },
];

function splitStore(store) {
  const extra = { ...store };
  const ids = {};
  for (const { key, optional } of collections) {
    if (!Array.isArray(store[key])) {
      if (!optional) throw new Error(`Coleção ausente: ${key}`);
      ids[key] = new Set();
      continue;
    }
    ids[key] = new Set();
    for (const item of store[key]) {
      if (!item || item.id == null || ids[key].has(String(item.id))) {
        throw new Error(`ID ausente ou duplicado em ${key}`);
      }
      ids[key].add(String(item.id));
    }
    if (optional) extra[key] = [];
    else delete extra[key];
  }
  return { extra, ids };
}

function createPostgresStore(connectionString, suppliedPool) {
  if (!connectionString && !suppliedPool) throw new Error("Conexão PostgreSQL não configurada.");
  const pool = suppliedPool || new Pool({ connectionString, max: 5, connectionTimeoutMillis: 15000 });
  pool.on("error", () => console.error("Falha em conexão ociosa com PostgreSQL."));
  const revisions = new WeakMap();

  async function transaction(fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async function migrate() {
    const directory = path.join(__dirname, "migrations");
    const files = (await fs.readdir(directory)).filter((file) => /^\d+_.*\.sql$/.test(file)).sort();
    await transaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(87420193)");
      await client.query("CREATE TABLE IF NOT EXISTS zz_schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
      for (const file of files) {
        const applied = await client.query("SELECT name FROM zz_schema_migrations WHERE name = $1", [file]);
        if (applied.rowCount) continue;
        await client.query(await fs.readFile(path.join(directory, file), "utf8"));
        await client.query("INSERT INTO zz_schema_migrations (name) VALUES ($1)", [file]);
      }
    });
  }

  async function saveCollections(client, store) {
    const { ids } = splitStore(store);
    const projected = Object.fromEntries(collections.map(({ key }) => [key, Array.isArray(store[key]) ? [...store[key]] : []]));
    const explicit = Object.fromEntries(collections.map(({ key }) => [key, projected[key].length]));
    for (const order of projected.orders) {
      const user = order.discordUser;
      if (user && user.id != null && !ids.customers.has(String(user.id))) {
        const customer = { id: user.id };
        for (const field of ["username", "avatar", "email"]) if (user[field] != null) customer[field] = user[field];
        if (order.cityUserId != null) customer.cityUserId = order.cityUserId;
        projected.customers.push(customer);
        ids.customers.add(String(user.id));
      }
      if (order.deliveryStatus != null || order.deliveryError != null) {
        const id = `order:${order.id}`;
        if (!ids.deliveries.has(id)) {
          projected.deliveries.push({ id, orderId: order.id, status: order.deliveryStatus ?? null,
            cityUserId: order.cityUserId ?? null, error: order.deliveryError ?? null });
          ids.deliveries.add(id);
        }
      }
    }
    for (const { table } of [...collections].reverse()) await client.query(`DELETE FROM ${table}`);
    for (const { key, table, links = [], derived } of collections) {
      const rows = projected[key].map((item, index) => ({
        id: String(item.id),
        sort_index: index,
        payload: item,
        derived: index >= explicit[key],
        ...Object.fromEntries(links.map(([column, target, ...paths]) => {
          const value = paths.map((field) => field.split(".").reduce((part, segment) => part?.[segment], item))
            .find((candidate) => candidate != null && ids[target].has(String(candidate)));
          return [column, value == null ? null : String(value)];
        })),
      }));
      const columns = ["id", "sort_index", "payload", ...(derived ? ["derived"] : []), ...links.map(([column]) => column)].join(", ");
      const types = ["id text", "sort_index integer", "payload jsonb", ...(derived ? ["derived boolean"] : []),
        ...links.map(([column]) => `${column} text`)].join(", ");
      await client.query(
        `INSERT INTO ${table} (${columns}) SELECT ${columns}
         FROM jsonb_to_recordset($1::jsonb) AS r(${types})`,
        [JSON.stringify(rows)],
      );
    }
  }

  async function initialize(loadSeed) {
    await migrate();
    const result = await pool.query("SELECT revision FROM zz_store_state WHERE singleton = true");
    if (result.rowCount) return;
    if (!loadSeed) throw new Error("Importe uma cópia atual da loja antes de iniciar.");
    const { store, images } = await loadSeed();
    try {
      await importStore(store, images);
    } catch (error) {
      // Outra instância pode ter concluído a importação ao mesmo tempo.
      const initialized = await pool.query("SELECT revision FROM zz_store_state WHERE singleton = true");
      if (!initialized.rowCount) throw error;
    }
  }

  async function read() {
    const fragments = collections.filter(({ optional }) => !optional).map(({ key, table }) =>
      `'${key}', COALESCE((SELECT jsonb_agg(payload ORDER BY sort_index) FROM ${table}), '[]'::jsonb)`);
    const optional = collections.filter((entry) => entry.optional).map(({ key, table, derived }) =>
      `CASE WHEN jsonb_typeof(extra->'${key}') = 'array' THEN jsonb_build_object('${key}',
       COALESCE((SELECT jsonb_agg(payload ORDER BY sort_index) FROM ${table}${derived ? " WHERE NOT derived" : ""}), '[]'::jsonb))
       ELSE '{}'::jsonb END`);
    const result = await pool.query(
      `SELECT revision, extra || jsonb_build_object(${fragments.join(", ")}) ${optional.map((part) => `|| ${part}`).join(" ")} AS store
       FROM zz_store_state WHERE singleton = true`,
    );
    if (!result.rowCount) throw new Error("Dados da loja ausentes.");
    const { revision, store } = result.rows[0];
    revisions.set(store, String(revision));
    return store;
  }

  async function write(store) {
    const revision = revisions.get(store);
    if (revision == null) throw new Error("Carregue os dados antes de salvar.");
    const { extra } = splitStore(store);
    const nextRevision = await transaction(async (client) => {
      const update = await client.query(
        "UPDATE zz_store_state SET revision = revision + 1, extra = $1::jsonb WHERE singleton = true AND revision = $2 RETURNING revision",
        [JSON.stringify(extra), revision],
      );
      if (!update.rowCount) {
        const error = new Error("Os dados mudaram. Atualize a página e tente novamente.");
        error.statusCode = 409;
        throw error;
      }
      await saveCollections(client, store);
      await client.query("INSERT INTO zz_store_snapshots (revision, payload) VALUES ($1, $2::jsonb)",
        [update.rows[0].revision, JSON.stringify(store)]);
      return String(update.rows[0].revision);
    });
    revisions.set(store, nextRevision);
  }

  async function importStore(store, images = []) {
    const { extra } = splitStore(store);
    await migrate();
    await transaction(async (client) => {
      const insert = await client.query(
        "INSERT INTO zz_store_state (singleton, revision, extra) VALUES (true, 0, $1::jsonb) ON CONFLICT DO NOTHING RETURNING revision",
        [JSON.stringify(extra)],
      );
      if (!insert.rowCount) throw new Error("O banco já contém dados da loja. Importação interrompida.");
      await saveCollections(client, store);
      for (const image of images) {
        const contentType = imageContentType(image.filename);
        if (!contentType || !Buffer.isBuffer(image.content)) throw new Error("Imagem inválida na importação.");
        await client.query("INSERT INTO zz_images (filename, content_type, content) VALUES ($1, $2, $3)",
          [image.filename, contentType, image.content]);
      }
      await client.query("INSERT INTO zz_store_snapshots (revision, payload) VALUES (0, $1::jsonb)", [JSON.stringify(store)]);
    });
  }

  async function putImage(filename, content) {
    const contentType = imageContentType(filename);
    if (!contentType || !Buffer.isBuffer(content)) throw new Error("Imagem inválida.");
    await pool.query("INSERT INTO zz_images (filename, content_type, content) VALUES ($1, $2, $3)",
      [filename, contentType, content]);
  }

  async function getImage(filename) {
    if (!imageContentType(filename)) return null;
    const result = await pool.query("SELECT content_type, content FROM zz_images WHERE filename = $1", [filename]);
    return result.rowCount ? { contentType: result.rows[0].content_type, content: Buffer.from(result.rows[0].content) } : null;
  }

  async function exportStore(revision) {
    return transaction(async (client) => {
      await client.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      const result = revision == null
        ? await client.query("SELECT payload FROM zz_store_snapshots ORDER BY revision DESC LIMIT 1")
        : await client.query("SELECT payload FROM zz_store_snapshots WHERE revision = $1", [revision]);
      if (!result.rowCount) throw new Error("Nenhum snapshot disponível.");
      const images = await client.query("SELECT filename, content FROM zz_images ORDER BY filename");
      return { format: "zigzag-backup-v1", store: result.rows[0].payload,
        images: images.rows.map(({ filename, content }) => ({ filename, base64: Buffer.from(content).toString("base64") })) };
    });
  }

  return { initialize, migrate, read, write, importStore, putImage, getImage, exportStore, close: () => pool.end() };
}

module.exports = { createPostgresStore, splitStore };
