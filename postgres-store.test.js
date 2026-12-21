const test = require("node:test");
const assert = require("node:assert/strict");
const { createPostgresStore, splitStore } = require("./postgres-store");
const { imageReferences } = require("./store-db");
const fs = require("node:fs/promises");
const path = require("node:path");

test("preserva campos adicionais e rejeita IDs repetidos", () => {
  const store = { categories: [], products: [], vipPlans: [], events: [], orders: [], settings: { title: "Loja" } };
  assert.deepEqual(splitStore(store).extra, { settings: { title: "Loja" } });
  store.products = [{ id: "a" }, { id: "a" }];
  assert.throws(() => splitStore(store));
  assert.deepEqual([...imageReferences({ image: "/assets/uploads/abc123.png" })], ["abc123.png"]);
});

test("migra, importa, salva, detecta conflito e exporta em PostgreSQL local", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  async function query(sql, params) {
    if (!params && sql.includes(";")) {
      await pg.exec(sql);
      return { rows: [], rowCount: 0 };
    }
    const result = await pg.query(sql, params);
    return { rows: result.rows, rowCount: result.rows.length || result.affectedRows || 0 };
  }
  const pool = {
    on() {}, query,
    async connect() { return { query, release() {} }; },
    async end() { await pg.close(); },
  };
  const db = createPostgresStore(null, pool);
  const store = {
    categories: [{ id: "c", name: "Categoria" }],
    products: [{ id: "p", category: "c", price: 49.99, image: "/assets/uploads/abc123.png" }],
    vipPlans: [{ id: "v" }], events: [{ id: "e", productId: "p" }],
    customers: [{ id: "c1", username: "Cliente" }], coupons: [{ id: "coupon" }],
    orders: [{ id: "o", discordUser: { id: "c2", username: "Outro" }, deliveryStatus: "pending",
      status: "pending", custom: { value: 1 } }],
    vipSubscriptions: [{ id: "sub", customerId: "c1", planId: "v" }],
    vipRenewals: [{ id: "renewal", subscriptionId: "sub" }],
    settings: { title: "ZigZag" },
  };
  try {
    await db.migrate();
    await assert.rejects(db.initialize());
    await db.importStore(store, [{ filename: "abc123.png", content: Buffer.from("image") }]);
    await db.initialize();
    const first = await db.read();
    const stale = await db.read();
    assert.deepEqual(first, store);
    assert.equal((await pg.query("SELECT customer_id FROM zz_orders WHERE id = 'o'")).rows[0].customer_id, "c2");
    assert.equal((await pg.query("SELECT count(*)::int AS n FROM zz_deliveries WHERE derived")).rows[0].n, 1);
    first.products[0].price = 59.99;
    await db.write(first);
    await assert.rejects(db.write(stale), { statusCode: 409 });
    await assert.rejects(db.importStore(store));
    const backup = await db.exportStore();
    assert.equal(backup.store.products[0].price, 59.99);
    assert.equal((await db.exportStore(0)).store.products[0].price, 49.99);
    assert.equal(backup.images[0].base64, Buffer.from("image").toString("base64"));
    assert.equal((await db.getImage("abc123.png")).content.toString(), "image");
  } finally {
    await db.close();
  }
});

test("migração preserva coleções de uma versão anterior", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  try {
    await pg.exec(await fs.readFile(path.join(__dirname, "migrations", "001_store.sql"), "utf8"));
    await pg.query("INSERT INTO zz_store_state (singleton, extra) VALUES (true, $1::jsonb)",
      [JSON.stringify({ coupons: [{ id: "coupon" }], customers: [{ id: "customer" }],
        vipSubscriptions: [{ id: "subscription", customerId: "customer" }],
        vipRenewals: [{ id: "renewal", subscriptionId: "subscription" }] })]);
    await pg.query("INSERT INTO zz_orders (id, sort_index, payload) VALUES ('order', 0, $1::jsonb)",
      [JSON.stringify({ id: "order", discordUser: { id: "discord" }, deliveryStatus: "pending" })]);
    await pg.exec(await fs.readFile(path.join(__dirname, "migrations", "002_collections.sql"), "utf8"));
    assert.equal((await pg.query("SELECT id FROM zz_coupons")).rows[0].id, "coupon");
    assert.equal((await pg.query("SELECT customer_id FROM zz_orders")).rows[0].customer_id, "discord");
    assert.equal((await pg.query("SELECT subscription_id FROM zz_vip_renewals")).rows[0].subscription_id, "subscription");
    assert.equal((await pg.query("SELECT count(*)::int AS n FROM zz_deliveries")).rows[0].n, 1);
  } finally { await pg.close(); }
});
