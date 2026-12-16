import { afterEach, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { Command, State } from '../src/domain/model';
import { cleanup, launch, temporaryDirectory, stop, client, session, place } from './support';

afterEach(cleanup);

const start = { type: 'startGroup', address: place.address, name: ' Ava ' } satisfies Command;
const pepperoni = [{ itemId: 'pepperoni', quantity: 1 }] satisfies typeof place.lines;

function mine(state: State) {
  return state.group!.members.find((member) => member.me)!;
}

async function pair(filename = ':memory:') {
  const api = launch({ filename });
  const host = await session(api, 'customer');
  const guest = await session(api, 'customer');
  const created = await host.send(start);
  const { code } = created.group!;
  const joined = await guest.send({ type: 'joinGroup', name: 'Theo', code });
  return { api, host, guest, code, created, joined };
}

async function readyPair(filename = ':memory:') {
  const data = await pair(filename);
  const { guest, code, joined } = data;
  const updated = await guest.send({
    type: 'setItems',
    code,
    version: mine(joined).version,
    lines: place.lines,
  });
  const ready = await guest.send({
    type: 'setReady',
    code,
    ready: true,
    version: mine(updated).version,
  });
  const checkout = { type: 'placeGroup', code, version: ready.group!.version } satisfies Command;
  return { ...data, ready, checkout };
}

test('independent edits merge into a single receipt and only the host can cancel it', async () => {
  const { api, host, guest, code, created, joined } = await pair();
  const outsider = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  expect(code).toMatch(/^[A-Z0-9]{6}$/);
  expect(joined.group!.members).toMatchObject([
    { name: 'Ava', host: true, me: false },
    { name: 'Theo', host: false, me: true },
  ]);
  expect((await outsider.state()).group).toBeUndefined();
  expect((await kitchen.state()).group).toBeUndefined();
  await Promise.all([
    host.send({ type: 'setItems', code, lines: pepperoni, version: mine(created).version }),
    guest.send({ type: 'setItems', code, lines: place.lines, version: mine(joined).version }),
  ]);
  const merged = await guest.state();
  expect(merged.group!.members.map((m) => m.lines)).toEqual([pepperoni, place.lines]);
  const ready = await guest.send({
    type: 'setReady',
    code,
    version: mine(merged).version,
    ready: true,
  });
  const checkout = { type: 'placeGroup', code, version: ready.group!.version } satisfies Command;
  expect((await guest.raw(checkout)).status).toBe(403);
  const ordered = await host.send(checkout);
  expect(ordered.group).toBeUndefined();
  expect(ordered.orders).toHaveLength(1);
  const [order] = ordered.orders;
  expect(order).toMatchObject({
    group: { code, host: true, names: ['Ava', 'Theo'] },
    lines: [
      { itemId: 'pepperoni', quantity: 2 },
      { itemId: 'lemonade', quantity: 2 },
    ],
    totals: { subtotal: 5380, delivery: 299, tax: 738, total: 6417 },
  });
  const receipt = await guest.state();
  expect(receipt.group).toBeUndefined();
  expect(receipt.orders[0].group?.host).toBe(false);
  expect(receipt.orders[0].id).toBe(order.id);
  expect((await kitchen.state()).orders).toEqual(receipt.orders);
  expect((await outsider.state()).orders).toBeEmpty();
  expect((await outsider.raw({ type: 'joinGroup', code, name: 'Mina' })).status).toBe(404);
  const cancel = { type: 'cancel', orderId: order.id } satisfies Command;
  expect((await guest.raw(cancel)).status).toBe(403);
  expect((await outsider.raw(cancel)).status).toBe(404);
  await host.send(cancel);
  expect((await guest.state()).orders[0].status).toBe('cancelled');
  await host.send(place);
  expect((await guest.state()).orders).toHaveLength(1);
});

test('racing checkouts and lost responses after restart charge only one delivery even with an empty host bag', async () => {
  const filename = join(temporaryDirectory(), 'orders.sqlite');
  const { api, host, guest, checkout, ready, code } = await readyPair(filename);
  await stop(api);
  const restarted = launch({ filename });
  const h = client(restarted, host.token);
  expect(await client(restarted, guest.token).state()).toEqual(ready);
  const [first, retry] = await Promise.all([h.send(checkout), h.send(checkout)]);
  expect(first).toEqual(retry);
  expect(first.revision).toBe(ready.revision + 1);
  expect(first.orders).toHaveLength(1);
  expect(first.orders[0].lines).toEqual(place.lines);
  expect((await h.raw({ ...place, requestId: 'group/' + code })).status).toBe(400);
  expect((await h.raw({ ...checkout, version: 1 })).status).toBe(409);
  await stop(restarted);
  const refreshed = launch({ filename });
  expect(await client(refreshed, host.token).send(checkout)).toEqual(first);
  expect((await client(refreshed, guest.token).state()).orders).toHaveLength(1);
});

test('empty bags, solo checkout, stale edits, spoofed ownership and changed readiness block checkout', async () => {
  const { api, host, guest, code, joined } = await pair();
  const outsider = await session(api, 'customer');
  const version = mine(joined).version;
  const ready = { type: 'setReady', ready: true, code, version } satisfies Command;
  const items = { type: 'setItems', code, lines: pepperoni, version } satisfies Command;
  expect((await guest.raw(ready)).status).toBe(409);
  expect((await host.raw(ready)).status).toBe(403);
  expect((await outsider.raw(items)).status).toBe(403);
  for (const person of [host, guest]) expect((await person.raw(place)).status).toBe(409);
  const edited: State = await (
    await guest.raw({ ...items, host: true, me: false, name: 'Ava', ready: true })
  ).json();
  expect(mine(edited)).toMatchObject({ host: false, name: 'Theo', ready: false, lines: pepperoni });
  expect(edited.group!.members[0].lines).toEqual([]);
  expect((await guest.raw({ ...items, lines: [] })).status).toBe(409);
  expect((await guest.raw(ready)).status).toBe(409);
  const set = await guest.send({ ...ready, version: mine(edited).version });
  const checkout = { type: 'placeGroup', code, version: set.group!.version } satisfies Command;
  const unready = await guest.send({ ...ready, version: mine(set).version, ready: false });
  expect((await host.raw({ ...checkout, version: unready.group!.version })).status).toBe(409);
  const again = await guest.send({ ...ready, version: mine(unready).version });
  expect((await host.raw(checkout)).status).toBe(409);
  const cleared = await guest.send({ ...items, version: mine(again).version, lines: [] });
  expect(mine(cleared)).toMatchObject({ ready: false, lines: [] });
  expect((await host.raw({ ...checkout, version: cleared.group!.version })).status).toBe(409);
});

test('stock is checked on edits, readiness, and group checkout, then reductions remain possible', async () => {
  const { api, host, guest, ready, code, checkout } = await readyPair();
  const kitchen = await session(api, 'kitchen');
  for (const { itemId } of place.lines)
    await kitchen.send({ type: 'stock', itemId, available: false });
  expect((await host.raw(checkout)).status).toBe(409);
  expect((await kitchen.state()).orders).toHaveLength(0);
  expect((await guest.state()).group).toEqual(ready.group!);
  const version = mine(ready).version;
  expect(
    (
      await guest.raw({
        type: 'setItems',
        code,
        version,
        lines: [{ itemId: 'pepperoni', quantity: 2 }],
      })
    ).status,
  ).toBe(409);
  const fewer = await guest.send({ type: 'setItems', code, version, lines: pepperoni });
  expect(mine(fewer).ready).toBeFalse();
  const mark = {
    type: 'setReady',
    code,
    version: mine(fewer).version,
    ready: true,
  } satisfies Command;
  expect((await guest.raw(mark)).status).toBe(409);
  await kitchen.send({ type: 'stock', itemId: 'pepperoni', available: true });
  const good = await guest.send(mark);
  expect((await host.send({ ...checkout, version: good.group!.version })).orders[0].lines).toEqual(
    pepperoni,
  );
});

test('leaving drops guest items, stale writes cannot resurrect them and ending the group frees everyone', async () => {
  const { host, guest, code, ready, checkout } = await readyPair();
  const leave = { type: 'leaveGroup', code } satisfies Command;
  await guest.send(leave);
  const alone = (await host.state()).group!;
  expect(alone.members).toHaveLength(1);
  expect((await host.raw({ ...checkout, version: alone.version })).status).toBe(409);
  const rejoin = { type: 'joinGroup', code, name: 'Theo' } satisfies Command;
  const back = await guest.send(rejoin);
  expect(mine(back).lines).toHaveLength(0);
  expect(
    (await guest.raw({ type: 'setItems', code, version: mine(ready).version, lines: place.lines }))
      .status,
  ).toBe(409);
  await host.send(leave);
  expect((await guest.state()).group).toBeUndefined();
  expect((await guest.raw(rejoin)).status).toBe(404);
  expect((await host.raw(checkout)).status).toBe(404);
  expect((await guest.send(start)).group!.code).not.toBe(code);
});

test('duplicate names, parallel joins, multiple groups, staff and malformed requests are rejected', async () => {
  const { api, host, guest, code } = await pair();
  const extra = await session(api, 'customer');
  const staff = await session(api, 'kitchen');
  const invite = { type: 'joinGroup', code, name: 'Mina' } satisfies Command;
  expect((await staff.raw(start)).status).toBe(403);
  expect((await staff.raw(invite)).status).toBe(403);
  expect((await extra.raw({ ...invite, name: '  aVA ' })).status).toBe(409);
  expect((await guest.raw(start)).status).toBe(409);
  expect((await host.raw(invite)).status).toBe(409);
  for (const invalid of [
    { ...start, name: ' ' },
    { ...start, name: 'a'.repeat(25) },
    { ...invite, name: 0 },
    { ...invite, code: 123456 },
    { ...invite, code: 'AB!CDE' },
    { ...start, address: 'unknown' },
    { type: 'setItems', code, version: 0, lines: [] },
    { type: 'setReady', code, version: 1, ready: 1 },
    { type: 'placeGroup', code, version: '1' },
    { type: 'setItems', code, version: 1, lines: [{ itemId: 'caesar', quantity: 0 }] },
  ])
    expect((await extra.raw(invalid)).status).toBe(400);
  const requests = await Promise.all(
    Array.from({ length: 5 }, async (_, i) => {
      const person = await session(api, 'customer');
      return person.raw({ ...invite, name: 'Person ' + i });
    }),
  );
  expect(requests.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 409]);
  expect((await host.state()).group!.members).toHaveLength(6);
});
