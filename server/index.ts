import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { startServer } from './http';

const hostname = process.env.SUPPER_HOST ?? '127.0.0.1';
const port = Number(process.env.SUPPER_PORT ?? 8787);
const filename = process.env.SUPPER_DB ?? '.supper/orders.sqlite';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('SUPPER_PORT must be between 1 and 65535.');
}

mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
const api = startServer({
  hostname,
  port,
  filename,
  code: process.env.SUPPER_CODE,
  origin: process.env.SUPPER_ORIGIN,
  webDir: process.env.SUPPER_WEB_DIR,
});

console.log(`Supper orders listening on ${api.url}`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void api.stop());
}
