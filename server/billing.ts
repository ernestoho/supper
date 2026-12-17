import type { Database } from 'bun:sqlite';
import type { BillingCommand, Group, Order, Role, Share } from '../src/domain/model';
import { splitShares } from '../src/domain/shares';
import { RequestError } from './input';

// a host row opts a cart into split payment. guest rows record approved amounts.
// checkout seals the roster and freezes an itemized receipt for each participant.
export const billingSchema = `
  CREATE TABLE IF NOT EXISTS payments (
    code TEXT NOT NULL,
    customer INTEGER NOT NULL,
    approved INTEGER,
    receipt TEXT CHECK (receipt IS NULL OR json_valid(receipt)),
    PRIMARY KEY (code, customer),
    FOREIGN KEY (code, customer) REFERENCES participants(code, customer) ON DELETE CASCADE
  ) STRICT;
  CREATE INDEX IF NOT EXISTS customer_payments ON payments(customer, code);
`;

export function approve(db: Database, group: Group, customer: number, amount?: number) {
  const mine = group.members.findIndex((m) => m.me);
  const expected = splitShares(group.members)[mine].total;
  if (expected !== amount) throw new RequestError(409, 'Review and approve your current share.');
  db.query('INSERT OR REPLACE INTO payments (code,customer,approved) VALUES (?,?,?)').run(
    group.code,
    customer,
    amount,
  );
}

export function settle(db: Database, group: Group) {
  const save = db.query(`
    UPDATE payments SET receipt = ?, approved = ?
    WHERE code = ? AND customer = (SELECT customer FROM participants WHERE code = ? AND name = ?)
    AND (approved = ? OR customer = (SELECT host FROM carts WHERE code = ?))
  `);
  for (const share of splitShares(group.members)) {
    const { changes } = save.run(
      JSON.stringify(share),
      share.total,
      group.code,
      group.code,
      share.name,
      share.total,
      group.code,
    );
    if (!changes)
      throw new RequestError(409, 'A share changed. Ask the guest to edit and approve it again.');
  }
}

type PaymentRow = { orderId: number; receipt: string };
type Viewer = { id: number; role: Role };

export function attachReceipts(db: Database, session: Viewer, orders: Order[]) {
  if (session.role === 'courier' || !orders.length) return;
  const kitchen = session.role === 'kitchen';
  const rows = db
    .query<PaymentRow, number[]>(
      `
    SELECT orderId, receipt FROM payments JOIN carts USING(code)
    WHERE receipt IS NOT NULL ${kitchen ? '' : 'AND customer = ?'}
  `,
    )
    .all(...(kitchen ? [] : [session.id]));
  const byId = new Map(orders.map((order) => [order.id, order]));
  for (const row of rows) {
    const order = byId.get(row.orderId);
    if (!order) continue;
    const share: Share = JSON.parse(row.receipt);
    if (order.status === 'cancelled') share.refunded = share.total;
    (order.shares ??= []).push(share);
  }
}

// one missing-item claim per payer and menu line. a retry can only move forward.
export function changeCredit(db: Database, session: Viewer, command: BillingCommand) {
  const report = command.type === 'reportMissing';
  if (session.role !== (report ? 'customer' : 'kitchen'))
    throw new RequestError(403, 'This action is unavailable for your role.');
  const row = db
    .query<
      { code: string; customer: number; status: string; receipt: string },
      [number, number | string]
    >(
      `
    SELECT p.code, p.customer, o.status, p.receipt
    FROM payments p JOIN participants m USING(code,customer)
    JOIN carts c USING(code) JOIN orders o ON o.id = c.orderId
    WHERE o.id = ? AND ${report ? 'p.customer' : 'm.name'} = ? AND p.receipt IS NOT NULL
  `,
    )
    .get(command.orderId, report ? session.id : command.name);
  if (!row) throw new RequestError(404, 'Payment not found.');
  if (row.status !== 'delivered')
    throw new RequestError(409, 'Wait for delivery before reporting a missing item.');
  const receipt: Share = JSON.parse(row.receipt);
  const line = receipt.lines.find((l) => l.itemId === command.itemId);
  if (!line) throw new RequestError(404, 'Item not on this receipt.');
  if (line.state === 'refunded' || (report && line.state === 'reported')) return false;
  if (report) line.state = 'reported';
  else {
    if (line.state !== 'reported') throw new RequestError(409, 'No missing item was reported.');
    line.state = 'refunded';
    receipt.refunded += line.amount;
  }
  db.query('UPDATE payments SET receipt = ? WHERE code = ? AND customer = ?').run(
    JSON.stringify(receipt),
    row.code,
    row.customer,
  );
  return true;
}
