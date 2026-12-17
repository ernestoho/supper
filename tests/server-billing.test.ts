import { afterEach, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { Command, Line, State } from '../src/domain/model';
import { cleanup, client, launch, place, session, stop, temporaryDirectory } from './support';

afterEach(cleanup);

type Actor = ReturnType<typeof client>;
const start = {
  type: 'startGroup',
  name: 'Ava',
  address: place.address,
  split: true,
} satisfies Command;
const pizza: Line[] = [{ itemId: 'pepperoni', quantity: 1 }];

function me(state: State) {
  return state.group!.members.find((m) => m.me)!;
}

async function reject(actor: Actor, command: unknown) {
  const response = await actor.raw(command);
  expect([400, 403, 404, 409, 422]).toContain(response.status);
}

async function addGuest(guest: Actor, code: string, name: string, lines: Line[]) {
  const joined = await guest.send({ type: 'joinGroup', code, name });
  return guest.send({ type: 'setItems', code, version: me(joined).version, lines });
}

async function order(filename = ':memory:', quantity: 1 | 2 = 1) {
  const api = launch({ filename });
  const host = await session(api, 'customer');
  const theo = await session(api, 'customer');
  const mina = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  const courier = await session(api, 'courier');
  const group = (await host.send(start)).group!;
  expect(group.split).toBe(true);
  const { code } = group;
  const first = await addGuest(theo, code, 'Theo', pizza);
  const second = await addGuest(mina, code, 'Mina', [{ itemId: 'pepperoni', quantity }]);
  const ready = { type: 'setReady', code, ready: true } as const;
  await theo.send({ ...ready, version: me(first).version, amount: 2480 });
  const confirmed = await mina.send({
    ...ready,
    version: me(second).version,
    amount: quantity === 1 ? 2480 : 4961,
  });
  const checkout = {
    type: 'placeGroup',
    code,
    version: confirmed.group!.version,
  } satisfies Command;
  const placed = await host.send(checkout);
  return {
    api,
    host,
    theo,
    mina,
    kitchen,
    courier,
    checkout,
    placed,
    orderId: placed.orders[0].id,
  };
}

async function deliver({
  kitchen,
  courier,
  orderId,
}: {
  kitchen: Actor;
  courier: Actor;
  orderId: number;
}) {
  await kitchen.send({ type: 'accept', orderId });
  await kitchen.send({ type: 'ready', orderId });
  expect((await courier.state()).orders[0].shares).toBeUndefined();
  await courier.send({ type: 'claim', orderId });
  await courier.send({ type: 'pickup', orderId });
  const delivered = await courier.send({ type: 'deliver', orderId });
  expect(delivered.orders[0].shares).toBeUndefined();
}

test('split checkout reconciles the rounding cent and exposes only each payer’s own share', async () => {
  const { host, theo, mina, kitchen, placed, checkout } = await order();
  const invoice = (await kitchen.state()).orders[0];
  // two guests each pay 2195 plus 285 tax. the order rounds the combined tax to 610.
  expect(invoice.totals).toEqual({ subtotal: 4390, delivery: 299, tax: 610, total: 5299 });
  expect(invoice.lines).toEqual([{ itemId: 'pepperoni', quantity: 2 }]);
  const shares = invoice.shares!;
  expect(shares).toHaveLength(3);
  expect(shares.reduce((sum, share) => sum + share.total, 0)).toBe(5299);
  for (const share of shares) {
    expect(share.refunded).toBe(0);
    expect(share.lines.reduce((sum, line) => sum + line.amount, share.delivery)).toBe(share.total);
  }
  for (const [name, actor] of [
    ['Ava', host],
    ['Theo', theo],
    ['Mina', mina],
  ] as const) {
    const share = shares.find((s) => s.name === name)!;
    expect((await actor.state()).orders[0].shares).toEqual([share]);
    if (name === 'Ava') {
      expect(share).toMatchObject({ total: 339, delivery: 339, lines: [] });
    } else {
      expect(share).toMatchObject({
        total: 2480,
        delivery: 0,
        lines: [{ itemId: 'pepperoni', quantity: 1, amount: 2480 }],
      });
    }
  }
  expect(await host.send(checkout)).toEqual(placed);
  expect((await kitchen.state()).orders).toHaveLength(1);
});

test('split must be boolean and solo or ordinary group orders do not create shares', async () => {
  const api = launch();
  const host = await session(api, 'customer');
  const guest = await session(api, 'customer');
  for (const split of ['true', 1, null, {}, []]) {
    expect((await host.raw({ ...start, split })).status).toBe(400);
  }
  expect((await host.state()).group).toBeUndefined();
  const solo = await host.send(place);
  expect(solo.orders[0].shares).toBeUndefined();
  const { code } = (await host.send({ type: 'startGroup', name: 'Ava', address: place.address }))
    .group!;
  const added = await addGuest(guest, code, 'Theo', pizza);
  const confirmed = await guest.send({
    type: 'setReady',
    code,
    version: me(added).version,
    ready: true,
  });
  const regular = await host.send({ type: 'placeGroup', code, version: confirmed.group!.version });
  expect(regular.orders[0].shares).toBeUndefined();
  expect((await guest.state()).orders[0].shares).toBeUndefined();
});

test('stale authorization never approves a changed bag and tax rounds once per guest', async () => {
  const api = launch();
  const host = await session(api, 'customer');
  const guest = await session(api, 'customer');
  const { code } = (await host.send(start)).group!;
  const added = await addGuest(guest, code, 'Theo', pizza);
  expect(added.group!.split).toBe(true);
  const ready = { type: 'setReady', ready: true, code, version: me(added).version } as const;
  for (const amount of [
    undefined,
    null,
    '2480',
    0,
    -1,
    2479,
    2481,
    2480.5,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    await reject(guest, { ...ready, amount });
  }
  expect(await guest.state()).toEqual(added);
  const approved = await guest.send({ ...ready, amount: 2480 });
  const changed = await guest.send({
    type: 'setItems',
    code,
    version: me(approved).version,
    lines: [...pizza, { itemId: 'lemonade', quantity: 1 }],
  });
  expect(me(changed).ready).toBe(false);
  await reject(host, { type: 'placeGroup', code, version: changed.group!.version });
  await reject(guest, { ...ready, amount: 3040 });
  const updated = { ...ready, version: me(changed).version };
  for (const amount of [2480, 3039]) await reject(guest, { ...updated, amount });
  const reapproved = await guest.send({ ...updated, amount: 3040 });
  await reject(host, { type: 'placeGroup', code, version: approved.group!.version });
  await host.send({ type: 'placeGroup', code, version: reapproved.group!.version });
  const [share] = (await guest.state()).orders[0].shares!;
  expect(share.total).toBe(3040);
  expect(share.lines.reduce((sum, line) => sum + line.amount, 0)).toBe(3040);
});

test('host cancellation and kitchen cancellation credit every payer including the delivery fee', async () => {
  for (const preparing of [false, true]) {
    const { host, kitchen, theo, mina, orderId, checkout } = await order();
    const cancel = { type: 'cancel', orderId } satisfies Command;
    await reject(mina, cancel);
    if (preparing) await kitchen.send({ type: 'accept', orderId });
    const actor = preparing ? kitchen : host;
    await actor.send(cancel);
    const cancelled = await kitchen.state();
    const receipt = cancelled.orders[0];
    expect(receipt.status).toBe('cancelled');
    expect(receipt.shares!.reduce((sum, share) => sum + share.refunded, 0)).toBe(
      receipt.totals.total,
    );
    for (const person of [host, theo, mina]) {
      const [share] = (await person.state()).orders[0].shares!;
      expect(share.refunded).toBe(share.total);
    }
    await host.send(checkout);
    await reject(theo, { type: 'reportMissing', orderId, itemId: 'pepperoni' });
    expect(await kitchen.state()).toEqual(cancelled);
  }
});

test('missing items can only be reported by their payer after delivery and refunded by the kitchen', async () => {
  const data = await order();
  const { api, host, kitchen, theo, mina, courier, orderId } = data;
  const outsider = await session(api, 'customer');
  const report = { type: 'reportMissing', orderId, itemId: 'pepperoni' } satisfies Command;
  const refund = { type: 'refund', orderId, name: 'Theo', itemId: 'pepperoni' } satisfies Command;
  await reject(theo, report);
  await deliver(data);
  const before = await kitchen.state();
  for (const person of [host, outsider, kitchen, courier]) await reject(person, report);
  await reject(theo, { ...report, itemId: 'lemonade' });
  await reject(kitchen, refund);
  expect(await kitchen.state()).toEqual(before);
  const reported = await theo.send(report);
  expect(reported.orders[0].shares![0].lines[0].state).toBe('reported');
  expect(await theo.send(report)).toEqual(reported);
  for (const actor of [host, outsider, theo, mina, courier]) await reject(actor, refund);
  await reject(kitchen, { ...refund, name: 'Mina' });
  await reject(kitchen, { ...refund, itemId: 'caesar' });
  const result = await kitchen.send(refund);
  const theoShare = result.orders[0].shares!.find((s) => s.name === 'Theo')!;
  expect(theoShare.refunded).toBe(2480);
  expect(theoShare.lines[0].state).toBe('refunded');
  const minaShare = (await mina.state()).orders[0].shares![0];
  expect(minaShare.refunded).toBe(0);
  expect(minaShare.lines[0].state).toBeUndefined();
});

test('concurrent refunds and restart retries credit the whole payer line once, ignoring client amounts', async () => {
  const filename = join(temporaryDirectory(), 'split.sqlite');
  const data = await order(filename, 2);
  const { api, kitchen, mina, theo, orderId } = data;
  await deliver(data);
  const report = { type: 'reportMissing', orderId, itemId: 'pepperoni' } satisfies Command;
  const refund = { type: 'refund', orderId, name: 'Mina', itemId: 'pepperoni' } satisfies Command;
  await mina.send(report);
  const responses = await Promise.all(
    [1, 99999].map((amount) => kitchen.raw({ ...refund, amount })),
  );
  expect(responses.map((r) => r.status)).toEqual([200, 200]);
  const credited = await kitchen.state();
  const mine = (await mina.state()).orders[0].shares![0];
  expect(mine).toMatchObject({
    name: 'Mina',
    total: 4961,
    refunded: 4961,
    lines: [{ itemId: 'pepperoni', quantity: 2, amount: 4961, state: 'refunded' }],
  });
  await stop(api);
  const restored = launch({ filename });
  expect(await client(restored, kitchen.token).send(refund)).toEqual(credited);
  expect((await client(restored, mina.token).state()).orders[0].shares).toEqual([mine]);
  expect((await client(restored, theo.token).state()).orders[0].shares![0].refunded).toBe(0);
});

test('successive host line credits include the rounding cent but leave the delivery charge intact', async () => {
  const api = launch();
  const host = await session(api, 'customer');
  const guest = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  const courier = await session(api, 'courier');
  const opened = await host.send(start);
  const { code } = opened.group!;
  await host.send({
    type: 'setItems',
    code,
    version: me(opened).version,
    lines: [...pizza, { itemId: 'lemonade', quantity: 1 }],
  });
  const added = await addGuest(guest, code, 'Theo', pizza);
  const ready = await guest.send({
    type: 'setReady',
    code,
    version: me(added).version,
    ready: true,
    amount: 2480,
  });
  const receipt = (await host.send({ type: 'placeGroup', code, version: ready.group!.version }))
    .orders[0];
  const orderId = receipt.id;
  expect(receipt.shares![0]).toMatchObject({
    name: 'Ava',
    total: 3378,
    delivery: 338,
    refunded: 0,
    lines: [
      { itemId: 'pepperoni', amount: 2480 },
      { itemId: 'lemonade', amount: 560 },
    ],
  });
  await deliver({ kitchen, courier, orderId });
  await reject(guest, { type: 'reportMissing', orderId, itemId: 'lemonade', name: 'Ava' });
  for (const [itemId, credited] of [
    ['lemonade', 560],
    ['pepperoni', 3040],
  ] as const) {
    const report = { type: 'reportMissing', orderId, itemId } satisfies Command;
    await host.send(report);
    await kitchen.send({ type: 'refund', orderId, itemId, name: 'Ava' });
    const after = await host.state();
    expect(after.orders[0].shares![0].refunded).toBe(credited);
    expect(await host.send(report)).toEqual(after);
  }
  expect((await guest.state()).orders[0].shares![0].refunded).toBe(0);
});
