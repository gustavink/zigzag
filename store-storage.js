const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const imageTypes = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
function imageContentType(filename) {
  const match = /^([a-f0-9-]+)\.(png|jpe?g|webp)$/i.exec(filename);
  return match ? imageTypes[match[2].toLowerCase()] : null;
}
function createStoreStorage({ filePath, uploadDir }) {
  const revisions = new WeakMap();
  let queue = Promise.resolve();
  async function read() {
    const contents = await fs.readFile(filePath, 'utf8');
    const store = JSON.parse(contents);
    revisions.set(store, contents);
    return store;
  }
  async function write(store) {
    const revision = revisions.get(store);
    if (revision == null) throw new Error('Carregue os dados antes de salvar.');
    const operation = queue.then(async () => {
      if (await fs.readFile(filePath, 'utf8') !== revision) {
        const error = new Error('Os dados mudaram. Atualize a página e tente novamente.');
        error.statusCode = 409;
        throw error;
      }
      const contents = JSON.stringify(store, null, 2) + '\n';
      const temporary = filePath + '.' + crypto.randomUUID() + '.tmp';
      try {
        await fs.writeFile(temporary, contents, { flag: 'wx' });
        await fs.rename(temporary, filePath);
      } finally { await fs.rm(temporary, { force: true }); }
      revisions.set(store, contents);
    });
    queue = operation.catch(() => {});
    await operation;
  }
  async function putImage(filename, content) {
    if (!imageContentType(filename) || !Buffer.isBuffer(content)) throw new Error('Imagem inválida.');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), content, { flag: 'wx' });
  }
  return { initialize: () => fs.access(filePath), read, write, putImage, close: async () => {} };
}
module.exports = { createStoreStorage, imageContentType };
