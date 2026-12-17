import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { startServer } from '../server/http';

const out = 'artifacts/rehearsal';
const phone = { width: 390, height: 844 };
const pageErrors: string[] = [];

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

function visible(page: Page, text: string) {
  return page.getByText(text, { exact: true }).first().waitFor({ state: 'visible' });
}

async function capture(page: Page, name: string) {
  // wait for the current frame to use the bundled type and decoded menu photos.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (image) => image.decode()));
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    );
  });
  await page.screenshot({ path: `${out}/${name}.png`, animations: 'disabled' });
}

async function narrow(page: Page, name: string) {
  const original = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 690 });
  await capture(page, name);
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const findings: string[] = [];
    if (document.documentElement.scrollWidth > width) findings.push('page');
    for (const element of document.querySelectorAll(
      '[role="button"],[role="switch"],[role="tab"]',
    )) {
      const bounds = element.getBoundingClientRect();
      if (bounds.left < -1 || bounds.right > width + 1) {
        findings.push(element.getAttribute('aria-label') ?? element.textContent ?? element.tagName);
      }
    }
    return findings;
  });
  assert.deepEqual(overflow, [], `${name} overflows at 320px: ${overflow.join(', ')}`);
  await page.setViewportSize(original);
}

async function rehearse(browser: Browser, origin: URL) {
  async function open(path: string, viewport: typeof phone) {
    // a fresh context gives each actor their own browser storage and role session.
    const page = await browser.newPage({
      viewport,
      locale: 'en-CA',
      timezoneId: 'America/Toronto',
    });
    page.setDefaultTimeout(12_000);
    page.on('pageerror', (error) => pageErrors.push(`${path}: ${error.message}`));
    await page.goto(new URL(path, origin).href);
    return page;
  }
  const [customer, kitchen, courier] = await Promise.all([
    open('/', phone),
    open('/kitchen', { width: 1024, height: 768 }),
    open('/courier', { width: 393, height: 852 }),
  ]);
  try {
    const add = button(customer, 'Add Hot honey pepperoni');
    await Promise.all([
      add.waitFor(),
      visible(kitchen, 'All caught up'),
      visible(courier, 'Waiting for pickups'),
    ]);
    await Promise.all([
      capture(customer, 'menu'),
      capture(kitchen, 'kitchen-empty'),
      capture(courier, 'courier-empty'),
    ]);
    await customer.setViewportSize({ width: 1280, height: 880 });
    await capture(customer, 'desktop');
    await customer.setViewportSize(phone);
    await narrow(customer, 'narrow');
    await button(customer, 'Group order').click();
    await button(customer, 'Join a group').click();
    await customer.getByPlaceholder('Your name').fill('Sam');
    await customer.getByPlaceholder('Group code').fill('AAAAAA');
    await button(customer, 'Join group').click();
    const invalidCode = customer.getByText('This group is closed or the code is incorrect.');
    await invalidCode.waitFor();
    assert.equal(await invalidCode.count(), 1);
    await button(customer, 'New group').click();
    await invalidCode.waitFor({ state: 'detached' });
    assert.equal(await customer.getByPlaceholder('Your name').inputValue(), 'Sam');
    await button(customer, 'Close').click();
    await button(customer, 'Drinks').click();
    await visible(customer, 'Fresh lemonade');
    assert.equal(await add.count(), 0);
    await button(customer, 'All').click();
    await button(customer, 'Deliver to 55 Stewart St').click();
    await button(customer, '18 Yorkville Ave').click();
    await button(customer, 'Deliver to 18 Yorkville Ave').waitFor();
    await button(customer, 'View Hot honey pepperoni').click();
    await button(customer, 'Add to bag').waitFor();
    await button(customer, 'Add Hot honey pepperoni').last().click();
    await visible(customer, '$43.90');
    await capture(customer, 'dish');
    await button(customer, 'Add to bag').click();
    await button(customer, 'View bag').click();
    await visible(customer, '18 Yorkville Ave');
    await visible(customer, '$43.90');
    await button(customer, 'Remove').click();
    await visible(customer, 'Your bag is empty');
    await capture(customer, 'empty-bag');
    await button(customer, 'Browse menu').click();
    await button(customer, 'Deliver to 18 Yorkville Ave').click();
    await button(customer, '55 Stewart St').click();
    await button(customer, 'Deliver to 55 Stewart St').waitFor();
    console.log('Verified category filters, delivery address, dish quantities and empty bag.');
    await add.click();
    await button(customer, 'View bag').click();
    const checkout = (disabled: boolean) =>
      customer.getByRole('button', { name: 'Place order', exact: true, disabled });
    await checkout(false).waitFor();
    await capture(customer, 'bag');
    await narrow(customer, 'narrow-bag');

    await kitchen.getByRole('tab', { name: 'Menu' }).click();
    const available = kitchen.getByRole('switch', { name: 'Hot honey pepperoni available' });
    await available.click();
    await visible(kitchen, 'Sold out');
    await checkout(true).waitFor();
    await capture(customer, 'sold-out');
    await capture(kitchen, 'kitchen-stock');
    await available.click();
    await checkout(false).waitFor();
    await kitchen.getByRole('tab', { name: 'Orders' }).click();
    console.log('Stock reversal blocked checkout and restored the bag.');

    // sample the transition itself. a screenshot after the receipt loads misses layout shifts.
    await customer.evaluate(() => {
      const header = document.querySelector('[aria-label="Switch role"]')!;
      const start = header.getBoundingClientRect().top;
      const sample = () => {
        if (!header.isConnected) return;
        if (Math.abs(header.getBoundingClientRect().top - start) > 1) {
          throw new Error('The header moved while opening the receipt.');
        }
        if (location.pathname !== '/orders' || !document.body.innerText.includes('Order received'))
          requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await checkout(false).click();
    await customer.waitForURL('**/orders');
    await visible(customer, 'Order received');
    await customer.reload();
    await visible(customer, 'Order received');
    await capture(customer, 'placed');
    await button(kitchen, 'Accept order').waitFor();
    await visible(kitchen, 'Hot honey pepperoni');
    await capture(kitchen, 'kitchen-ticket');
    await narrow(kitchen, 'narrow-kitchen');
    await button(kitchen, 'Accept order').click();
    await visible(customer, 'In the kitchen');
    await capture(customer, 'preparing');
    await button(kitchen, 'Mark ready for pickup').click();
    await visible(customer, 'Ready for pickup');
    await capture(customer, 'ready');
    await button(courier, 'Accept delivery').click();
    await visible(customer, 'Courier assigned');
    await button(courier, 'Confirm pickup').waitFor();
    await capture(courier, 'courier');
    await narrow(courier, 'narrow-courier');
    await button(courier, 'Confirm pickup').click();
    await visible(customer, 'On the way');
    await capture(customer, 'on-the-way');
    await button(courier, 'Mark delivered').click();
    await button(courier, 'Confirm delivery').click();
    await Promise.all([
      visible(customer, 'Delivered'),
      visible(kitchen, 'Delivered'),
      visible(courier, 'Delivery complete'),
    ]);
    await capture(customer, 'delivered');
    await narrow(customer, 'narrow-delivered');
    for (const [role, heading] of [
      ['Kitchen', 'Order queue'],
      ['Courier', 'Available pickups'],
      ['Customer', 'Group order'],
    ]) {
      await button(customer, 'Switch role').click();
      await button(customer, role).click();
      await visible(customer, heading);
    }
    await button(customer, 'My orders').click();
    await visible(customer, 'Delivered');
    console.log('Switched through all roles and returned to the original customer receipt.');
    assert.deepEqual(pageErrors, []);
    console.log(`Delivered across three independent sessions. Screenshots in ${out}.`);
  } catch (error) {
    for (const [name, page] of Object.entries({ customer, kitchen, courier })) {
      await page.screenshot({ path: `${out}/failure-${name}.png` }).catch(() => {});
      console.error(
        name,
        await page
          .locator('body')
          .innerText()
          .catch(() => page.url()),
      );
    }
    if (pageErrors.length) console.error(pageErrors);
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
