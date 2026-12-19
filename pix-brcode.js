function tlv(id, value) {
  const text = String(value);
  const length = Buffer.byteLength(text, "utf8");
  if (length > 99) throw new Error(`Campo Pix ${id} excede o limite do BR Code.`);
  return `${id}${String(length).padStart(2, "0")}${text}`;
}

function crc16Ccitt(value) {
  let crc = 0xffff;
  for (const byte of Buffer.from(value, "utf8")) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function buildStaticPixPayload({ key, amount, txid = "***", merchantName, merchantCity }) {
  if (typeof key !== "string" || !key.trim()) throw new Error("A chave Pix é obrigatória.");
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) {
    throw new Error("O valor do Pix precisa ser maior que zero.");
  }
  if (typeof merchantName !== "string" || !merchantName.trim()) throw new Error("O nome do recebedor é obrigatório.");
  if (typeof merchantCity !== "string" || !merchantCity.trim()) throw new Error("A cidade do recebedor é obrigatória.");
  if (typeof txid !== "string" || !/^(\*{3}|[A-Za-z0-9]{1,25})$/.test(txid)) {
    throw new Error("O identificador da transação Pix é inválido.");
  }

  const pixAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", key.trim());
  const fields = [
    tlv("00", "01"),
    tlv("26", pixAccount),
    tlv("52", "0000"),
    tlv("53", "986"),
  ];
  if (amount !== undefined) fields.push(tlv("54", amount.toFixed(2)));
  fields.push(
    tlv("58", "BR"),
    tlv("59", merchantName.trim()),
    tlv("60", merchantCity.trim()),
    tlv("62", tlv("05", txid)),
  );

  const checksumInput = `${fields.join("")}6304`;
  return `${checksumInput}${crc16Ccitt(checksumInput)}`;
}

module.exports = { buildStaticPixPayload, crc16Ccitt };
