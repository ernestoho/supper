import { afterEach, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { Command } from '../src/domain/model';
import { cleanup, launch, temporaryDirectory, stop, client, session, place } from './support';

afterEach(cleanup);

async function claimed(filename = ':memory:') {
  const api = launch({ filename });
  const customer = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  const courier = await session(api, 'courier');
  const other = await session(api, 'courier');
  const orderId = (await customer.send(place)).orders[0].id;
  await kitchen.send({ type: 'accept', orderId });
  await kitchen.send({ type: 'ready', orderId });
  await courier.send({ type: 'claim', orderId });
  return { api, customer, kitchen, courier, other, orderId };
}

test('releasing offers the job only to new couriers, even after restart and later releases', async () => {
  const filename = join(temporaryDirectory(), 'release.sqlite');
  const { api, customer, kitchen, courier, other, orderId } = await claimed(filename);
  const release = { type: 'release', orderId } satisfies Command;
  for (const person of [customer, kitchen, other]) {
    expect((await person.raw(release)).status).toBe(403);
  }
  const released = await courier.send(release);
  expect(released.orders).toBeEmpty();
  expect((await customer.state()).orders[0]).toMatchObject({
    status: 'ready',
    delivery: { releases: 1, attempt: 1 },
  });
  expect((await other.state()).orders[0].status).toBe('ready');
  await stop(api);
  const resumed = launch({ filename });
  const original = client(resumed, courier.token);
  const replacement = client(resumed, other.token);
  expect(await original.state()).toEqual(released);
  expect((await original.raw({ type: 'claim', orderId })).status).toBe(409);
  await replacement.send({ type: 'claim', orderId });
  expect((await original.raw(release)).status).toBe(403);
  await replacement.send(release);
  expect((await original.state()).orders).toBeEmpty();
  expect((await replacement.state()).orders).toBeEmpty();
  const third = await session(resumed, 'courier');
  const taken = await third.send({ type: 'claim', orderId });
  expect(taken.orders[0].delivery).toEqual({ releases: 2, attempt: 1 });
  await third.send({ type: 'pickup', orderId });
  expect((await third.raw(release)).status).toBe(409);
  await third.send({ type: 'deliver', orderId });
  const next = (await client(resumed, customer.token).send({ ...place, requestId: 'another' }))
    .orders[0].id;
  const cook = client(resumed, kitchen.token);
  await cook.send({ type: 'accept', orderId: next });
  await cook.send({ type: 'ready', orderId: next });
  expect((await original.send({ type: 'claim', orderId: next })).orders[0].id).toBe(next);
});

test('a contested release and pickup produce one coherent assignment', async () => {
  const { customer, courier, other, orderId } = await claimed();
  const results = await Promise.all([
    courier.raw({ type: 'release', orderId }),
    courier.raw({ type: 'pickup', orderId }),
  ]);
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  const released = results[0].ok;
  expect((await customer.state()).orders[0]).toMatchObject({
    status: released ? 'ready' : 'pickedUp',
    delivery: { releases: released ? 1 : 0, attempt: 1 },
  });
  expect((await other.state()).orders).toHaveLength(released ? 1 : 0);
  expect((await courier.state()).orders).toHaveLength(released ? 0 : 1);
});

test('a failed handoff blocks delivery until a customer reply and courier retry, with stale attempts fenced', async () => {
  const filename = join(temporaryDirectory(), 'handoff.sqlite');
  const { api, customer, kitchen, courier, other, orderId } = await claimed(filename);
  const report = { type: 'reportIssue', orderId, attempt: 1, issue: 'noAnswer' } satisfies Command;
  const reply = { type: 'reply', orderId, attempt: 1, reply: 'meetOutside' } satisfies Command;
  const retry = { type: 'retry', orderId, attempt: 1 } satisfies Command;
  const deliver = { type: 'deliver', orderId } satisfies Command;
  expect((await courier.raw(report)).status).toBe(409);
  await courier.send({ type: 'pickup', orderId });
  for (const person of [customer, kitchen, other]) {
    expect((await person.raw(report)).status).toBe(403);
    expect((await person.raw(retry)).status).toBe(403);
  }
  expect((await customer.raw(reply)).status).toBe(409);
  const reported = await courier.send(report);
  expect(reported.orders[0].delivery).toEqual({ releases: 0, attempt: 1, issue: 'noAnswer' });
  expect((await courier.raw(report)).status).toBe(409);
  expect((await courier.raw(deliver)).status).toBe(409);
  expect((await courier.raw(retry)).status).toBe(409);
  expect((await courier.raw(reply)).status).toBe(403);
  expect((await kitchen.raw(reply)).status).toBe(403);
  expect(await customer.state()).toEqual(reported);
  const answered = await customer.send(reply);
  expect((await customer.raw({ ...reply, reply: 'tryAgain' })).status).toBe(409);
  expect((await courier.raw(deliver)).status).toBe(409);
  await stop(api);
  const resumed = launch({ filename });
  const driver = client(resumed, courier.token);
  const recipient = client(resumed, customer.token);
  expect(await driver.state()).toEqual(answered);
  const resumedTrip = await driver.send(retry);
  expect(resumedTrip.orders[0].delivery).toEqual({ releases: 0, attempt: 2 });
  expect((await driver.raw(report)).status).toBe(409);
  expect((await driver.raw(retry)).status).toBe(409);
  await driver.send({ ...report, issue: 'noAccess', attempt: 2 });
  expect((await recipient.raw(reply)).status).toBe(409);
  await recipient.send({ ...reply, reply: 'tryAgain', attempt: 2 });
  expect((await driver.raw(retry)).status).toBe(409);
  await driver.send({ ...retry, attempt: 2 });
  expect((await driver.raw(deliver)).status).toBe(409);
  expect((await driver.raw({ ...deliver, attempt: 2 })).status).toBe(409);
  const delivered = await driver.send({ ...deliver, attempt: 3 });
  expect(delivered.orders[0]).toMatchObject({
    status: 'delivered',
    delivery: { releases: 0, attempt: 3 },
  });
  expect((await driver.raw({ ...report, attempt: 3 })).status).toBe(409);
  expect(await recipient.state()).toEqual(delivered);
});

test('only the host can answer a courier on a shared order', async () => {
  const api = launch();
  const host = await session(api, 'customer');
  const guest = await session(api, 'customer');
  const outsider = await session(api, 'customer');
  const kitchen = await session(api, 'kitchen');
  const courier = await session(api, 'courier');
  const { code } = (await host.send({ type: 'startGroup', name: 'Ava', address: place.address }))
    .group!;
  const joined = await guest.send({ type: 'joinGroup', name: 'Theo', code });
  const items = await guest.send({
    type: 'setItems',
    code,
    lines: place.lines,
    version: joined.group!.members.find((m) => m.me)!.version,
  });
  const ready = await guest.send({
    type: 'setReady',
    code,
    ready: true,
    version: items.group!.members.find((m) => m.me)!.version,
  });
  const orderId = (await host.send({ type: 'placeGroup', code, version: ready.group!.version }))
    .orders[0].id;
  await kitchen.send({ type: 'accept', orderId });
  await kitchen.send({ type: 'ready', orderId });
  await courier.send({ type: 'claim', orderId });
  await courier.send({ type: 'pickup', orderId });
  await courier.send({ type: 'reportIssue', issue: 'noAccess', attempt: 1, orderId });
  const reply = { type: 'reply', orderId, attempt: 1, reply: 'tryAgain' } satisfies Command;
  expect((await guest.raw(reply)).status).toBe(403);
  expect((await outsider.raw(reply)).status).toBe(404);
  await host.send(reply);
  expect((await guest.state()).orders[0].delivery?.reply).toBe('tryAgain');
  await courier.send({ type: 'retry', attempt: 1, orderId });
  await courier.send({ type: 'deliver', orderId, attempt: 2 });
  expect((await guest.state()).orders[0].status).toBe('delivered');
});

test('invalid issue, reply, order and attempt fields leave state unchanged', async () => {
  const { courier, orderId } = await claimed();
  const state = await courier.state();
  for (const invalid of [
    { type: 'release', orderId: 0 },
    { type: 'reportIssue', orderId, attempt: 1, issue: 'other' },
    { type: 'reportIssue', orderId, attempt: 0, issue: 'noAnswer' },
    { type: 'reply', orderId, reply: 'meetOutside' },
    { type: 'reply', orderId, attempt: 1, reply: 'unsupported' },
    { type: 'retry', orderId, attempt: '1' },
    { type: 'retry', orderId, attempt: -1 },
    { type: 'retry', orderId, attempt: 1.01 },
    { type: 'retry', orderId: '1', attempt: 1 },
  ])
    expect((await courier.raw(invalid)).status).toBe(400);
  expect(await courier.state()).toEqual(state);
});
