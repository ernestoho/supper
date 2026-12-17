# Supper

Two people order the same pizza. Only one gets it. Can the kitchen refund the right person after a change of courier and a failed delivery attempt?

Supper is an Expo Router app for testing a group delivery across six independent sessions. Follow [one order from checkout to refund](#split-the-bill-and-refund-a-missing-pizza) as the host, two guests, the kitchen and two couriers. You can run every role in one browser or connect Expo Simulators to the same local service.

<p align="center">
  <img src="docs/menu.png" width="31%" alt="Frankie's menu with a winking pizza seal, delivery address and group ordering.">
  <img src="docs/preparing.png" width="31%" alt="The illustrated order tracker shows a steaming pizza when the kitchen accepts the order.">
  <img src="docs/transit.png" width="31%" alt="The courier's illustrated route from the restaurant to the customer.">
</p>

The latest version lives on `main`. Review the original [group ordering change](https://github.com/rami-maalouf/supper/compare/solo-order...feat/group-orders) with `git diff solo-order...feat/group-orders`. It spans the customer bag, inventory checks, order placement, receipt access and delivery. The kitchen and courier still receive an ordinary ticket.

## Try it on one computer

```sh
bun install --frozen-lockfile
bun run table
```

Open [the service table](http://127.0.0.1:8787/table.html). Each seat keeps a separate session across reloads. Use **Show steps** for reminders and the seat picker on narrow screens. Both scenarios below work without an Expo account.

Tap a dish to see the full photo, pick a quantity and check the price. Tap **+** on the photo to add one directly. The receipt icon opens your orders. Use the profile icon to switch roles.

![Six sessions after a pickup changes hands. The first courier is waiting for work and the second has the route.](docs/table.png)

Once the web app has been exported, `bun run preview` starts it again. Run `bun run table` after UI changes to rebuild the export. Press Ctrl+C to stop the server.

## Split the bill and refund a missing pizza

Select **Six seats · Courier reassignment**. These are test payments in Canadian dollars.

1. On **Host**, choose **Group order**, enter Sam, turn on **Split by item** and tap **Start group**. On each guest screen, choose **Group order** and **Join a group**. Join as Theo and Mina with Sam's six-character code. Tap the code to copy it.
2. Add Hot honey pepperoni for Sam, a Margherita for Theo, and a Margherita and Fresh lemonade for Mina. Open all three bags. Theo approves $20.28 and Mina approves $25.88. Sam places the $74.34 order. Sam's $28.18 share includes delivery, tax and any rounding adjustment.
3. On **Kitchen**, accept the order and mark it ready. On **Courier**, accept the delivery, then release it before pickup. Check that the first courier loses access to the job. On **Courier 2**, accept it and confirm pickup.
4. On **Courier 2**, choose **Report a problem** and **No building access**. Reload the host screen. The delivery should still be paused. Only Sam can reply. Choose **Meet outside** and check that both guests see the reply. The courier can now **Retry delivery**, then mark it delivered and confirm.
5. On Mina's receipt, tap **Missing an item?** and **Report missing** beside Margherita. Tap **Send report**. On **Kitchen**, check the name and amount under **Review refund**, then tap **Confirm refund**.

<p align="center">
  <img src="docs/paused.png" width="31%" alt="The host can meet the courier outside after a failed delivery attempt.">
  <img src="docs/reply.png" width="31%" alt="The replacement courier sees the host's reply and can retry delivery.">
  <img src="docs/refunded.png" width="31%" alt="Mina's receipt shows a $20.28 pizza refund and $5.60 left for lemonade.">
</p>

Reload all three receipts. Mina should see a $20.28 credit and owe $5.60 for the lemonade. Theo still owes $20.28 for his pizza. Sam's share stays at $28.18.

After delivery, a diner can report a whole line on their own split receipt. If they ordered two of the same dish, the refund covers both. Cancelling before fulfillment credits every payer, including the host's delivery fee.

## Replace a sold-out dish

Select **All five seats** and leave **Split by item** off for this order.

1. On **Host**, choose **Group order**, enter a name and start the group. On both guest screens, choose **Group order** and **Join a group**. Give each guest a different name and enter the host's six-character code.
2. Add Hot honey pepperoni for the host, Margherita for Theo and Wild mushroom for Mina. Open each bag. Have both guests tap **I'm ready**. A guest can choose **Edit my items** to pause checkout.
3. On **Kitchen**, open **Menu** and turn off Wild mushroom. Watch checkout on the host. With stock restored the order costs $72.14. For a harder case, leave it sold out. Have Mina edit her items, remove the mushroom pizza, go back to the menu and choose Margherita. The new total is $68.75. She must confirm again.
4. Place the order on the host. Check all three receipts. For the substitution, look for one pepperoni, two Margheritas and a single $2.99 delivery fee. Only the host can cancel from a customer screen, and only before the kitchen accepts.
5. In **Kitchen**, accept the ticket and mark it ready. On **Courier**, accept the delivery, confirm pickup, then confirm delivery. Check the order number and status across all five screens. Turn Wild mushroom back on before the next take.

The service stores sessions, groups, stock and orders in `.supper/orders.sqlite`. To start a fresh rehearsal without deleting earlier takes, stop the preview and run `SUPPER_DB=.supper/take-2.sqlite bun run preview` with an unused filename. A personal bag stays in memory. Group items persist on the server.

## Run on Expo Simulators

The linked Expo project [@app-demos/supper](https://expo.dev/accounts/app-demos/projects/supper) is private. Sign in to EAS with access to that project. To use your own account instead, remove `expo.owner` and `expo.extra.eas.projectId` from your copy of `app.json` and run `bunx eas-cli@28.5.0 init` to link your own project.

The commands below create private, metered sessions. Use one terminal per device and keep the local server running.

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

The checks cover types, lint and real HTTP requests against SQLite. The browser rehearsals use isolated databases for solo, five-seat and six-seat orders. They verify stock changes, substitutions, courier reassignment, delivery retries and which receipt gets a refund. The table test exercises each layout and hands a live order to a second courier.

Find screenshots in `artifacts/rehearsal`, `artifacts/group`, `artifacts/recovery` and `artifacts/table`. With FFmpeg on the path, `bun run record` records five browser sessions in `artifacts/group/supper.mp4`.

The manual [EAS workflow](.eas/workflows/verify.yml) runs checks and exports web before building for iOS Simulator. To run it against a clean checkout, use `bunx eas-cli@28.5.0 workflow:run .eas/workflows/verify.yml --non-interactive`. The resulting simulator app still needs a reachable order service.

## What the demo models

The Bun service owns inventory, pricing in Canadian cents and order transitions. It checks version numbers on guest edits and on host checkout. A stale request cannot overwrite a later edit. The checkout transaction checks stock and readiness before creating one order. A repeat submission returns the original order. Only the assigned courier can finish the trip. Active clients check for changes every 1.3 seconds.

The server runs locally. Anyone with access can choose a staff role, so keep the default loopback binding. The restaurant is fictional, the addresses are presets, the route is illustrated and no money changes hands. See [photo credits](assets/food/credits.md) for the bundled menu images.
