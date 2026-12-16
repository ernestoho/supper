import { RequestError, record } from './input';
import { OrderStore } from './store';
import { webApp } from './web';

interface Options {
  filename: string;
  hostname?: string;
  port?: number;
  code?: string;
  origin?: string;
  webDir?: string;
}

const loopback = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function localOrigin(origin: string) {
  if (!URL.canParse(origin)) return false;
  const url = new URL(origin);
  return (
    url.origin === origin &&
    (url.protocol === 'http:' || url.protocol === 'https:') &&
    loopback.has(url.hostname)
  );
}

async function body(req: Request) {
  if (req.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw new RequestError(415, 'Send JSON with Content-Type application/json.');
  }
  try {
    return record(await req.json());
  } catch {
    throw new RequestError(400, 'Send a valid JSON object.');
  }
}

export function startServer({
  filename,
  hostname = '127.0.0.1',
  port = 0,
  code,
  origin,
  webDir,
}: Options) {
  if (!loopback.has(hostname) && !code?.trim()) {
    throw new Error('Set SUPPER_CODE before exposing the rehearsal server on a network.');
  }
  const serveWeb = webDir ? webApp(webDir) : undefined;
  const store = new OrderStore(filename);
  const server = Bun.serve({
    hostname,
    port,
    maxRequestBodySize: 16 * 1024,
    async fetch(req) {
      const url = new URL(req.url);
      const from = req.headers.get('origin');
      const headers = new Headers({
        'Cache-Control': 'no-store',
        Vary: 'Origin',
      });
      const respond = (data: unknown, status = 200) => Response.json(data, { headers, status });

      if (from) {
        if (from !== origin && from !== url.origin && !localOrigin(from)) {
          return respond({ error: 'This origin is not permitted.' }, 403);
        }
        headers.set('Access-Control-Allow-Origin', from);
      }
      if (req.method === 'OPTIONS') {
        headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        headers.set('Access-Control-Max-Age', '600');
        return new Response(null, { status: 204, headers });
      }

      try {
        if (req.method === 'GET' && url.pathname === '/health') return respond({ ok: true });
        if (req.method === 'POST' && url.pathname === '/session') {
          const input = await body(req);
          if (code && input.code !== code)
            throw new RequestError(403, 'Check your rehearsal code.');
          return respond(store.createSession(input.role));
        }
        if (
          (req.method === 'GET' && url.pathname === '/state') ||
          (req.method === 'POST' && url.pathname === '/commands')
        ) {
          const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
          const session = store.session(token);
          if (req.method === 'GET') return respond(store.state(session));
          return respond(store.command(session, await body(req)));
        }
        if (serveWeb && (req.method === 'GET' || req.method === 'HEAD')) {
          return await serveWeb(url.pathname);
        }
        return respond({ error: 'Route not found.' }, 404);
      } catch (error) {
        if (error instanceof RequestError) return respond({ error: error.message }, error.status);
        console.error('Supper orders failed:', error);
        return respond({ error: "Couldn't complete this request. Try again." }, 500);
      }
    },
  });
  return {
    url: server.url,
    async stop() {
      await server.stop(true);
      store.close();
    },
  };
}
