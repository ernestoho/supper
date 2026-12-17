# Supper

Supper is an Expo Router app for rehearsing a delivery across multiple devices. A host orders for a group at Frankie's, a fictional Toronto restaurant. The kitchen and courier work from the same order. Pick a role in the header or open a role directly.

The latest version lives on `main`. Review the original [group ordering change](https://github.com/rami-maalouf/supper/compare/solo-order...feat/group-orders) with `git diff solo-order...feat/group-orders`. It spans the customer bag, inventory checks, order placement, receipt access and delivery. The kitchen and courier still receive an ordinary ticket.

## Try it on one computer

```sh
bun install --frozen-lockfile
bun run table
```

Open [the service table](http://127.0.0.1:8787/table.html) and select **All five seats**. The frames use separate session keys, including after refresh. Once the web app has been exported, `bun run preview` starts it again. Run `bun run table` after UI changes to rebuild the export.

1. On **Host**, choose **Group order**, enter a name and start the group. On both guest screens, choose **Group order** and **Join a group**. Give each guest a different name and enter the host's six-character code.
2. Add Hot honey pepperoni for the host, Margherita for Theo and Wild mushroom for Mina. Open each bag. Have both guests tap **I'm ready**. A guest can choose **Edit my items** to pause checkout.
3. On **Kitchen**, open **Menu** and turn off Wild mushroom. Watch checkout on the host. With stock restored the order costs $72.14. For a harder case, leave it sold out. Have Mina edit her items, remove the mushroom pizza, go back to the menu and choose Margherita. The new total is $68.75. She must confirm again.
4. Place the order on the host. Check all three receipts. For the substitution, look for one pepperoni, two Margheritas and a single $2.99 delivery fee. Only the host can cancel from a customer screen, and only before the kitchen accepts.
5. In **Kitchen**, accept the ticket and mark it ready. On **Courier**, accept the delivery, confirm pickup, then confirm delivery. Check the order number and status across all five screens. Turn Wild mushroom back on before the next take.

The service stores sessions, groups, stock and orders in `.supper/orders.sqlite`. To start a fresh rehearsal without deleting earlier takes, stop the preview and run `SUPPER_DB=.supper/take-2.sqlite bun run preview` with an unused filename. A personal bag stays in memory. Group items persist on the server.

## Recover a delivery

Select **Six seats** on the table. Let the first courier accept the job, then release it before pickup. Only the other courier can take it now. After pickup, choose **Report a problem** and **No building access**. The host can choose **Meet outside**. Guests can see the reply. The courier must retry before confirming the handoff. Try reloading a screen mid-delivery to verify the recovery survives a restart.

## Run on Expo Simulators

The linked Expo project is [@app-demos/supper](https://expo.dev/accounts/app-demos/projects/supper). The commands below create private, metered sessions. Use one terminal per device and keep the local server running. Sign in to EAS with access to the project first.

Keep `bun run table` running, then start Metro in a second terminal with `bunx expo start --go --localhost --port 8097`. For a take without the development menu, add `--no-dev --minify`. For Fast Refresh, use the default development mode.

| Command | Role | Device |
| --- | --- | --- |
| `bash scripts/simulator.sh host` | Group host | iPhone 17 |
| `bash scripts/simulator.sh kitchen` | Stock and tickets | iPad (A16) |
| `bash scripts/simulator.sh courier` | Pickup and delivery | Pixel 9 |

Open each printed Expo session link. If prompted, allow Expo Go to open the project. Use the two guest frames on the local service table to join the iPhone's group. You can start another host session as a guest instead.

Each launcher uses its own temporary directory for EAS credentials. Local egress allows Metro on port 8097 and the order service on port 8787. Both platforms open Metro on 127.0.0.1. Android reaches the API at 10.0.2.2. Press Ctrl+C in each device terminal when done. Each session has a five-minute idle timeout and a 14-minute maximum. Confirm the sessions have stopped on Expo, especially after a network failure.

## Verify a change

```sh
bun run check
bunx expo-doctor
bunx playwright install chromium
bun run rehearse
```

The checks cover types, lint and real HTTP requests against SQLite. The browser rehearsals use isolated databases for a solo run and a five-person run. They verify what each role sees, including sold-out stock, a guest changing their mind, a substitution, shared receipts and delivery. Screenshots go to `artifacts/rehearsal` and `artifacts/group`. With FFmpeg on the path, `bun run record` records five browser sessions in `artifacts/group/supper.mp4`.

The manual [EAS workflow](.eas/workflows/verify.yml) runs checks and exports web before building for iOS Simulator. To run it against a clean checkout, use `bunx eas-cli@28.5.0 workflow:run .eas/workflows/verify.yml --non-interactive`. The resulting simulator app still needs a reachable order service.

## What the demo models

The Bun service owns inventory, pricing in Canadian cents and order transitions. It checks version numbers on guest edits and on host checkout. A stale request cannot overwrite a later edit. The checkout transaction checks stock and readiness before creating one order. A repeat submission returns the original order. Only the assigned courier can finish the trip. Active clients check for changes every 1.3 seconds.

This is a private rehearsal. Roles are self-selected, the addresses are presets, the route is illustrated and no money changes hands. There is no public backend, staff identity verification, GPS tracking or payment processor. Keep the default loopback binding. See [photo credits](assets/food/credits.md) for the bundled menu images.
