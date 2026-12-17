import assert from 'node:assert/strict';
import { chromium, type FrameLocator, type Page } from 'playwright';
import { startServer } from '../server/http';

const wide = { width: 1440, height: 900 };
const layouts = {
  3: ['Host', 'Kitchen', 'Courier'],
  4: ['Host', 'Guest 1', 'Kitchen', 'Courier'],
  5: ['Host', 'Guest 1', 'Guest 2', 'Kitchen', 'Courier'],
  6: ['Host', 'Guest 1', 'Guest 2', 'Kitchen', 'Courier', 'Courier 2'],
};
const seat = (page: Page, title: string) => page.frameLocator('iframe[title="' + title + '"]');
const button = (frame: FrameLocator, name: string) =>
  frame.getByRole('button', { name, exact: true });
const text = (frame: FrameLocator, value: string) =>
  frame.getByText(value, { exact: true }).first().waitFor();

async function capture(page: Page, shot: string) {
  await Promise.all(
    page.frames().map(async (f) => {
      // hidden seats defer loading their photos until they come into view.
      if (f.parentFrame() && !(await (await f.frameElement()).isVisible())) return;
      await f.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (image) => image.decode()));
      });
    }),
  );
  await page.screenshot({ path: 'artifacts/table/' + shot + '.png', animations: 'disabled' });
}

async function verifyRoles(page: Page, expected: string[]) {
  const frames = page.locator('iframe:visible');
  assert.deepEqual(
    await frames.evaluateAll((items) => items.map((item) => item.getAttribute('title'))),
    expected,
  );
  for (const label of expected) {
    const frame = seat(page, label);
    const role = label.startsWith('Courier')
      ? 'Courier'
      : label === 'Kitchen'
        ? 'Kitchen'
        : 'Customer';
    await button(frame, 'Switch role').getByText(role, { exact: true }).waitFor();
    if (role === 'Customer') await button(frame, 'Group order').waitFor();
    else await text(frame, role === 'Kitchen' ? 'All caught up' : 'Waiting for pickups');
  }
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('iframe')).every((item) => {
      const { left, right, top, bottom } = item.getBoundingClientRect();
      return left >= 0 && right <= innerWidth + 1 && top >= 0 && bottom <= innerHeight + 1;
    }),
  );
}

async function join(guest: FrameLocator, name: string, code: string) {
  await button(guest, 'Group order').click();
  await button(guest, 'Join a group').click();
  await guest.getByPlaceholder('Your name').fill(name);
  await guest.getByPlaceholder('Group code').fill(code);
  await button(guest, 'Join group').click();
  await text(guest, 'Code ' + code);
}

async function rehearse(page: Page) {
  const mode = page.getByLabel('Workspaces');
  assert.equal(await mode.inputValue(), '4');
  const host = seat(page, 'Host');
  const guest = seat(page, 'Guest 1');
  const other = seat(page, 'Guest 2');
  const kitchen = seat(page, 'Kitchen');
  const first = seat(page, 'Courier');
  const second = seat(page, 'Courier 2');
  for (const size of [3, 4, 5, 6] as const) {
    await mode.selectOption(String(size));
    await verifyRoles(page, layouts[size]);
    await capture(page, 'seats-' + size);
  }

  const toggleSteps = page.getByRole('button', { name: 'Show steps' });
  await toggleSteps.click();
  await page.locator('#steps').waitFor();
  await page.getByRole('button', { name: 'Hide steps' }).click();
  await page.locator('#steps').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await verifyRoles(page, layouts[6]);
  await capture(page, 'laptop');
  await page.setViewportSize(wide);

  const independentCouriers = await page.evaluate(() => {
    const couriers = Object.keys(localStorage)
      .filter((key) => /^supper-seat-[45]\.supper\.courier\./.test(key))
      .map((key) => localStorage.getItem(key));
    return couriers.length === 2 && new Set(couriers).size === 2;
  });
  assert.ok(independentCouriers, 'Each courier needs a separate seat-specific session');

  await page.setViewportSize({ width: 375, height: 812 });
  const picker = page.getByLabel('Show seat');
  await picker.waitFor();
  await picker.selectOption('Courier 2');
  await verifyRoles(page, ['Courier 2']);
  await capture(page, 'phone');
  await picker.selectOption('Host');
  await verifyRoles(page, ['Host']);
  await page.setViewportSize(wide);
  await picker.waitFor({ state: 'hidden' });
  await verifyRoles(page, layouts[6]);

  await mode.selectOption('4');
  await button(host, 'Group order').click();
  await host.getByPlaceholder('Your name').fill('Ava');
  await button(host, 'Start group').click();
  const invite = await host.getByText(/^Code [A-Z0-9]{6}$/).innerText();
  const code = invite.slice(5);
  await join(guest, 'Theo', code);
  await text(host, '2 people');
  await capture(page, 'joined');
  await mode.selectOption('5');
  await join(other, 'Mina', code);
  await text(host, '3 people');
  await mode.selectOption('6');
  const customers = [host, guest, other];
  await Promise.all(
    customers.map(async (frame) => {
      await text(frame, '3 people');
      await button(frame, 'Add Margherita').click();
      await button(frame, 'Remove Margherita').waitFor();
      await button(frame, 'View bag').click();
    }),
  );
  for (const frame of [guest, other]) await button(frame, 'I’m ready').click();
  await button(host, 'Place group order').click();
  await button(kitchen, 'Accept order').click();
  await button(kitchen, 'Mark ready for pickup').click();
  await button(second, 'Accept delivery').waitFor();
  await button(first, 'Accept delivery').click();
  await text(second, 'Waiting for pickups');
  await button(first, 'Release delivery').click();
  await button(first, 'Confirm release').click();
  await text(first, 'Waiting for pickups');
  await Promise.all(customers.map((frame) => text(frame, 'Finding another courier')));
  await button(second, 'Accept delivery').click();
  await Promise.all(customers.map((frame) => text(frame, 'Pickup reassigned')));
  await button(second, 'Confirm pickup').waitFor();
  await text(first, 'Waiting for pickups');
  await capture(page, 'reassigned');
  await button(second, 'Confirm pickup').click();
  await button(second, 'Mark delivered').click();
  await button(second, 'Confirm delivery').click();
  await Promise.all([...customers, kitchen].map((frame) => text(frame, 'Delivered')));
  await text(second, 'Delivery complete');
  await text(first, 'Waiting for pickups');
  await capture(page, 'delivered');
}

const server = startServer({ webDir: process.env.SUPPER_WEB_DIR || 'dist', filename: ':memory:' });
try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: wide });
    page.setDefaultTimeout(10_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
    });
    await page.goto(new URL('/table.html', server.url).href);
    await rehearse(page);
    assert.deepEqual(errors, []);
    console.log('Checked every table layout, two joins and a delivery handed to a second courier.');
  } finally {
    await browser.close();
  }
} finally {
  await server.stop();
}
