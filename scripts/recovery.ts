import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { startServer } from '../server/http';

const out = 'artifacts/recovery';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const server = startServer({ filename: ':memory:', webDir: 'dist' });
const errors: string[] = [];
async function open(path = '/', width = 390, height = 844) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  await page.goto(new URL(path, server.url).href);
  return page;
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tap = (page: Page, name: string) => button(page, name).click();
const see = (page: Page, text: string) => page.getByText(text, { exact: true }).first().waitFor();
async function capture(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    );
    for (const el of document.querySelectorAll('[role=button], [role=tab], [role=switch]')) {
      const box = el.getBoundingClientRect();
      if (box.left < -1 || box.right > innerWidth + 1)
        throw Error('Offscreen control ' + el.textContent);
    }
  });
  await page.screenshot({ path: out + '/' + name + '.png', animations: 'disabled' });
}
try {
  const [host, theo, mina, kitchen, first, courier] = await Promise.all([
    open(),
    open(),
    open('/', 320, 690),
    open('/kitchen', 820, 1120),
    open('/courier'),
    open('/courier', 360, 780),
  ]);
  const customers = [host, theo, mina];
  const everyone = (text: string) => Promise.all(customers.map((page) => see(page, text)));
  await tap(host, 'Group order');
  await host.getByPlaceholder('Your name').fill('Sam');
  await host.getByRole('switch', { name: 'Split by item' }).click();
  await capture(host, 'split');
  await tap(host, 'Start group');
  const code = (await host.getByText(/^Code [A-Z0-9]{6}$/).innerText()).slice(5);
  await Promise.all(
    [theo, mina].map(async (page, i) => {
      await tap(page, 'Group order');
      await tap(page, 'Join a group');
      await page.getByPlaceholder('Your name').fill(i ? 'Mina' : 'Theo');
      await page.getByPlaceholder('Group code').fill(code);
      await tap(page, 'Join group');
      await see(page, 'Code ' + code);
    }),
  );
  await Promise.all(
    customers.map(async (page, i) => {
      const pizza = i ? 'Margherita' : 'Hot honey pepperoni';
      await tap(page, 'Add ' + pizza);
      await button(page, 'Remove ' + pizza).waitFor();
      if (page === mina) {
        await tap(page, 'Add Fresh lemonade');
        await button(page, 'Remove Fresh lemonade').waitFor();
      }
      await tap(page, 'View bag');
      if (i) {
        const approve = page === mina ? 'Approve $25.88' : 'Approve $20.28';
        await button(page, approve).scrollIntoViewIfNeeded();
        if (page === mina) await capture(page, 'approve');
        await tap(page, approve);
      }
    }),
  );
  await tap(host, 'Place group order');
  await everyone('Order received');
  await Promise.all([see(host, '$28.18'), see(theo, '$20.28'), see(mina, '$25.88')]);
  await everyone('$74.34');
  await tap(kitchen, 'Accept order');
  await tap(kitchen, 'Mark ready for pickup');
  await everyone('Ready for pickup');
  await tap(first, 'Accept delivery');
  await everyone('Courier assigned');
  await tap(first, 'Release delivery');
  await capture(first, 'release');
  await tap(first, 'Confirm release');
  await everyone('Finding another courier');
  await see(first, 'Waiting for pickups');
  await capture(first, 'released');
  await tap(courier, 'Accept delivery');
  await everyone('Pickup reassigned');
  await capture(host, 'replacement');
  await tap(courier, 'Confirm pickup');
  await tap(courier, 'Report a problem');
  await tap(courier, 'No building access');
  await everyone('Delivery paused');
  await see(courier, 'Waiting for a reply');
  await see(theo, 'Waiting for the host to reply.');
  assert.equal(await button(theo, 'Meet outside').count(), 0);
  assert.equal(await button(courier, 'Mark delivered').count(), 0);
  await Promise.all([capture(host, 'paused'), capture(mina, 'guest'), capture(courier, 'waiting')]);
  await host.reload();
  await tap(host, 'Meet outside');
  await see(courier, 'Customer replied');
  await see(mina, 'Host replied');
  await capture(courier, 'reply');
  await tap(courier, 'Retry delivery');
  await everyone('Trying again');
  await tap(courier, 'Mark delivered');
  await tap(courier, 'Confirm delivery');
  await everyone('Delivered');
  await see(kitchen, 'Delivered');
  await see(courier, 'Delivery complete');
  assert.equal(await button(first, 'Accept delivery').count(), 0);
  console.log('Six sessions followed a released pickup, failed handoff, host reply and delivery.');
  await tap(mina, 'Missing an item?');
  await tap(mina, 'Report missing Margherita');
  await capture(mina, 'claim');
  await tap(mina, 'Send report');
  await see(mina, 'Waiting for kitchen review');
  await button(kitchen, 'Review refund').waitFor();
  await capture(kitchen, 'review');
  await tap(kitchen, 'Review refund');
  await tap(kitchen, 'Confirm refund');
  await see(kitchen, 'Mina · $20.28 refunded');
  await see(mina, '$20.28 refunded to you');
  await Promise.all(customers.map((page) => page.reload()));
  await Promise.all([see(host, '$28.18'), see(theo, '$20.28'), see(mina, '$5.60')]);
  await see(mina, '$20.28 refunded to you');
  await tap(mina, 'Your payment');
  await see(mina, 'Refunded');
  await capture(mina, 'refunded');
  assert.equal(await theo.getByText(/refunded to you/).count(), 0);
  console.log('Mina’s refund persisted. Theo paid for the same pizza and kept his original share.');
  assert.deepEqual(errors, []);
} catch (error) {
  for (const [index, context] of browser.contexts().entries()) {
    const page = context.pages()[0];
    if (page) {
      await page.screenshot({ path: out + '/failure-' + index + '.png' }).catch(() => {});
      console.error(
        index,
        await page
          .locator('body')
          .innerText()
          .catch(() => page.url()),
      );
    }
  }
  console.error(errors);
  throw error;
} finally {
  await browser.close();
  await server.stop();
}
