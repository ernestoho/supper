import type { Database } from 'bun:sqlite';
import { dish, price, type Line, type Order } from '../src/domain/model';
import { RequestError } from './input';

export function checkStock(db: Database, lines: Line[]) {
  for (const line of lines) {
    if (db.query('SELECT 1 FROM soldOut WHERE itemId = ?').get(line.itemId)) {
      throw new RequestError(409, `${dish(line.itemId).name} is sold out. Update your bag.`);
    }
  }
}

// each checkout runs inside the same write transaction as the cart and stock checks.
export function createOrder(
  db: Database,
  customer: number,
  requestId: string,
  address: string,
  lines: Line[],
  group?: Pick<NonNullable<Order['group']>, 'code' | 'names'>,
) {
  checkStock(db, lines);
  const details = JSON.stringify({ address, lines, totals: price(lines), group });
  const now = Date.now();
  return db
    .query(
      `
    INSERT INTO orders (customer, requestId, details, status, createdAt, updatedAt)
    VALUES (?, ?, ?, 'placed', ?, ?)
  `,
    )
    .run(customer, requestId, details, now, now).lastInsertRowid;
}
