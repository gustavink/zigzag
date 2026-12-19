const test = require("node:test");
const assert = require("node:assert/strict");
const QRCode = require("qrcode");
const { buildStaticPixPayload } = require("./pix-brcode");

const bacenExampleKey = "123e4567-e12b-12d1-a456-426655440000";

test("builds the Banco Central static Pix BR Code example", () => {
  const payload = buildStaticPixPayload({
    key: bacenExampleKey,
    merchantName: "Fulano de Tal",
    merchantCity: "BRASILIA",
  });

  assert.equal(
    payload,
    "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
  );
});

test("includes the exact amount and transaction ID in a Pix charge", () => {
  const payload = buildStaticPixPayload({
    key: bacenExampleKey,
    amount: 125.5,
    txid: "ORDER123",
    merchantName: "CIDADE ZIGZAG",
    merchantCity: "BRASILIA",
  });

  assert.match(payload, /5406125\.50/);
  assert.match(payload, /62120508ORDER123/);
  assert.match(payload, /6008BRASILIA/);
  assert.match(payload, /6304[0-9A-F]{4}$/);
});

test("rejects invalid Pix amounts and transaction IDs", () => {
  assert.throws(() => buildStaticPixPayload({
    key: bacenExampleKey,
    amount: 0,
    merchantName: "CIDADE ZIGZAG",
    merchantCity: "BRASILIA",
  }));
  assert.throws(() => buildStaticPixPayload({
    key: bacenExampleKey,
    amount: 10,
    txid: "invalid-txid",
    merchantName: "CIDADE ZIGZAG",
    merchantCity: "BRASILIA",
  }));
});



test("renders a Pix payload as a PNG QR code", async () => {
  const payload = buildStaticPixPayload({
    key: bacenExampleKey,
    amount: 32.75,
    txid: "ORDER123",
    merchantName: "CIDADE ZIGZAG",
    merchantCity: "BRASILIA",
  });
  const qrCode = await QRCode.toDataURL(payload, { width: 320 });

  assert.match(qrCode, /^data:image\/png;base64,/);
});
