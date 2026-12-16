import { realpathSync, statSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { RequestError } from './input';

// only serve files inside the requested export. routes without a file use expo router.
export function webApp(directory: string) {
  const root = realpathSync(directory);
  const index = join(root, 'index.html');
  if (!statSync(index).isFile() || realpathSync(index) !== index) {
    throw new Error('Run bun run export:web and point SUPPER_WEB_DIR at the export.');
  }
  return async function serve(pathname: string) {
    let path: string;
    try {
      path = decodeURIComponent(pathname);
    } catch {
      throw new RequestError(400, 'Invalid path.');
    }
    if (path.includes('\0') || path.split('/').some((part) => part.startsWith('.'))) {
      throw new RequestError(404, 'File not found.');
    }
    const file = await realpath(join(root, path)).catch(() => undefined);
    if (file && file.startsWith(root + sep) && (await stat(file)).isFile()) {
      return new Response(Bun.file(file));
    }
    if (extname(path)) throw new RequestError(404, 'File not found.');
    return new Response(Bun.file(index), {
      headers: { 'Cache-Control': 'no-cache' },
    });
  };
}
