# Supermercado De La Cruz — Expo web demo

This independent static demo preserves the original Supper source and server on the feature branch but the home route uses the supermarket demo. Prices, stock, delivery addresses, roles, and payments are fictional. No actual cards, payments, credentials or live customer data.

## Run
- `bun install --frozen-lockfile`
- `bunx expo start --web`
- `bunx expo export --platform web`
- Link a NEW Expo project via `npx eas-cli@latest init` before deploying; do not reuse the original Supper project.
- Deploy a preview via `npx eas-cli@latest deploy`.

## Rehearsal
1. Add groceries, search/filter, adjust cart and choose a sample address.
2. Request family payment, or simulate immediate payment.
3. Copy the order link into another tab or device. The link includes only the fictional order data. Pick a mock payment method and confirm (no charge).
4. Same-browser tabs automatically synchronize via localStorage. On a separate device, share the generated **receipt link** back to the original buyer; opening it registers the simulated payment locally.
5. Switch to Tienda, accept and prepare the order, mark ready. Switch to Reparto, pick up and deliver. Observe the status on Mis pedidos.
6. Optionally simulate a refund of the first product.

A static web bundle has no shared authoritative database: links are demonstrative, not authenticated/security tokens. Production requires a backend, verified payment webhooks, expiring random tokens, real inventory and RBAC. Do not use this demo to take orders or payments. Staff and delivery are intentionally role-switchable.

## Checks
`bun run check` runs the original backend tests and new supermarket model tests. To run the browser rehearsal, install Playwright Chromium, serve the exported `dist` directory at port 8788, and run `node scripts/grocery-demo-browser.cjs`. Set `CHROMIUM_PATH` if using a separately installed Chromium binary.

### Validation completed
- TypeScript and ESLint passed.
- 29 Bun tests passed (including 3 supermarket demo tests).
- Expo web export completed successfully.
- Chromium browser rehearsal passed at 390 × 844 using independent buyer and payer browser contexts, returning a simulated receipt and completing staff preparation, courier pickup/delivery and customer tracking.
- EAS Hosting deployment requires authentication and linking a fresh Expo project; no deployment or live payments were made.
