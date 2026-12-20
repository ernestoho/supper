const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox'],
  });
  const buyer = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await buyer.newPage();
  const url = process.env.DEMO_URL || 'http://127.0.0.1:8788/';
  try {
    await page.goto(url);
    await page.getByText('Productos para tu hogar').waitFor();
    await page.getByRole('button', { name: 'Agregar Arroz selecto' }).click();
    await page.getByRole('tab', { name: 'Carrito' }).click();
    await page.getByRole('button', { name: 'Solicitar pago a un familiar' }).click();
    await page.getByText('Pendiente de pago').waitFor();
    const payLink = await page.locator('text=/http.*pay=/').innerText();
    const payer = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const remote = await payer.newPage();
    await remote.goto(payLink);
    await remote.getByText('Paga la compra de tu familia').waitFor();
    await remote.getByRole('button', { name: /Simular pago de/ }).click();
    await remote.getByText('Pago confirmado (demo)', { exact: true }).waitFor();
    const receipt = await remote.locator('text=/http.*receipt=/').innerText();
    await page.goto(receipt);
    await page.getByText('Confirmación simulada recibida.').waitFor();
    await page.getByRole('tab', { name: 'Tienda' }).click();
    await page.getByRole('button', { name: 'Aceptar y preparar' }).click();
    await page.getByRole('button', { name: 'Pedido listo' }).click();
    await page.getByRole('tab', { name: 'Reparto' }).click();
    await page.getByRole('button', { name: 'Recoger pedido' }).click();
    await page.getByRole('button', { name: 'Confirmar entrega' }).click();
    await page.getByRole('tab', { name: 'Pedidos' }).click();
    await page.getByText('Entregado', { exact: true }).first().waitFor();
    await page.screenshot({ path: '/tmp/delacruz-orders.png' });
    await page.getByRole('tab', { name: 'Inicio' }).click();
    await page.screenshot({ path: '/tmp/delacruz-home.png' });
    assert.equal(await page.getByText('Productos para tu hogar').count(), 1);
    console.log(
      'PASS: shopper, separate payer, receipt return, staff preparation, driver delivery, customer tracking',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
