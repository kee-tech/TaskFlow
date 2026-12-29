const fs = require('fs/promises');
const path = require('path');

const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'tasks.json');
const SEED_FILE = path.join(__dirname, '..', 'data', 'seed.json');

let queue = Promise.resolve();

async function init() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.copyFile(SEED_FILE, DATA_FILE);
  }
}

async function readAll() {
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  return JSON.parse(raw);
}

async function writeAll(tasks) {
  const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(tasks, null, 2));
  await fs.rename(tmp, DATA_FILE);
}

function mutate(fn) {
  const next = queue.then(async () => {
    const tasks = await readAll();
    const result = await fn(tasks);
    await writeAll(tasks);
    return result;
  });
  queue = next.catch(() => {});
  return next;
}

module.exports = { init, readAll, mutate };