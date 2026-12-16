import { afterEach, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Command, Role, State } from '../src/domain/model';
import { startServer } from '../server/http';

type Api = ReturnType<typeof startServer>;
const servers = new Set<Api>();
const tempDirs: string[] = [];

function launch(options: Partial<Parameters<typeof startServer>[0]> = {}) {
  const api = startServer({ filename: ':memory:', ...options });
  servers.add(api);
  return api;
}

function temporaryDirectory() {
  const dir = mkdtempSync(join(tmpdir(), 'supper-tests-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  for (const server of servers) await server.stop();
  servers.clear();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true });
});

async function post(server: Api, path: string, input: unknown, token?: string) {
  return fetch(new URL(path, server.url), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(input),
  });
}

function client(server: Api, token: string) {
  return {
    token,
    raw: (command: unknown) => post(server, 'commands', command, token),
    async send(command: Command): Promise<State> {
      const response = await post(server, 'commands', command, token);
      expect(response.status).toBe(200);
      return response.json();
    },
    async state(): Promise<State> {
      const res = await fetch(new URL('state', server.url), {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.status).toBe(200);
      return res.json();
    },
  };
}

async function session(api: Api, role: Role) {
  const res = await post(api, 'session', { role });
  expect(res.status).toBe(200);
  const info = await res.json();
  expect(info.role).toBe(role);
  return client(api, info.token);
}

const place = {
  type: 'place',
  address: '55 Stewart St',
  requestId: 'request-1',
  lines: [
    { itemId: 'pepperoni', quantity: 1 },
    { itemId: 'lemonade', quantity: 2 },
  ],
} satisfies Command;

test('independent sessions see the right order, prices and status at each handoff', async () => {
  const api = launch();
  const customer = await session(api, 'customer');
  const other = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  const courier = await session(api, 'courier');

  const res = await customer.raw({
    ...place,
    totals: { total: 1 },
    status: 'delivered',
  });
  const submitted: State = await res.json();
  expect(submitted.orders[0]).toMatchObject({
    status: 'placed',
    lines: place.lines,
    totals: { subtotal: 3185, delivery: 299, tax: 453, total: 3937 },
  });
  const orderId = submitted.orders[0].id;
  expect((await other.state()).orders).toBeEmpty();
  expect((await courier.state()).orders).toBeEmpty();
  expect(await kitchen.state()).toEqual(submitted);
  expect((await other.raw({ type: 'cancel', orderId })).status).toBe(404);
  expect((await customer.raw({ type: 'accept', orderId })).status).toBe(403);
  expect((await kitchen.raw({ type: 'ready', orderId })).status).toBe(409);
  expect((await kitchen.send({ type: 'accept', orderId })).orders[0].status).toBe('preparing');
  expect((await customer.raw({ type: 'cancel', orderId })).status).toBe(409);
  expect((await courier.state()).orders).toBeEmpty();
  await kitchen.send({ type: 'ready', orderId });
  expect((await kitchen.raw({ type: 'cancel', orderId })).status).toBe(409);
  expect((await courier.state()).orders[0].status).toBe('ready');
  await courier.send({ type: 'claim', orderId });
  expect((await courier.raw({ type: 'deliver', orderId })).status).toBe(409);
  await courier.send({ type: 'pickup', orderId });
  expect((await customer.state()).orders[0].status).toBe('pickedUp');
  const done = await courier.send({ type: 'deliver', orderId });
  expect(done.revision).toBe(6);
  expect(done.orders[0].status).toBe('delivered');
  expect(await customer.state()).toEqual(done);
  expect(await kitchen.state()).toEqual(done);
  expect((await courier.raw({ type: 'deliver', orderId })).status).toBe(409);
});

test('simultaneous place retries and acknowledgments lost before restart never duplicate an order', async () => {
  const filename = join(temporaryDirectory(), 'db.sqlite');
  const api = launch({ filename });
  const customer = await session(api, 'customer');
  const [one, two] = await Promise.all([customer.send(place), customer.send(place)]);
  expect(one).toEqual(two);
  expect(one.revision).toBe(1);
  const kitchen = await session(api, 'kitchen');
  await kitchen.send({ type: 'accept', orderId: one.orders[0].id });
  const state = await kitchen.send({
    type: 'stock',
    itemId: 'pepperoni',
    available: false,
  });
  await api.stop();
  servers.delete(api);
  const restored = launch({ filename });
  const again = client(restored, customer.token);
  expect(await again.state()).toEqual(state);
  expect(await again.send(place)).toEqual(state);
  expect((await again.raw({ ...place, address: '22 King St W' })).status).toBe(409);
  expect((await again.state()).orders).toHaveLength(1);
});

test('only one courier wins a race and must complete the trip before taking another', async () => {
  const api = launch();
  const kitchen = await session(api, 'kitchen');
  const drivers = [await session(api, 'courier'), await session(api, 'courier')];
  const orders = [];
  for (let i = 0; i < 2; i++) {
    const customer = await session(api, 'customer');
    const orderId = (await customer.send(place)).orders[0].id;
    orders.push(orderId);
    await kitchen.send({ type: 'accept', orderId });
    await kitchen.send({ type: 'ready', orderId });
  }
  const [orderId, secondId] = orders;
  const responses = await Promise.all(drivers.map((d) => d.raw({ type: 'claim', orderId })));
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  const winner = drivers[responses.findIndex((r) => r.ok)];
  const other = drivers[responses.findIndex((r) => !r.ok)];
  expect((await winner.state()).orders.map((o) => o.id)).toEqual([secondId, orderId]);
  expect((await other.state()).orders.map((o) => o.id)).toEqual([secondId]);
  expect((await other.raw({ type: 'pickup', orderId })).status).toBe(403);
  expect((await winner.raw({ type: 'claim', orderId: secondId })).status).toBe(409);
  await winner.send({ type: 'pickup', orderId });
  expect((await winner.raw({ type: 'claim', orderId: secondId })).status).toBe(409);
  await winner.send({ type: 'deliver', orderId });
  await winner.send({ type: 'claim', orderId: secondId });
  expect((await other.state()).orders).toBeEmpty();
});

test('kitchen stock changes block stale checkouts but leave accepted receipts intact', async () => {
  const api = launch();
  const customer = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  const prior = await customer.send(place);
  const stock = {
    type: 'stock',
    itemId: 'lemonade',
    available: false,
  } satisfies Command;
  expect((await customer.raw(stock)).status).toBe(403);
  const changed = await kitchen.send(stock);
  expect(await kitchen.send(stock)).toEqual(changed);
  expect(await customer.state()).toMatchObject({
    soldOut: ['lemonade'],
    orders: prior.orders,
  });
  const next = { ...place, requestId: 'request-2' };
  expect((await customer.raw(next)).status).toBe(409);
  expect(await customer.state()).toEqual(changed);
  await kitchen.send({ ...stock, available: true });
  expect((await customer.send(next)).orders).toHaveLength(2);
});

test('cancellation is final and racing a kitchen acceptance never produces two successes', async () => {
  const api = launch();
  const kitchen = await session(api, 'kitchen');
  const customer = await session(api, 'customer');
  const orderId = (await customer.send(place)).orders[0].id;
  const results = await Promise.all([
    customer.raw({ type: 'cancel', orderId }),
    kitchen.raw({ type: 'accept', orderId }),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  if (results[1].ok) await kitchen.send({ type: 'cancel', orderId });
  expect((await kitchen.raw({ type: 'ready', orderId })).status).toBe(409);
  expect((await customer.state()).orders[0].status).toBe('cancelled');
});

test('invalid inputs, quantities, unknown dishes and unauthenticated calls cannot change state', async () => {
  const api = launch();
  const customer = await session(api, 'customer');
  expect((await post(api, 'session', { role: 'owner' })).status).toBe(400);
  expect((await post(api, 'commands', place)).status).toBe(401);
  expect((await post(api, 'commands', place, 'invalid')).status).toBe(401);
  const input = [
    null,
    [],
    {},
    { type: 'unknown' },
    { type: 'cancel', orderId: -1 },
    { ...place, lines: [] },
    { ...place, lines: [place.lines[0], place.lines[0]] },
    { ...place, requestId: '' },
    { ...place, address: 'Unknown' },
    { ...place, lines: [{ itemId: 'unknown', quantity: 1 }] },
    ...[0, -1, 0.5, '1', 100].map((quantity) => ({
      ...place,
      lines: [{ itemId: 'caesar', quantity }],
    })),
  ];
  for (const bad of input) expect((await customer.raw(bad)).status).toBe(400);
  expect(await customer.state()).toEqual({
    revision: 0,
    soldOut: [],
    orders: [],
  });
});

test('session code and origin restrictions protect the private rehearsal', async () => {
  expect(() => launch({ hostname: '0.0.0.0' })).toThrow('SUPPER_CODE');
  const api = launch({ code: 'test' });
  expect((await post(api, 'session', { role: 'customer' })).status).toBe(403);
  expect((await post(api, 'session', { role: 'customer', code: 'test' })).status).toBe(200);
  const url = new URL('session', api.url);
  for (const origin of ['http://localhost:8081', 'http://127.0.0.1:8081']) {
    const res = await fetch(url, { method: 'OPTIONS', headers: { origin } });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(origin);
  }
  expect(
    (
      await fetch(url, {
        method: 'OPTIONS',
        headers: { origin: 'https://untrusted.invalid' },
      })
    ).status,
  ).toBe(403);
});

test('an explicit Expo web export serves static assets and client routes alongside the API', async () => {
  const directory = temporaryDirectory();
  const webDir = join(directory, 'dist');
  mkdirSync(webDir);
  writeFileSync(join(webDir, 'index.html'), 'supper app');
  writeFileSync(join(webDir, 'bundle.js'), 'source');
  const api = launch({ webDir });
  const get = (path: string) => fetch(new URL(path, api.url));
  expect(await (await get('/')).text()).toBe('supper app');
  expect(await (await get('/orders/123')).text()).toBe('supper app');
  expect(await (await get('/bundle.js?v=1')).text()).toBe('source');
  expect((await get('/missing.js')).status).toBe(404);
  expect((await get('/.env')).status).toBe(404);
  expect((await get('/state')).status).toBe(401);
  expect(await (await get('/health')).json()).toEqual({ ok: true });
});
