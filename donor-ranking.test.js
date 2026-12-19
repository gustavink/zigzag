const test = require("node:test");
const assert = require("node:assert/strict");
const { buildMonthlyDonorRanking } = require("./donor-ranking");

const now = new Date("2026-12-25T12:00:00-03:00");

function paidOrder(id, username, total, paidAt, extras = {}) {
  return {
    status: "paid",
    paidAt,
    total,
    discordUser: { id, username, ...extras },
  };
}

test("soma contribuições pagas do mês, ordena e retorna no máximo três usuários", () => {
  const ranking = buildMonthlyDonorRanking([
    paidOrder("100000000000000001", "JOGADOR", 125.5, "2026-12-20T12:00:00.000Z"),
    paidOrder("100000000000000002", "PLAYER", 900, "2026-12-21T12:00:00.000Z"),
    paidOrder("100000000000000001", "JOGADOR", 75, "2026-12-22T12:00:00.000Z"),
    paidOrder("100000000000000003", "APOIADOR", 500, "2026-12-23T12:00:00.000Z"),
    paidOrder("100000000000000004", "OUTRO", 100, "2026-12-23T12:00:00.000Z"),
    { ...paidOrder("100000000000000005", "PENDENTE", 5000, "2026-12-23T12:00:00.000Z"), status: "pending" },
    paidOrder("100000000000000006", "MÊS PASSADO", 6000, "2026-12-01T02:30:00.000Z"),
  ], now);

  assert.equal(ranking.period, "2026-12");
  assert.equal(ranking.periodLabel, "12/2026");
  assert.deepEqual(ranking.donors.map(({ userId, total, position }) => ({ userId, total, position })), [
    { userId: "100000000000000002", total: 900, position: 1 },
    { userId: "100000000000000003", total: 500, position: 2 },
    { userId: "100000000000000001", total: 200.5, position: 3 },
  ]);
});

test("usa avatar somente do CDN do Discord correspondente ao usuário", () => {
  const ranking = buildMonthlyDonorRanking([
    paidOrder(
      "100000000000000001",
      "JOGADOR",
      50,
      "2026-12-20T12:00:00.000Z",
      { avatar: "https://cdn.discordapp.com/avatars/100000000000000001/avatar-hash.png?size=64" },
    ),
    paidOrder(
      "100000000000000002",
      "OUTRO",
      40,
      "2026-12-20T12:00:00.000Z",
      { avatar: "https://example.com/avatar.png" },
    ),
  ], now);

  assert.equal(ranking.donors[0].avatar, "https://cdn.discordapp.com/avatars/100000000000000001/avatar-hash.png?size=64");
  assert.equal(ranking.donors[1].avatar, "");
});

test("não cria posições quando não existem contribuições confirmadas", () => {
  const ranking = buildMonthlyDonorRanking([
    { ...paidOrder("100000000000000001", "AGUARDANDO", 250, "2026-12-20T12:00:00.000Z"), status: "pending" },
  ], now);

  assert.deepEqual(ranking.donors, []);
});

test("ignora pagamentos anteriores ao reinício do ranking", () => {
  const ranking = buildMonthlyDonorRanking([
    paidOrder("100000000000000001", "ANTERIOR", 50, "2026-12-19T05:34:59.999Z"),
    paidOrder("100000000000000002", "NOVO", 25, "2026-12-19T05:35:00.000Z"),
  ], new Date("2026-12-20T12:00:00.000Z"));
  assert.deepEqual(ranking.donors.map(donor => donor.username), ["NOVO"]);
});
