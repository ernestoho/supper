import { Database } from 'bun:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import {
  type GroupCommand,
  type DeliveryCommand,
  type Command,
  type ItemId,
  type Order,
  type Role,
  type State,
  type Status,
} from '../src/domain/model';
import { parseCommand, parseRole, RequestError } from './input';

import { changeGroup, currentGroup, groupSchema } from './groups';
import { createOrder } from './checkout';
import { changeDelivery, deliverySchema, initialDelivery } from './delivery';
import { attachReceipts, billingSchema, changeCredit } from './billing';

type Session = { id: number; role: Role };
type OrderRow = {
  id: number;
  customer: number;
  courier: number | null;
  status: Status;
  details: string;
  createdAt: number;
  updatedAt: number;
};

const visibility: Record<Role, string> = {
  kitchen: 'TRUE',
  customer: `customer = ?1 OR id IN (SELECT orderId FROM carts JOIN participants USING (code) WHERE participants.customer = ?1 AND orderId IS NOT NULL)`,
  courier: `courier = ?1 OR (status = 'ready' AND NOT EXISTS (
    SELECT 1 FROM releasedJobs WHERE orderId = orders.id AND courier = ?1
  ))`,
};

function publicOrder(row: OrderRow, viewer: number): Order {
  const { id, status, createdAt, updatedAt } = row;
  const details = JSON.parse(row.details);
  if (details.group) details.group.host = row.customer === viewer;
  if (
    status === 'ready' ||
    status === 'claimed' ||
    status === 'pickedUp' ||
    status === 'delivered'
  ) {
    details.delivery ??= initialDelivery();
  }
  return { ...details, id, status, createdAt, updatedAt };
}

function hashed(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function requireRole(allowed: boolean) {
  if (!allowed) throw new RequestError(403, 'This action is unavailable for your role.');
}

type Transition = Exclude<
  Command,
  GroupCommand | DeliveryCommand | { type: 'stock' | 'place' | 'refund' | 'reportMissing' }
>['type'];

function nextStatus(role: Role, action: Transition, status: Status): Status {
  switch (action) {
    case 'accept':
      requireRole(role === 'kitchen');
      if (status === 'placed') return 'preparing';
      break;
    case 'cancel':
      requireRole(role === 'customer' || role === 'kitchen');
      if (status === 'placed' || (role === 'kitchen' && status === 'preparing')) return 'cancelled';
      break;
    case 'ready':
      requireRole(role === 'kitchen');
      if (status === 'preparing') return 'ready';
      break;
    case 'claim':
      requireRole(role === 'courier');
      if (status === 'ready') return 'claimed';
      break;
    case 'pickup':
      requireRole(role === 'courier');
      if (status === 'claimed') return 'pickedUp';
      break;
    case 'deliver':
      requireRole(role === 'courier');
      if (status === 'pickedUp') return 'delivered';
      break;
  }
  throw new RequestError(409, 'This order changed. Check its latest status.');
}

export class OrderStore {
  private readonly db: Database;

  constructor(filename: string) {
    this.db = new Database(filename, { create: true, strict: true });
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY,
        digest TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL CHECK (role IN ('customer', 'kitchen', 'courier'))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS soldOut (itemId TEXT PRIMARY KEY) STRICT;
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY,
        customer INTEGER NOT NULL REFERENCES sessions(id),
        requestId TEXT NOT NULL,
        courier INTEGER REFERENCES sessions(id),
        status TEXT NOT NULL CHECK (status IN ('placed', 'preparing', 'ready', 'claimed', 'pickedUp', 'delivered', 'cancelled')),
        details TEXT NOT NULL CHECK (json_valid(details)),
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        UNIQUE(customer, requestId)
      ) STRICT;
      CREATE UNIQUE INDEX IF NOT EXISTS active_delivery
        ON orders(courier) WHERE status IN ('claimed', 'pickedUp');
      CREATE TABLE IF NOT EXISTS clock (id INTEGER PRIMARY KEY CHECK (id = 1), revision INTEGER NOT NULL) STRICT;
      INSERT OR IGNORE INTO clock VALUES (1, 0);
      ${groupSchema}
      ${deliverySchema}
      ${billingSchema}
    `);
  }

  close() {
    this.db.close();
  }

  createSession(value: unknown) {
    const role = parseRole(value);
    const token = randomBytes(32).toString('hex');
    this.db.query('INSERT INTO sessions (digest, role) VALUES (?, ?)').run(hashed(token), role);
    return { token, role };
  }

  session(token?: string): Session {
    const session =
      token &&
      this.db
        .query<Session, [string]>('SELECT id, role FROM sessions WHERE digest = ?')
        .get(hashed(token));
    if (!session) throw new RequestError(401, 'Start a new session.');
    return session;
  }

  private snapshot(session: Session): State {
    const args = session.role === 'kitchen' ? [] : [session.id];
    const rows = this.db
      .query<OrderRow, number[]>(
        `SELECT * FROM orders WHERE ${visibility[session.role]} ORDER BY id DESC`,
      )
      .all(...args);
    const soldOut = this.db
      .query<{ itemId: ItemId }, []>('SELECT itemId FROM soldOut ORDER BY itemId')
      .all()
      .map((row) => row.itemId);
    const { revision } = this.db
      .query<{ revision: number }, []>('SELECT revision FROM clock')
      .get()!;
    const group = session.role === 'customer' ? currentGroup(this.db, session.id) : undefined;
    const orders = rows.map((row) => publicOrder(row, session.id));
    attachReceipts(this.db, session, orders);
    return { group, orders, soldOut, revision };
  }

  state(session: Session) {
    return this.db.transaction(() => this.snapshot(session))();
  }

  command(session: Session, input: Record<string, unknown>) {
    const command = parseCommand(input);
    // acquire the write lock before checking stock, ownership or order status.
    return this.db
      .transaction(() => {
        if (this.apply(session, command))
          this.db.query('UPDATE clock SET revision = revision + 1').run();
        return this.snapshot(session);
      })
      .immediate();
  }

  private apply(session: Session, command: Command) {
    if (command.type === 'reportMissing' || command.type === 'refund') {
      return changeCredit(this.db, session, command);
    }
    if (command.type === 'stock') {
      requireRole(session.role === 'kitchen');
      const sql = command.available
        ? 'DELETE FROM soldOut WHERE itemId = ?'
        : 'INSERT OR IGNORE INTO soldOut VALUES (?)';
      return this.db.query(sql).run(command.itemId).changes > 0;
    }
    if (command.type === 'place') {
      requireRole(session.role === 'customer');
      const { address, lines, requestId } = command;
      const existing = this.db
        .query<OrderRow, [number, string]>(
          'SELECT * FROM orders WHERE customer = ? AND requestId = ?',
        )
        .get(session.id, requestId);
      if (existing) {
        const previous = publicOrder(existing, session.id);
        if (
          previous.address !== address ||
          JSON.stringify(previous.lines) !== JSON.stringify(lines)
        ) {
          throw new RequestError(409, 'Another order used this request ID.');
        }
        return false;
      }
      if (currentGroup(this.db, session.id))
        throw new RequestError(409, 'Leave your group to place an individual order.');
      createOrder(this.db, session.id, requestId, address, lines);
      return true;
    }

    if (!('orderId' in command)) {
      requireRole(session.role === 'customer');
      return changeGroup(this.db, session.id, command);
    }

    const row = this.db
      .query<OrderRow, [number]>('SELECT * FROM orders WHERE id = ?')
      .get(command.orderId);
    if (
      row &&
      session.role === 'customer' &&
      session.id !== row.customer &&
      this.db
        .query(
          'SELECT 1 FROM carts JOIN participants USING(code) WHERE orderId = ? AND customer = ?',
        )
        .get(row.id, session.id)
    )
      throw new RequestError(403, 'Only the host can change this order.');
    if (!row || (session.role === 'customer' && session.id !== row.customer)) {
      throw new RequestError(404, 'Order not found.');
    }
    if (session.role === 'courier' && command.type !== 'claim' && session.id !== row.courier) {
      throw new RequestError(403, 'This delivery is not assigned to you.');
    }
    switch (command.type) {
      case 'release':
      case 'reportIssue':
      case 'reply':
      case 'retry':
        return changeDelivery(this.db, session, publicOrder(row, session.id), command);
    }
    const status = nextStatus(session.role, command.type, row.status);
    if (command.type === 'deliver') {
      const delivery = publicOrder(row, session.id).delivery;
      if (delivery?.issue || delivery?.attempt !== command.attempt) {
        throw new RequestError(409, 'Check the current delivery attempt before confirming.');
      }
    }
    if (command.type === 'claim') {
      if (
        this.db
          .query('SELECT 1 FROM releasedJobs WHERE orderId = ? AND courier = ?')
          .get(row.id, session.id)
      ) {
        throw new RequestError(409, 'You already released this delivery.');
      }
      const active = this.db
        .query("SELECT 1 FROM orders WHERE courier = ? AND status IN ('claimed', 'pickedUp')")
        .get(session.id);
      if (active) throw new RequestError(409, 'Finish your current delivery first.');
    }
    const courier = command.type === 'claim' ? session.id : row.courier;
    this.db
      .query('UPDATE orders SET status = ?, courier = ?, updatedAt = ? WHERE id = ?')
      .run(status, courier, Date.now(), row.id);
    return true;
  }
}
