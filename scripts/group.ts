import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { startServer } from '../server/http';
import { phone, startReel } from './record';

const out = 'artifacts/group';
const filming = process.env.RECORD === '1';
const pizzas = ['Hot honey pepperoni', 'Margherita', 'Wild mushroom'];
const codePattern = /\bCode\s+([A-Z0-9]{6})\b/;

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

function visible(page: Page, text: string) {
  return page.getByText(text, { exact: true }).first().waitFor();
}

async function verifyTicket(page: Page) {
  for (const [item, count] of [
    ['Hot honey pepperoni', '1'],
    ['Margherita', '2'],
  ]) {
    const row = page.getByText(item, { exact: true }).locator('..');
    await row.getByText(count, { exact: true }).waitFor();
  }
  assert.equal(await page.getByText('Wild mushroom', { exact: true }).count(), 0);
}

async function capture(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (image) => image.decode()));
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    );
  });
  await page.screenshot({ path: `${out}/${name}.png`, animations: 'disabled' });
}

async function join(page: Page, name: string, code: string) {
  await button(page, 'Group order').click();
  await button(page, 'Join a group').click();
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('textbox', { name: 'Group code' }).fill(code);
  await capture(page, 'join-' + name);
  if (filming) await Bun.sleep(950);
  await button(page, 'Join group').click();
  await page
    .getByText('Code ' + code)
    .first()
    .waitFor();
}

async function rehearse(browser: Browser, origin: URL) {
  const errors: string[] = [];
  async function open(actor: string, path = '/', viewport = phone) {
    // browser.newPage creates a separate browser context for each actor.
    const page = await browser.newPage({
      viewport: filming ? phone : viewport,
      locale: 'en-CA',
      timezoneId: 'America/Toronto',
    });
    page.setDefaultTimeout(12_000);
    page.on('pageerror', (error) => errors.push(`${actor}: ${error.message}`));
    page.on('response', (response) => {
      if (response.status() >= 400 && new URL(response.url()).pathname === '/commands') {
        errors.push(`${actor}: command returned ${response.status()}`);
      }
    });
    await page.goto(new URL(path, origin).href);
    return page;
  }

  const [host, theo, mina, kitchen, courier] = await Promise.all([
    open('Ava'),
    open('Theo'),
    open('Mina'),
    open('Kitchen', '/kitchen', { width: 1024, height: 768 }),
    open('Courier', '/courier'),
  ]);
  const customers = [host, theo, mina];
  const actors = { host, theo, mina, kitchen, courier };
  const checkout = (disabled: boolean) =>
    host.getByRole('button', { name: 'Place group order', exact: true, disabled });
  const everyoneSees = (status: string) =>
    Promise.all(customers.map((page) => visible(page, status)));

  try {
    assert.equal(new Set(Object.values(actors).map((p) => p.context())).size, 5);
    await Promise.all([
      ...customers.map((page) => button(page, 'Group order').waitFor()),
      visible(kitchen, 'All caught up'),
      visible(courier, 'Waiting for pickups'),
    ]);
    const reel = filming ? await startReel(browser, Object.values(actors)) : null;
    await reel?.cue('Ava starts a group order at Frankie’s.', [host], 1500);
    await button(host, 'Group order').click();
    await host.getByRole('textbox', { name: 'Your name' }).fill('Ava');
    await capture(host, 'start');
    if (reel) await Bun.sleep(850);
    await button(host, 'Start group').click();
    const invite = host.getByText(codePattern).first();
    await invite.waitFor();
    const code = (await invite.innerText()).match(codePattern)?.[1];
    assert.ok(code, 'Expected a six-character invite on the host screen');
    await capture(host, 'invite');
    await reel?.cue('Theo and Mina join with the same code.', [theo, mina]);
    await Promise.all([join(theo, 'Theo', code), join(mina, 'Mina', code)]);

    await reel?.cue('Three people choose three different pizzas.', customers);
    await Promise.all(
      customers.map(async (page, index) => {
        await button(page, 'Add ' + pizzas[index]).click();
        await button(page, 'Remove ' + pizzas[index]).waitFor();
        if (reel) await Bun.sleep(1100);
        await button(page, 'View bag').click();
      }),
    );
    await Promise.all(pizzas.map((pizza) => visible(host, '1 × ' + pizza)));
    await checkout(true).waitFor();
    await capture(host, 'waiting');
    if (reel)
      await Promise.all([
        checkout(true).scrollIntoViewIfNeeded(),
        ...[theo, mina].map((page) => button(page, 'I’m ready').scrollIntoViewIfNeeded()),
      ]);
    await reel?.cue('Ava can only check out when both guests are ready.', [host]);
    await button(theo, 'I’m ready').click();
    await visible(host, 'Waiting for Mina.');
    await checkout(true).waitFor();
    await button(mina, 'I’m ready').click();
    await checkout(false).waitFor();
    await Promise.all([capture(host, 'ready'), capture(theo, 'guest-ready')]);
    await reel?.cue('Theo wants another pizza. Watch Ava’s checkout button.', [theo, host], 1600);
    await button(theo, 'Edit my items').click();
    await visible(host, 'Waiting for Theo.');
    await checkout(true).waitFor();
    await button(theo, 'Add Margherita').click();
    await visible(host, '2 × Margherita');
    await capture(host, 'editing');
    await reel?.cue('The total changes for everyone while checkout is paused.', customers, 1600);
    await button(theo, 'Remove Margherita').click();
    await visible(host, '1 × Margherita');
    await button(theo, 'I’m ready').click();
    await checkout(false).waitFor();
    console.log('Both guests must be ready, including after returning to edit.');

    await reel?.cue('Theo settles on one. Now the kitchen runs out of mushrooms.', [kitchen, mina]);
    await kitchen.getByRole('tab', { name: 'Menu' }).click();
    const stock = kitchen.getByRole('switch', { name: 'Wild mushroom available' });
    if (reel) await Bun.sleep(900);
    await stock.click();
    await visible(kitchen, 'Sold out');
    await visible(host, 'Sold out');
    await checkout(true).waitFor();
    await checkout(true).scrollIntoViewIfNeeded();
    await Promise.all([capture(host, 'sold-out'), capture(kitchen, 'stock')]);
    await reel?.cue(
      'Mina’s pizza is sold out. Even a ready group can’t order it.',
      [host, mina, kitchen],
      2300,
    );
    await reel?.cue('Mina switches to a Margherita. Theo keeps his.', [mina], 1300);
    await button(mina, 'Edit my items').click();
    await button(mina, 'Remove Wild mushroom').click();
    await visible(host, 'Waiting for Mina.');
    await checkout(true).waitFor();
    await button(mina, 'Back to menu').click();
    await button(mina, 'Add Margherita').click();
    await button(mina, 'Remove Margherita').waitFor();
    if (reel) await Bun.sleep(850);
    await button(mina, 'View bag').click();
    await everyoneSees('$68.75');
    await checkout(true).waitFor();
    await button(mina, 'I’m ready').click();
    await checkout(false).waitFor();
    await checkout(false).scrollIntoViewIfNeeded();
    await capture(host, 'substitution');
    console.log('Mina replaced the sold-out pizza. All three saw the new total before checkout.');
    await kitchen.getByRole('tab', { name: 'Orders' }).click();
    await capture(host, 'checkout');
    await reel?.cue('The new total is $68.75. Ava places one order for all three.', [host], 1900);
    await checkout(false).click();
    await host.waitForURL('**/orders');
    await visible(host, 'Order received');
    await Promise.all([theo, mina].map((page) => page.waitForURL('**/orders')));
    await everyoneSees('Order received');
    await button(host, 'Cancel order').waitFor();
    await reel?.cue('Three matching receipts. One kitchen ticket.', [...customers, kitchen]);
    await Promise.all(
      customers.map(async (page, index) => {
        const details = page.getByRole('button', { name: /^Order details/ });
        await details.click();
        await visible(page, '1 × Hot honey pepperoni');
        await visible(page, '2 × Margherita');
        // the two guests ordered the same pizza. charge one delivery fee.
        for (const value of ['$57.85', '$2.99', '$7.91', '$68.75']) await visible(page, value);
        assert.equal(await button(page, 'Cancel order').count(), page === host ? 1 : 0);
        await capture(page, 'receipt-' + ['host', 'theo', 'mina'][index]);
        if (reel) await Bun.sleep(1600);
        await details.click();
      }),
    );
    await verifyTicket(kitchen);
    await button(kitchen, 'Accept order').waitFor();
    await capture(kitchen, 'ticket');
    console.log('One kitchen ticket, matching receipts and host-only cancellation.');

    await reel?.cue('Frankie’s accepts the order and prepares all three pizzas.', [kitchen]);
    await button(kitchen, 'Accept order').click();
    await everyoneSees('In the kitchen');
    if (reel) await Bun.sleep(900);
    await button(kitchen, 'Mark ready for pickup').click();
    await everyoneSees('Ready for pickup');
    await reel?.cue('The courier accepts the delivery and checks the ticket.', [courier, kitchen]);
    await button(courier, 'Accept delivery').click();
    await everyoneSees('Courier assigned');
    await verifyTicket(courier);
    await capture(courier, 'pickup');
    if (reel) await Bun.sleep(1350);
    await button(courier, 'Confirm pickup').click();
    await everyoneSees('On the way');
    await Promise.all([capture(courier, 'en-route'), capture(mina, 'tracking')]);
    await reel?.cue('Everyone can follow the same delivery.', customers, 1700);
    await button(courier, 'Mark delivered').click();
    if (reel) await Bun.sleep(700);
    await button(courier, 'Confirm delivery').click();
    await Promise.all([
      everyoneSees('Delivered'),
      visible(kitchen, 'Delivered'),
      visible(courier, 'Delivery complete'),
    ]);
    await Promise.all(
      Object.entries(actors).map(([role, page]) => capture(page, 'delivered-' + role)),
    );
    assert.deepEqual(errors, []);
    await reel?.cue('Delivered. All five screens agree.', Object.values(actors), 2100);
    await reel?.finish();
    console.log(`Delivered one group order across five isolated sessions. Screenshots in ${out}.`);
  } catch (error) {
    for (const [role, page] of Object.entries(actors)) {
      await page.screenshot({ path: `${out}/failure-${role}.png` }).catch(() => {});
      console.error(
        role,
        await page
          .locator('body')
          .innerText()
          .catch(() => page.url()),
      );
    }
    if (errors.length) console.error(errors);
    throw error;
  }
}

if (!existsSync('dist/index.html')) throw new Error('Run bun run export:web before rehearsing.');
mkdirSync(out, { recursive: true });
const server = startServer({ filename: ':memory:', webDir: 'dist' });
try {
  const browser = await chromium.launch({ headless: true });
  try {
    await rehearse(browser, server.url);
  } finally {
    await browser.close();
  }
} finally {
  await server.stop();
}
