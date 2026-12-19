const RANKING_TIME_ZONE = "America/Sao_Paulo";
const RANKING_START_AT = Date.parse("2026-12-19T05:35:00.000Z");

function getRankingPeriod(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: RANKING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return { key: `${year}-${month}`, label: `${month}/${year}` };
}

function periodForTimestamp(value) {
  if (typeof value !== "string") return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return getRankingPeriod(date).key;
}

function getDiscordAvatar(avatar, userId) {
  if (typeof avatar !== "string") return "";
  try {
    const url = new URL(avatar);
    if (url.protocol !== "https:" || url.hostname !== "cdn.discordapp.com" ||
        !url.pathname.startsWith(`/avatars/${userId}/`)) return "";
    return url.href;
  } catch {
    return "";
  }
}

function buildMonthlyDonorRanking(orders, now = new Date()) {
  if (!Array.isArray(orders)) throw new TypeError("A lista de pedidos precisa ser um array.");

  const period = getRankingPeriod(now);
  const totalsByUser = new Map();
  for (const order of orders) {
    if (order?.status !== "paid" || periodForTimestamp(order.paidAt) !== period.key) continue;

    if (new Date(order.paidAt).getTime() < RANKING_START_AT) continue;

    const discordUser = order.discordUser;
    const userId = typeof discordUser?.id === "string" ? discordUser.id : "";
    if (!/^\d{1,25}$/.test(userId)) continue;

    const amount = Number.isFinite(order.total)
      ? order.total
      : Number.isFinite(order.subtotal)
        ? order.subtotal
        : 0;
    if (amount <= 0) continue;

    const existing = totalsByUser.get(userId) || {
      userId,
      username: userId,
      avatar: "",
      total: 0,
    };
    const paidAt = new Date(order.paidAt).getTime();
    const isLatest = paidAt >= (existing.lastPaidAt || 0);
    if (isLatest && typeof discordUser.username === "string" && discordUser.username.trim()) {
      existing.username = discordUser.username.trim().slice(0, 80);
    }
    const avatar = getDiscordAvatar(discordUser.avatar, userId);
    if (isLatest && avatar) existing.avatar = avatar;
    existing.lastPaidAt = Math.max(existing.lastPaidAt || 0, paidAt);
    existing.total = Math.round((existing.total + amount) * 100) / 100;
    totalsByUser.set(userId, existing);
  }

  const donors = [...totalsByUser.values()]
    .sort((left, right) => right.total - left.total || left.userId.localeCompare(right.userId))
    .slice(0, 3)
    .map(({ userId, username, avatar, total }, index) => ({
      position: index + 1,
      userId,
      username,
      avatar,
      total,
    }));

  return { period: period.key, periodLabel: period.label, donors };
}

module.exports = { buildMonthlyDonorRanking };
