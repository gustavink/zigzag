const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { buildMonthlyDonorRanking } = require("./donor-ranking");
const { validateVipPlans } = require("./vip-plans");
const { discountPercentFromTag, discountedPrice, calculateTotals } = require("./product-pricing");
const {
  MercadoPagoConfig,
  Payment,
  WebhookSignatureValidator,
} = require("mercadopago");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");
const UPLOAD_DIR = path.join(ROOT, "assets", "uploads");
const MAX_JSON_BYTES = 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const sessions = new Map();
const loginAttempts = new Map();

function loadEnvFile() {
  const envFile = path.join(ROOT, ".env");
  if (!fs.existsSync(envFile)) return;

  for (const rawLine of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) continue;

    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
    if (!process.env[key]) process.env[key] = value;
  }
}

function adminSessionCookie(token, maxAge = SESSION_TTL_MS / 1000) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `zigzag_admin=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

loadEnvFile();

const PORT = Number(process.env.PORT || 8000);
const discordConfig = {
  clientId: process.env.DISCORD_CLIENT_ID || "",
  clientSecret: process.env.DISCORD_CLIENT_SECRET || "",
  redirectUri: process.env.DISCORD_REDIRECT_URI || "",
  guildId: process.env.DISCORD_GUILD_ID || "",
  botToken: process.env.DISCORD_BOT_TOKEN || "",
};
const mercadoPagoAccessToken = process.env.MP_ACCESS_TOKEN || "";
const mercadoPagoWebhookSecret = process.env.MP_WEBHOOK_SECRET || "";
const cityDeliveryUrl = process.env.CITY_DELIVERY_URL?.trim() || "";
const cityDeliveryToken = process.env.CITY_DELIVERY_TOKEN || "";
const mercadoPagoMode = process.env.MP_MODE || (process.env.NODE_ENV === "production" ? "production" : "test");
const allowLivePaymentsInDevelopment = process.env.MP_ALLOW_LIVE_PAYMENTS_IN_DEVELOPMENT === "true";
const mercadoPagoTokenMatchesMode = mercadoPagoMode === "test"
  ? /^TEST-/i.test(mercadoPagoAccessToken)
  : mercadoPagoMode === "production"
    && (process.env.NODE_ENV === "production" || allowLivePaymentsInDevelopment)
    && /^APP_USR-/i.test(mercadoPagoAccessToken);
const mercadoPagoClient = mercadoPagoTokenMatchesMode
  ? new MercadoPagoConfig({ accessToken: mercadoPagoAccessToken })
  : null;
if (mercadoPagoAccessToken && !mercadoPagoClient) {
  console.error("MP_ACCESS_TOKEN não corresponde ao MP_MODE ou o modo de produção local não foi autorizado; pagamentos desativados.");
}

const webhookDeliveryCache = new Set();
const paymentsInProgress = new Set();
const configuredFeePercent = process.env.PAYMENT_PROCESSING_FEE_PERCENT === undefined
  ? 3
  : Number(process.env.PAYMENT_PROCESSING_FEE_PERCENT);
const paymentProcessingFeePercent = Number.isFinite(configuredFeePercent) && configuredFeePercent >= 0 && configuredFeePercent <= 100
  ? configuredFeePercent
  : 3;
const discordOrderWebhook = process.env.DISCORD_ORDER_WEBHOOK_URL || "";
const adminUsername = process.env.ADMIN_USERNAME || "admin";
const adminPassword = process.env.ADMIN_PASSWORD || "";
const adminSalt = crypto.randomBytes(16);
const adminPasswordHash = adminPassword.length >= 14
  ? crypto.scryptSync(adminPassword, adminSalt, 64)
  : null;

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml; charset=utf-8",
};

function send(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...headers,
  });
  response.end(JSON.stringify(body));
}

function fail(response, status, message) {
  send(response, status, { error: message });
}

function parseCookies(request) {
  return Object.fromEntries(
    (request.headers.cookie || "")
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      }),
  );
}

function sessionCookie(token, maxAge = SESSION_TTL_MS / 1000) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `zigzag_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function oauthStateCookie(state, maxAge = 300) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `zigzag_oauth_state=${encodeURIComponent(state)}; Path=/auth/discord; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function createSession(values) {
  const token = crypto.randomBytes(32).toString("base64url");
  sessions.set(token, { ...values, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getSession(request) {
  const token = parseCookies(request).zigzag_session;
  if (!token) return null;

  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return session;
}

function requireSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

function requireAdmin(request, response) {
  const token = parseCookies(request).zigzag_admin;
  const session = token ? sessions.get(token) : null;
  if (!session || !session.admin) {
    fail(response, 401, "Faça login como administrador para continuar.");
    return false;
  }
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    fail(response, 401, "Sua sessão expirou. Entre novamente.");
    return false;
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return true;
}

const { createStoreStorage } = require("./store-storage");
const storage = process.env.DATABASE_URL
  ? require("./postgres-store").createPostgresStore(process.env.DATABASE_URL)
  : createStoreStorage({ filePath: STORE_FILE, uploadDir: UPLOAD_DIR });
const readStore = () => storage.read();
const writeStore = (store) => storage.write(store);

async function readBody(request, limit = MAX_JSON_BYTES) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > limit) {
      const error = new Error("O arquivo enviado ultrapassa o limite permitido.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(request) {
  const rawBody = await readBody(request);
  try {
    return JSON.parse(rawBody.toString("utf8"));
  } catch {
    const error = new Error("Envie um JSON válido.");
    error.statusCode = 400;
    throw error;
  }
}

function text(value, maximum = 180) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function safeId(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(value);
}

function cleanIdList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry) => typeof entry === "string" && /^\d{17,20}$/.test(entry)))];
}

function validateProduct(product, store) {
  if (!product || !safeId(product.id)) throw new Error("O identificador do produto é inválido.");
  if (store.vipPlans?.some((plan) => plan.id === product.id)) throw new Error("O ID do produto não pode repetir o ID de um plano VIP.");
  const name = text(product.name, 100);
  const description = text(product.description, 240);
  const price = Number(product.price);
  const category = text(product.category, 60);
  if (!name || !description || !category) throw new Error("Preencha nome, descrição e categoria.");
  if (!Number.isFinite(price) || price < 0 || price > 10000000) throw new Error("Informe um preço válido.");
  if (!store.categories.some((entry) => entry.id === category)) throw new Error("Selecione uma categoria existente.");
  const image = text(product.image, 180);
  if (image && !/^\/assets\/uploads\/[a-f0-9-]+\.(png|jpe?g|webp)$/.test(image)) {
    throw new Error("A imagem selecionada não é válida.");
  }

  return {
    id: product.id,
    name,
    description,
    price: Math.round(price * 100) / 100,
    category,
    tag: text(product.tag, 30),
    discountPercent: discountPercentFromTag(product.tag),
    artClass: ["art-vip", "art-slots", "art-arcade", "art-spectral", "art-angel", "art-rabbit", "art-id", "art-coins", "art-keys"].includes(product.artClass)
      ? product.artClass
      : "art-vip",
    artSymbol: text(product.artSymbol, 8),
    artTitle: text(product.artTitle || name, 80),
    artCaption: text(product.artCaption, 80),
    image,
    active: product.active !== false,
    featured: product.featured === true,
    requiredDiscordRoleIds: cleanIdList(product.requiredDiscordRoleIds),
    rewardDiscordRoleIds: cleanIdList(product.rewardDiscordRoleIds),
  };
}

function validateEvent(event, store) {
  if (!event || !safeId(event.id)) throw new Error("O identificador do evento é inválido.");
  const title = text(event.title, 80);
  const productId = text(event.productId, 60);
  if (!title) throw new Error("Informe um título para o evento.");
  if (productId && !store.products.some((product) => product.id === productId)) {
    throw new Error("O produto associado ao evento não existe.");
  }
  const image = text(event.image, 180);
  if (image && !/^\/assets\/uploads\/[a-f0-9-]+\.(png|jpe?g|webp)$/.test(image)) {
    throw new Error("A imagem do evento não é válida.");
  }
  return {
    id: event.id,
    eyebrow: text(event.eyebrow, 60),
    title,
    description: text(event.description, 240),
    buttonText: text(event.buttonText, 40) || "VER OFERTA",
    productId,
    image,
    active: event.active !== false,
  };
}

async function discordFetch(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const error = new Error(`O Discord respondeu com status ${response.status}.`);
    error.statusCode = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

async function fetchDiscordMember(userId, accessToken) {
  let member;
  if (discordConfig.botToken && discordConfig.guildId) {
    member = await discordFetch(
      `https://discord.com/api/v10/guilds/${discordConfig.guildId}/members/${userId}`,
      { headers: { Authorization: `Bot ${discordConfig.botToken}` } },
    );
  } else if (accessToken && discordConfig.guildId) {
    member = await discordFetch(
      `https://discord.com/api/v10/users/@me/guilds/${discordConfig.guildId}/member`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  } else {
    return { roles: [], roleNames: [], isMember: false };
  }
  const roles = member.roles || [];
  let roleNames = [];
  if (discordConfig.botToken && roles.length) {
    try {
      const guildRoles = await discordFetch(
        `https://discord.com/api/v10/guilds/${discordConfig.guildId}/roles`,
        { headers: { Authorization: `Bot ${discordConfig.botToken}` } },
      );
      const roleById = new Map(guildRoles.map((role) => [role.id, role.name]));
      roleNames = roles.map((roleId) => roleById.get(roleId)).filter(Boolean);
    } catch (error) {
      console.error("Não foi possível carregar os nomes dos cargos Discord:", error.message);
    }
  }
  return { roles, roleNames, isMember: true };
}

function publicStore(store) {
  return {
    categories: store.categories,
    products: store.products.filter((product) => product.active).map((product) => ({
      ...product,
      discountPercent: discountPercentFromTag(product.tag),
    })),
    vipPlans: (Array.isArray(store.vipPlans) ? store.vipPlans : [])
      .filter((plan) => plan.active)
      .sort((left, right) => left.sortOrder - right.sortOrder),
    events: store.events.filter((event) => event.active),
    discordEnabled: Boolean(discordConfig.clientId && discordConfig.clientSecret && discordConfig.redirectUri),
    pixConfigured: Boolean(mercadoPagoClient),
    mercadoPagoConfigured: Boolean(mercadoPagoClient),
    mercadoPagoMode,
    cityDeliveryConfigured: Boolean(cityDeliveryUrl),
    paymentProcessingFeePercent,
    discordGuildName: process.env.DISCORD_GUILD_NAME || "servidor Discord",
  };
}

function serveFile(request, response, pathname) {
  const route = pathname === "/" ? "index.html" : pathname === "/admin" ? "admin.html" : pathname.slice(1);
  const filePath = path.resolve(ROOT, route);
  if (!filePath.startsWith(`${ROOT}${path.sep}`)) return fail(response, 403, "Acesso negado.");

  let stats;
  try {
    stats = fs.statSync(filePath);
  } catch {
    return fail(response, 404, "Arquivo não encontrado.");
  }
  if (!stats.isFile()) return fail(response, 404, "Arquivo não encontrado.");

  const extension = path.extname(filePath).toLowerCase();
  response.writeHead(200, {
    "Cache-Control": [".html", ".js", ".css"].includes(extension) ? "no-cache" : "public, max-age=3600",
    "Content-Type": mimeTypes[extension] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self' https://discord.com https://discordapp.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  });
  if (request.method === "HEAD") return response.end();
  fs.createReadStream(filePath).pipe(response);
}

async function markOrderPaid(order) {
  if (order.status === "paid") {
    await deliverCityOrder(order.id);
    return;
  }
  const store = (await readStore());
  const persistedOrder = store.orders.find((entry) => entry.id === order.id);
  if (!persistedOrder || persistedOrder.status === "paid") return;

  const rewardRoles = [...new Set(persistedOrder.items.flatMap((item) => {
    return store.products.find((product) => product.id === item.productId)?.rewardDiscordRoleIds || [];
  }))];
  persistedOrder.status = "paid";
  persistedOrder.paidAt = new Date().toISOString();
  const discordRewardsConfigured = Boolean(discordConfig.botToken && discordConfig.guildId);
  persistedOrder.roleStatus = rewardRoles.length
    ? discordRewardsConfigured ? "pending" : "failed"
    : "not_required";
  if (rewardRoles.length && !discordRewardsConfigured) {
    persistedOrder.roleError = "Configure o bot Discord e o servidor antes de liberar os cargos.";
  }
  persistedOrder.deliveryStatus = cityDeliveryUrl ? "pending" : "not_configured";
  await writeStore(store);

  if (rewardRoles.length && discordRewardsConfigured) {
    try {
      for (const roleId of rewardRoles) {
        await discordFetch(
          `https://discord.com/api/v10/guilds/${discordConfig.guildId}/members/${persistedOrder.discordUser.id}/roles/${roleId}`,
          { method: "PUT", headers: { Authorization: `Bot ${discordConfig.botToken}` } },
        );
      }
      persistedOrder.roleStatus = "granted";
    } catch (error) {
      persistedOrder.roleStatus = "failed";
      persistedOrder.roleError = error.message;
    }
    await writeStore(store);
  }
  await deliverCityOrder(persistedOrder.id);
}

const cityDeliveriesInProgress = new Set();

async function deliverCityOrder(orderId) {
  if (!cityDeliveryUrl || cityDeliveriesInProgress.has(orderId)) return;
  const store = (await readStore());
  const order = store.orders.find((entry) => entry.id === orderId);
  if (!order || order.status !== "paid" || order.deliveryStatus === "delivered") return;
  if (!/^\d{1,12}$/.test(String(order.cityUserId || ""))) {
    order.deliveryStatus = "failed";
    order.deliveryError = "O pedido não contém um ID válido da cidade.";
    await writeStore(store);
    return;
  }
  cityDeliveriesInProgress.add(orderId);
  order.deliveryStatus = "sending";
  order.deliveryError = "";
  await writeStore(store);
  try {
    const response = await fetch(cityDeliveryUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": order.id,
        ...(cityDeliveryToken ? { Authorization: `Bearer ${cityDeliveryToken}` } : {}),
      },
      body: JSON.stringify({
        orderId: order.id,
        cityUserId: order.cityUserId,
        items: order.items.map(({ productId, name, quantity }) => ({ productId, name, quantity })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`API da cidade respondeu HTTP ${response.status}.`);
    const latest = (await readStore());
    const latestOrder = latest.orders.find((entry) => entry.id === orderId);
    if (latestOrder) {
      latestOrder.deliveryStatus = "delivered";
      latestOrder.deliveredAt = new Date().toISOString();
      latestOrder.deliveryError = "";
      await writeStore(latest);
    }
  } catch (error) {
    const latest = (await readStore());
    const latestOrder = latest.orders.find((entry) => entry.id === orderId);
    if (latestOrder) {
      latestOrder.deliveryStatus = "failed";
      latestOrder.deliveryError = error.message;
      await writeStore(latest);
    }
    console.error("Falha ao entregar pedido na cidade:", error.message);
  } finally {
    cityDeliveriesInProgress.delete(orderId);
  }
}

async function confirmMercadoPagoPayment(order, paymentData) {
  if (!order || paymentData.status !== "approved") return false;
  const paidAmount = Number(paymentData.transaction_amount);
  const expectedAmount = Number(order.total);
  if (paymentData.external_reference !== order.id
      || paymentData.currency_id !== "BRL"
      || paymentData.payment_method_id !== "pix"
      || (order.mercadoPagoPaymentId && String(paymentData.id) !== String(order.mercadoPagoPaymentId))
      || !Number.isFinite(paidAmount)
      || Math.round(paidAmount * 100) !== Math.round(expectedAmount * 100)) {
    console.error("Pagamento aprovado não corresponde ao pedido:", order.id);
    return false;
  }
  const store = (await readStore());
  const persistedOrder = store.orders.find((entry) => entry.id === order.id);
  if (!persistedOrder) return false;
  persistedOrder.mercadoPagoPaymentId = String(paymentData.id);
  persistedOrder.mercadoPagoStatus = paymentData.status;
  persistedOrder.mercadoPagoStatusDetail = paymentData.status_detail || "";
  persistedOrder.mercadoPagoPaidAmount = paidAmount;
  await writeStore(store);
  await markOrderPaid(persistedOrder);
  return true;
}

async function reconcilePendingPayments() {
  if (!mercadoPagoClient) return;
  const pendingOrders = (await readStore()).orders
    .filter((order) => order.status === "pending" && order.paymentProvider === "mercadopago-pix" && order.mercadoPagoPaymentId)
    .slice(0, 50);
  for (const order of pendingOrders) {
    if (paymentsInProgress.has(order.id)) continue;
    paymentsInProgress.add(order.id);
    try {
      const payment = await new Payment(mercadoPagoClient).get({ id: order.mercadoPagoPaymentId });
      if (payment.status === "approved") {
        await confirmMercadoPagoPayment(order, payment);
      } else {
        const store = (await readStore());
        const persistedOrder = store.orders.find((entry) => entry.id === order.id);
        if (persistedOrder) {
          persistedOrder.mercadoPagoStatus = payment.status || "pending";
          persistedOrder.mercadoPagoStatusDetail = payment.status_detail || "";
          if (["expired", "cancelled", "rejected"].includes(payment.status)) persistedOrder.status = payment.status;
          await writeStore(store);
        }
      }
    } catch (error) {
      console.error("Falha ao reconciliar Pix pendente:", error.message);
    } finally {
      paymentsInProgress.delete(order.id);
    }
  }
}

async function handleApi(request, response, url) {
  const { pathname } = url;
  if (pathname.startsWith("/api/admin/") &&
      pathname !== "/api/admin/login" &&
      pathname !== "/api/admin/session" &&
      !requireAdmin(request, response)) return;

  if (request.method === "GET" && pathname === "/api/storefront") {
    return send(response, 200, publicStore((await readStore())));
  }

  if (request.method === "GET" && pathname === "/api/leaderboard") {
    const store = (await readStore());
    const ranking = buildMonthlyDonorRanking(store.orders);
    return send(response, 200, {
      ...ranking,
      donors: ranking.donors.map(({ total, ...donor }) => donor),
    });
  }

  if (request.method === "GET" && pathname === "/api/auth/me") {
    const session = getSession(request);
    const publicDiscordUser = session?.discordUser ? {
      id: session.discordUser.id,
      username: session.discordUser.username,
      displayName: session.discordUser.displayName || session.discordUser.username,
      avatar: session.discordUser.avatar || "",
      email: session.discordUser.email || "",
    } : null;
    return send(response, 200, {
      user: publicDiscordUser,
      roles: session?.discordRoles || [],
      roleNames: session?.discordRoleNames || [],
      isMember: session?.isGuildMember || false,
      guildConfigured: Boolean(discordConfig.guildId),
      discordEnabled: Boolean(discordConfig.clientId && discordConfig.clientSecret && discordConfig.redirectUri),
    });
  }

  if (request.method === "POST" && pathname === "/api/auth/logout") {
    const token = parseCookies(request).zigzag_session;
    if (token) sessions.delete(token);
    return send(response, 200, { ok: true }, {
      "Set-Cookie": sessionCookie("", 0),
    });
  }

  if (request.method === "GET" && pathname === "/api/admin/session") {
    const token = parseCookies(request).zigzag_admin;
    const session = token ? sessions.get(token) : null;
    const authenticated = Boolean(session?.admin && session.expiresAt > Date.now());
    if (session?.admin) {
      if (authenticated) session.expiresAt = Date.now() + SESSION_TTL_MS;
      else sessions.delete(token);
    }
    return send(response, 200, { authenticated });
  }

  if (request.method === "POST" && pathname === "/api/admin/login") {
    if (!requireSameOrigin(request)) return fail(response, 403, "Origem não autorizada.");
    const ip = request.socket.remoteAddress || "unknown";
    const attempt = loginAttempts.get(ip) || { count: 0, resetAt: Date.now() + 60_000 };
    if (attempt.resetAt <= Date.now()) {
      attempt.count = 0;
      attempt.resetAt = Date.now() + 60_000;
    }
    if (attempt.count >= 5) return fail(response, 429, "Muitas tentativas. Aguarde um minuto e tente novamente.");

    const body = await readJson(request);
    const password = typeof body.password === "string" ? body.password.slice(0, 256) : "";
    if (!adminPasswordHash) return fail(response, 503, "Configure uma senha de administrador de pelo menos 14 caracteres no arquivo .env.");
    const providedHash = crypto.scryptSync(password, adminSalt, 64);
    const usernameMatches = typeof body.username === "string" && body.username === adminUsername;
    if (!usernameMatches || !crypto.timingSafeEqual(providedHash, adminPasswordHash)) {
      attempt.count += 1;
      loginAttempts.set(ip, attempt);
      return fail(response, 401, "Usuário ou senha incorretos.");
    }
    loginAttempts.delete(ip);
    const token = createSession({ admin: true });
    return send(response, 200, { ok: true }, { "Set-Cookie": adminSessionCookie(token) });
  }

  if (request.method === "POST" && pathname === "/api/admin/logout") {
    const token = parseCookies(request).zigzag_admin;
    if (token) sessions.delete(token);
    return send(response, 200, { ok: true }, {
      "Set-Cookie": adminSessionCookie("", 0),
    });
  }

  if (pathname.startsWith("/api/admin/") && !requireSameOrigin(request)) {
    return fail(response, 403, "Origem não autorizada.");
  }

  if (request.method === "GET" && pathname === "/api/admin/store") {
    const store = (await readStore());
    return send(response, 200, {
      ...store,
      configuration: {
        discordEnabled: Boolean(discordConfig.clientId && discordConfig.clientSecret && discordConfig.redirectUri),
        discordBotEnabled: Boolean(discordConfig.botToken && discordConfig.guildId),
        pixConfigured: Boolean(mercadoPagoClient),
        mercadoPagoConfigured: Boolean(mercadoPagoClient),
        mercadoPagoMode,
        cityDeliveryConfigured: Boolean(cityDeliveryUrl),
      },
    });
  }

  if (request.method === "PUT" && pathname === "/api/admin/categories") {
    const body = await readJson(request);
    if (!Array.isArray(body.categories) || body.categories.length > 30) return fail(response, 400, "Lista de categorias inválida.");
    const store = (await readStore());
    const categories = body.categories.map((category) => {
      const id = text(category.id, 60);
      const name = text(category.name, 60);
      if (!safeId(id) || !name) throw new Error("Cada categoria precisa de um ID e nome válidos.");
      return { id, name };
    });
    const categoryIds = new Set(categories.map((category) => category.id));
    if (categoryIds.size !== categories.length) return fail(response, 400, "Os IDs das categorias não podem se repetir.");
    if (store.products.some((product) => !categoryIds.has(product.category))) {
      return fail(response, 409, "Não é possível excluir uma categoria que ainda tem produtos.");
    }
    store.categories = categories;
    await writeStore(store);
    return send(response, 200, { categories });
  }

  const productCategoryChange = pathname.match(/^\/api\/admin\/products\/([a-z0-9-]+)\/category$/);
  if (request.method === "PATCH" && productCategoryChange) {
    const body = await readJson(request);
    const store = (await readStore());
    const product = store.products.find((entry) => entry.id === productCategoryChange[1]);
    if (!product) return fail(response, 404, "Produto não encontrado.");
    const category = text(body.category, 60);
    if (!store.categories.some((entry) => entry.id === category)) {
      return fail(response, 400, "Selecione uma categoria existente.");
    }
    product.category = category;
    await writeStore(store);
    return send(response, 200, { product });
  }

  if (request.method === "PUT" && pathname === "/api/admin/products") {
    const body = await readJson(request);
    const store = (await readStore());
    const product = validateProduct(body.product, store);
    const index = store.products.findIndex((entry) => entry.id === product.id);
    if (index >= 0) store.products[index] = product;
    else store.products.push(product);
    await writeStore(store);
    return send(response, 200, { product });
  }

  const productDelete = pathname.match(/^\/api\/admin\/products\/([a-z0-9-]+)$/);
  if (request.method === "DELETE" && productDelete) {
    const store = (await readStore());
    const productId = productDelete[1];
    store.products = store.products.filter((product) => product.id !== productId);
    store.events = store.events.map((event) => event.productId === productId ? { ...event, productId: "" } : event);
    await writeStore(store);
    return send(response, 200, { ok: true });
  }

  if (request.method === "PUT" && pathname === "/api/admin/events") {
    const body = await readJson(request);
    if (!Array.isArray(body.events) || body.events.length > 20) return fail(response, 400, "Lista de eventos inválida.");
    const store = (await readStore());
    const events = body.events.map((event) => validateEvent(event, store));
    if (new Set(events.map((event) => event.id)).size !== events.length) return fail(response, 400, "Os IDs dos eventos não podem se repetir.");
    store.events = events;
    await writeStore(store);
    return send(response, 200, { events });
  }

  if (request.method === "PUT" && pathname === "/api/admin/vip-plans") {
    const body = await readJson(request);
    const store = (await readStore());
    const vipPlans = validateVipPlans(body.vipPlans, store.products.map((product) => product.id));
    store.vipPlans = vipPlans;
    await writeStore(store);
    return send(response, 200, { vipPlans });
  }

  if (request.method === "POST" && pathname === "/api/admin/upload") {
    const contentType = request.headers["content-type"] || "";
    const match = contentType.match(/^image\/(png|jpeg|webp)$/);
    if (!match) return fail(response, 415, "Envie uma imagem PNG, JPG ou WebP.");
    const buffer = await readBody(request, MAX_IMAGE_BYTES);
    const signatures = {
      png: buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      jpeg: buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
      webp: buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
    };
    const type = match[1];
    if (!signatures[type]) return fail(response, 415, "O arquivo não corresponde ao formato de imagem informado.");
    const extension = type === "jpeg" ? "jpg" : type;
    const filename = `${crypto.randomUUID()}.${extension}`;
    await storage.putImage(filename, buffer);
    return send(response, 201, { image: `/assets/uploads/${filename}` });
  }

  if (request.method === "POST" && pathname === "/api/mercadopago/pix") {
    if (!requireSameOrigin(request)) return fail(response, 403, "Origem não autorizada.");
    const session = getSession(request);
    if (!session?.discordUser) return fail(response, 401, "Conecte sua conta Discord antes de criar o pagamento.");
    if (!mercadoPagoClient) return fail(response, 503, "Configure uma credencial Mercado Pago compatível com o modo do servidor.");

    const body = await readJson(request);
    const cityUserId = typeof body.cityUserId === "string" ? body.cityUserId.trim() : "";
    if (!/^\d{1,12}$/.test(cityUserId)) {
      return fail(response, 400, "Informe um ID da cidade válido.");
    }
    if (body.termsAccepted !== true) {
      return fail(response, 400, "Você precisa aceitar os termos para continuar.");
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
      return fail(response, 400, "O carrinho precisa conter pelo menos um produto.");
    }

    const store = (await readStore());
    const items = [];
    for (const requested of body.items) {
      const product = store.products.find((entry) => entry.id === requested.id && entry.active);
      const vipPlan = (store.vipPlans || []).find((entry) => entry.id === requested.id && entry.active);
      const quantity = Number(requested.quantity);
      const item = product || vipPlan;
      if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return fail(response, 400, "Um dos produtos ou quantidades do pedido não é válido.");
      }
      if (product?.requiredDiscordRoleIds?.length) {
        const hasRequiredRole = product.requiredDiscordRoleIds.some((roleId) => session.discordRoles?.includes(roleId));
        if (!session.isGuildMember || !hasRequiredRole) {
          return fail(response, 403, `Sua conta Discord não possui o cargo necessário para ${product.name}.`);
        }
      }
      items.push({
        productId: item.id,
        itemType: vipPlan && !product ? "vip" : "product",
        name: item.name,
        quantity,
        unitPrice: discountedPrice(item.price, discountPercentFromTag(item.tag)),
        originalUnitPrice: item.price,
        discountPercent: discountPercentFromTag(item.tag),
        image: item.image || "",
      });
    }

    const totals = calculateTotals(items, paymentProcessingFeePercent);
    const orderId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const payerEmail = session.discordUser.email;
    if (!payerEmail) {
      return fail(response, 400, "Autorize o acesso ao e-mail do Discord para gerar o Pix.");
    }

    try {
      const paymentClient = new Payment(mercadoPagoClient);
      const payment = await paymentClient.create({
        body: {
          transaction_amount: totals.total,
          description: `ZigZag - pedido ${orderId.slice(0, 8)}`,
          payment_method_id: "pix",
          external_reference: orderId,
          date_of_expiration: expiresAt.toISOString(),
          notification_url: process.env.MP_WEBHOOK_URL?.trim() || undefined,
          payer: { email: payerEmail },
          additional_info: {
            ip_address: request.socket.remoteAddress || undefined,
            items: items.map((item) => ({
              id: item.productId,
              title: item.name,
              quantity: item.quantity,
              unit_price: item.unitPrice,
              category_id: "digital_goods",
            })),
          },
          metadata: {
            city_user_id: cityUserId,
            discord_user_id: session.discordUser.id,
          },
        },
        requestOptions: { idempotencyKey: orderId },
      });

      const transactionData = payment.point_of_interaction?.transaction_data;
      const qrCode = transactionData?.qr_code;
      const qrCodeBase64 = transactionData?.qr_code_base64;
      if (!qrCode || !qrCodeBase64) {
        return fail(response, 502, "Mercado Pago não retornou o QR Code Pix.");
      }

      const order = {
        id: orderId,
        discordUser: {
          id: session.discordUser.id,
          username: session.discordUser.username,
          avatar: session.discordUser.avatar || "",
          email: payerEmail,
        },
        cityUserId,
        termsAccepted: true,
        termsAcceptedAt: new Date().toISOString(),
        items,
        subtotal: totals.subtotal,
        discount: totals.discount,
        processingFeePercent: paymentProcessingFeePercent,
        processingFee: totals.processingFee,
        total: totals.total,
        status: "pending",
        roleStatus: "pending",
        createdAt: new Date().toISOString(),
        paymentProvider: "mercadopago-pix",
        mercadoPagoPaymentId: String(payment.id),
        mercadoPagoStatus: payment.status || "pending",
        mercadoPagoStatusDetail: payment.status_detail || "",
        mercadoPagoPixExpiresAt: expiresAt.toISOString(),
      };
      store.orders.unshift(order);
      await writeStore(store);
      return send(response, 201, {
        order,
        paymentId: String(payment.id),
        qrCode,
        qrCodeBase64,
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error) {
      const causes = Array.isArray(error.cause)
        ? error.cause.map((cause) => ({ code: cause.code, description: cause.description }))
        : undefined;
      console.error("Falha ao criar pagamento Pix:", JSON.stringify({
        status: error.status,
        error: error.error,
        message: error.message,
        causes,
      }));
      if (error.status === 401 || error.status === 403) {
        return fail(response, 502, "O Mercado Pago recusou as credenciais da loja. Confira o MP_ACCESS_TOKEN no servidor.");
      }
      if (error.status === 400) {
        return fail(response, 502, "O Mercado Pago recusou os dados do Pix. Tente novamente e, se continuar, avise o suporte da loja.");
      }
      return fail(response, 502, "Não foi possível gerar o Pix agora. Tente novamente em alguns instantes.");
    }
  }

  const pixStatusMatch = pathname.match(/^\/api\/mercadopago\/pix\/([a-f0-9-]+)\/status$/);
  if (request.method === "GET" && pixStatusMatch) {
    if (!requireSameOrigin(request)) return fail(response, 403, "Origem não autorizada.");
    const session = getSession(request);
    if (!session?.discordUser) return fail(response, 401, "Conecte sua conta Discord.");
    const store = (await readStore());
    const order = store.orders.find((entry) =>
      entry.id === pixStatusMatch[1] && entry.discordUser.id === session.discordUser.id,
    );
    if (!order) return fail(response, 404, "Pedido não encontrado.");
    if (order.status === "paid") {
      await deliverCityOrder(order.id);
      const latestOrder = (await readStore()).orders.find((entry) => entry.id === order.id) || order;
      return send(response, 200, { status: "approved", order: latestOrder });
    }
    if (!mercadoPagoClient || !order.mercadoPagoPaymentId) {
      return send(response, 200, { status: order.status, order });
    }

    try {
      const payment = await new Payment(mercadoPagoClient).get({ id: order.mercadoPagoPaymentId });
      order.mercadoPagoStatus = payment.status || "pending";
      order.mercadoPagoStatusDetail = payment.status_detail || "";
      if (payment.status === "expired" || payment.status === "cancelled" || payment.status === "rejected") {
        order.status = payment.status;
      }
      await writeStore(store);
      if (payment.status === "approved") await confirmMercadoPagoPayment(order, payment);
      const updatedOrder = (await readStore()).orders.find((entry) => entry.id === order.id) || order;
      return send(response, 200, {
        status: updatedOrder.status === "paid" ? "approved" : (payment.status === "approved" ? "pending" : payment.status || "pending"),
        order: updatedOrder,
      });
    } catch (error) {
      console.error("Falha ao consultar pagamento Pix:", error.message);
      return fail(response, 502, "Não foi possível consultar o pagamento.");
    }
  }

  if (request.method === "POST" && pathname === "/api/webhooks/mercadopago") {
    const body = await readJson(request);
    const dataId = body?.data?.id ? String(body.data.id) : "";
    try {
      if (!mercadoPagoWebhookSecret) {
        return send(response, 503, { error: "Webhook Mercado Pago não configurado." });
      }
      WebhookSignatureValidator.validate({
        xSignature: request.headers["x-signature"],
        xRequestId: request.headers["x-request-id"],
        dataId,
        secret: mercadoPagoWebhookSecret,
        toleranceSeconds: 300,
      });
    } catch (error) {
      console.error("Webhook Mercado Pago rejeitado:", error.message);
      return send(response, 401, { error: "Assinatura inválida." });
    }

    send(response, 200, { ok: true });
    const dedupeKey = `${body?.type || "unknown"}:${dataId}`;
    if (dataId && !webhookDeliveryCache.has(dedupeKey)) {
      webhookDeliveryCache.add(dedupeKey);
      if (webhookDeliveryCache.size > 5000) webhookDeliveryCache.clear();
      queueMicrotask(async () => {
        try {
          if (!mercadoPagoClient || body?.type !== "payment") return;
          const payment = new Payment(mercadoPagoClient);
          const paymentData = await payment.get({ id: dataId });
          const externalReference = paymentData.external_reference;
          const store = (await readStore());
          const order = store.orders.find((entry) => entry.id === externalReference);
          if (!order) return;

          order.mercadoPagoPaymentId = String(paymentData.id);
          order.mercadoPagoStatus = paymentData.status || "";
          order.mercadoPagoStatusDetail = paymentData.status_detail || "";
          await writeStore(store);
          if (paymentData.status === "approved") await confirmMercadoPagoPayment(order, paymentData);
        } catch (error) {
          console.error("Falha ao reconciliar pagamento Mercado Pago:", error.message);
        }
      });
    }
    return;
  }

  return fail(response, 404, "Rota da API não encontrada.");
}

async function handleDiscord(request, response, url) {
  if (url.pathname === "/auth/discord" && request.method === "GET") {
    if (!discordConfig.clientId || !discordConfig.clientSecret || !discordConfig.redirectUri) {
      return send(response, 503, { error: "O login Discord ainda não foi configurado no servidor." });
    }
    const state = crypto.randomBytes(24).toString("hex");
    const params = new URLSearchParams({
      client_id: discordConfig.clientId,
      redirect_uri: discordConfig.redirectUri,
      response_type: "code",
      scope: "identify guilds.members.read email",
      state,
    });
    response.writeHead(302, {
      Location: `https://discord.com/oauth2/authorize?${params}`,
      "Set-Cookie": oauthStateCookie(state),
    });
    return response.end();
  }

  if (url.pathname !== "/auth/discord/callback" || request.method !== "GET") return false;
  const state = url.searchParams.get("state") || "";
  const savedState = parseCookies(request).zigzag_oauth_state;
  if (!state || !savedState || state !== savedState) {
    response.writeHead(302, {
      Location: "/?discord=state-error",
      "Set-Cookie": oauthStateCookie("", 0),
    });
    return response.end();
  }
  if (url.searchParams.has("error")) {
    response.writeHead(302, {
      Location: "/?discord=denied",
      "Set-Cookie": oauthStateCookie("", 0),
    });
    return response.end();
  }

  try {
    const tokenResponse = await discordFetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: discordConfig.clientId,
        client_secret: discordConfig.clientSecret,
        grant_type: "authorization_code",
        code: url.searchParams.get("code") || "",
        redirect_uri: discordConfig.redirectUri,
      }),
    });
    const profile = await discordFetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
    });
    let membership = { roles: [], isMember: false };
    try {
      membership = await fetchDiscordMember(profile.id, tokenResponse.access_token);
    } catch (error) {
      console.error("Não foi possível consultar os cargos Discord:", error.message);
    }

    const token = createSession({
      discordUser: {
        id: profile.id,
        username: profile.username,
        displayName: profile.global_name || profile.username,
        avatar: profile.avatar
          ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png?size=64`
          : "",
        email: typeof profile.email === "string" ? profile.email : "",
      },
      discordRoles: membership.roles,
      discordRoleNames: membership.roleNames,
      isGuildMember: membership.isMember,
    });
    response.writeHead(302, {
      Location: "/",
      "Set-Cookie": [sessionCookie(token), oauthStateCookie("", 0)],
    });
    return response.end();
  } catch (error) {
    console.error("Falha na autenticação Discord:", error.message);
    response.writeHead(302, {
      Location: "/?discord=login-error",
      "Set-Cookie": oauthStateCookie("", 0),
    });
    return response.end();
  }
}

async function handleRequest(request, response) {
  if (!["GET", "HEAD", "POST", "PUT", "DELETE"].includes(request.method)) {
    return fail(response, 405, "Método não permitido.");
  }
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  try {
    if (process.env.DATABASE_URL && ["GET", "HEAD"].includes(request.method) && url.pathname.startsWith("/assets/uploads/")) {
      const image = await storage.getImage(url.pathname.slice("/assets/uploads/".length));
      if (!image) return fail(response, 404, "Imagem não encontrada.");
      response.writeHead(200, { "Content-Type": image.contentType, "Cache-Control": "public, max-age=3600" });
      return response.end(request.method === "HEAD" ? undefined : image.content);
    }
    if (request.method === "GET" && url.pathname.startsWith("/checkout/")) {
      const routeStatus = url.pathname.split("/").pop();
      const paymentId = url.searchParams.get("payment_id")
        || url.searchParams.get("collection_id")
        || "";
      const externalReference = url.searchParams.get("external_reference") || "";

      if (routeStatus === "success" && paymentId && mercadoPagoClient) {
        try {
          const payment = new Payment(mercadoPagoClient);
          const paymentData = await payment.get({ id: paymentId });
          const store = (await readStore());
          const order = store.orders.find((entry) =>
            entry.id === (paymentData.external_reference || externalReference),
          );
          if (order) {
            order.mercadoPagoPaymentId = String(paymentData.id);
            order.mercadoPagoStatus = paymentData.status || "";
            order.mercadoPagoStatusDetail = paymentData.status_detail || "";
            await writeStore(store);
            if (paymentData.status === "approved") await confirmMercadoPagoPayment(order, paymentData);
          }
        } catch (error) {
          console.error("Falha ao verificar retorno Mercado Pago:", error.message);
        }
      }

      response.writeHead(302, { Location: `/?mp_status=${encodeURIComponent(routeStatus)}` });
      return response.end();
    }

    const discordHandled = await handleDiscord(request, response, url);
    if (discordHandled !== false) return;
    if (url.pathname.startsWith("/api/")) return await handleApi(request, response, url);
    if (request.method === "GET" || request.method === "HEAD") return serveFile(request, response, url.pathname);
    return fail(response, 404, "Rota não encontrada.");
  } catch (error) {
    console.error("Erro ao processar requisição:", error);
    if (response.headersSent) return response.destroy();
    return fail(response, error.statusCode || 400, error.message || "Ocorreu um erro no servidor.");
  }
}

async function startServer() {
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (process.env.RENDER && !process.env.DATABASE_URL) throw new Error("Configure o banco antes de iniciar no Render.");
if (process.env.DATABASE_URL) {
  const { loadImport } = require("./store-db");
  await storage.initialize(() => loadImport(path.join(DATA_DIR, "store.seed.json"), UPLOAD_DIR));
} else {
  await storage.initialize();
}
setInterval(() => {
  const now = Date.now();
  for (const [token, session] of sessions) if (session.expiresAt <= now) sessions.delete(token);
  for (const [ip, attempt] of loginAttempts) if (attempt.resetAt <= now) loginAttempts.delete(ip);
}, 60_000).unref();
setInterval(async () => {
  if (!cityDeliveryUrl) return;
  try {
    for (const order of (await readStore()).orders) {
      if (order.status === "paid" && order.cityUserId && order.deliveryStatus !== "delivered") {
        deliverCityOrder(order.id).catch((error) => console.error("Falha ao repetir entrega na cidade:", error.message));
      }
    }
  } catch (error) { console.error("Falha ao carregar entregas:", error.message); }
}, 30_000).unref();
setInterval(() => {
  reconcilePendingPayments().catch((error) => console.error("Falha na reconciliação automática de pagamentos:", error.message));
}, 30_000).unref();

const server = http.createServer(handleRequest);
server.listen(PORT, process.env.PORT ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`ZigZag iniciado na porta ${PORT}`);
  console.log(adminPasswordHash ? "Login administrativo configurado." : "Aviso: defina ADMIN_PASSWORD (mínimo 14 caracteres) para ativar o painel.");
  console.log(discordConfig.clientId && discordConfig.clientSecret ? "OAuth Discord configurado." : "Login Discord será ativado quando as credenciais estiverem no .env.");
  console.log(mercadoPagoClient
    ? `Pix Mercado Pago configurado no modo ${mercadoPagoMode}.`
    : "Aviso: configure um MP_ACCESS_TOKEN compatível com MP_MODE; checkout automático desativado.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => storage.close().finally(() => process.exit(0))));
}

}

startServer().catch(async (error) => {
  console.error("Falha ao iniciar armazenamento:", error.message);
  await storage.close().catch(() => {});
  process.exitCode = 1;
});
