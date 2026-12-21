const fs = require("node:fs/promises");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const { createPostgresStore, splitStore } = require("./postgres-store");
const { imageContentType } = require("./store-storage");

function imageReferences(value, found = new Set()) {
  if (typeof value === "string" && value.startsWith("/assets/uploads/")) {
    const filename = value.slice("/assets/uploads/".length);
    if (!imageContentType(filename)) throw new Error("Referência de imagem inválida.");
    found.add(filename);
  } else if (Array.isArray(value)) {
    for (const item of value) imageReferences(item, found);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) imageReferences(item, found);
  }
  return found;
}

async function loadImport(filename, uploadsDirectory) {
  const data = JSON.parse(await fs.readFile(filename, "utf8"));
  const store = data.format === "zigzag-backup-v1" ? data.store : data;
  splitStore(store);
  let images;
  if (data.format === "zigzag-backup-v1") {
    if (!Array.isArray(data.images)) throw new Error("Backup sem imagens.");
    images = data.images.map(({ filename: name, base64 }) => {
      if (!imageContentType(name) || typeof base64 !== "string") throw new Error("Imagem inválida no backup.");
      return { filename: name, content: Buffer.from(base64, "base64") };
    });
  } else {
    images = [];
    for (const name of imageReferences(store)) {
      images.push({ filename: name, content: await fs.readFile(path.join(uploadsDirectory, name)) });
    }
  }
  const names = new Set(images.map((image) => image.filename));
  if (names.size !== images.length) throw new Error("Imagens duplicadas no backup.");
  for (const name of imageReferences(store)) {
    if (!names.has(name)) throw new Error("Uma imagem referenciada está ausente.");
  }
  return { store, images };
}

async function main() {
  const [command, filename, option] = process.argv.slice(2);
  const uploads = option || path.join(__dirname, "assets", "uploads");
  if (!["import", "verify", "export", "export-revision", "migrate"].includes(command) ||
      (command !== "migrate" && !filename) || (command === "export-revision" && !/^\d+$/.test(option || ""))) {
    throw new Error("Uso: node store-db.js import|verify arquivo.json [pasta-imagens] | export arquivo.json | export-revision arquivo.json revisão | migrate");
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não configurada.");
  const database = createPostgresStore(process.env.DATABASE_URL);
  try {
    if (command === "migrate") {
      await database.migrate();
    } else if (command === "import") {
      const { store, images } = await loadImport(filename, uploads);
      await database.importStore(store, images);
    } else if (command === "verify") {
      const { store, images } = await loadImport(filename, uploads);
      const actual = await database.read();
      if (!isDeepStrictEqual(actual, store)) throw new Error("Os dados diferem da cópia de origem.");
      for (const image of images) {
        const actualImage = await database.getImage(image.filename);
        if (!actualImage || !actualImage.content.equals(image.content)) throw new Error("Uma imagem difere da origem.");
      }
    } else {
      const backup = await database.exportStore(command === "export-revision" ? option : undefined);
      await fs.writeFile(filename, JSON.stringify(backup), { flag: "wx", mode: 0o600 });
    }
    console.log("Operação concluída.");
  } finally {
    await database.close();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error("Operação não concluída. Confira o arquivo, a conexão e o estado do banco.");
    process.exitCode = 1;
  });
}

module.exports = { imageReferences, loadImport };
