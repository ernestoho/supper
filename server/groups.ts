import type { Database } from 'bun:sqlite';
import { randomInt } from 'node:crypto';
import { combinedLines, type Group, type GroupCommand } from '../src/domain/model';
import { checkStock, createOrder } from './checkout';
import { RequestError } from './input';
import { approve, settle } from './billing';

type CartRow = {
  code: string;
  host: number;
  address: string;
  version: number;
  closed: number;
  orderId: number | null;
};
type PersonRow = {
  customer: number;
  name: string;
  lines: string;
  ready: number;
  version: number;
};

export const groupSchema = `
  CREATE TABLE IF NOT EXISTS carts (
    code TEXT PRIMARY KEY,
    host INTEGER NOT NULL REFERENCES sessions(id),
    address TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    closed INTEGER NOT NULL DEFAULT 0,
    orderId INTEGER UNIQUE REFERENCES orders(id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS participants (
    code TEXT NOT NULL REFERENCES carts(code),
    customer INTEGER NOT NULL REFERENCES sessions(id),
    name TEXT NOT NULL,
    lines TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(lines)),
    ready INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL,
    PRIMARY KEY(code, customer)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS participant_lookup ON participants(customer, code);
`;

function readGroup(db: Database, cart: CartRow, customer: number): Group {
  const { code, address, version, host } = cart;
  const people = db
    .query<PersonRow, [string]>('SELECT * FROM participants WHERE code = ? ORDER BY rowid')
    .all(code);
  return {
    code,
    address,
    split: !!db.query('SELECT 1 FROM payments WHERE code = ? AND customer = ?').get(code, host),
    version,
    members: people.map((row) => ({
      name: row.name,
      lines: JSON.parse(row.lines),
      version: row.version,
      ready: Boolean(row.ready),
      me: row.customer === customer,
      host: row.customer === host,
    })),
  };
}

export function currentGroup(db: Database, customer: number) {
  const cart = db
    .query<CartRow, [number]>(
      `
    SELECT carts.* FROM carts JOIN participants USING(code)
    WHERE participants.customer = ? AND carts.closed = 0
  `,
    )
    .get(customer);
  return cart ? readGroup(db, cart, customer) : undefined;
}

function newCode(db: Database) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code: string;
  do {
    code = Array.from({ length: 6 }, () => letters[randomInt(letters.length)]).join('');
  } while (db.query('SELECT 1 FROM carts WHERE code = ?').get(code));
  return code;
}

function checkVersion(expected: number, actual: number) {
  if (expected !== actual) throw new RequestError(409, 'The bag changed. Review it and try again.');
}

export function changeGroup(db: Database, customer: number, command: GroupCommand) {
  if (command.type === 'startGroup' || command.type === 'joinGroup') {
    if (currentGroup(db, customer)) throw new RequestError(409, 'Leave your current group first.');
  }
  const add = db.query(
    'INSERT INTO participants (code, customer, name, version) VALUES (?, ?, ?, ?)',
  );
  if (command.type === 'startGroup') {
    const code = newCode(db);
    db.query('INSERT INTO carts (code, host, address) VALUES (?, ?, ?)').run(
      code,
      customer,
      command.address,
    );
    add.run(code, customer, command.name, 1);
    if (command.split)
      db.query('INSERT INTO payments (code,customer) VALUES (?,?)').run(code, customer);
    return true;
  }

  const { code } = command;
  const cart = db.query<CartRow, [string]>('SELECT * FROM carts WHERE code = ?').get(code);
  if (!cart || cart.closed) {
    // a retry after a lost checkout response must return the original order, even after restart.
    if (command.type === 'placeGroup' && cart?.orderId && cart.host === customer) {
      checkVersion(command.version, cart.version);
      return false;
    }
    throw new RequestError(404, 'This group is closed or the code is incorrect.');
  }
  const group = readGroup(db, cart, customer);
  const mine = group.members.find((member) => member.me);
  if (command.type === 'joinGroup') {
    if (group.members.length >= 6) throw new RequestError(409, 'This group is full.');
    if (group.members.some((member) => member.name.toUpperCase() === command.name.toUpperCase())) {
      throw new RequestError(409, 'Someone already uses this name. Choose another.');
    }
    // rejoining gets a fresh version above any requests from the previous membership.
    add.run(code, customer, command.name, cart.version + 1);
  } else {
    if (!mine) throw new RequestError(403, 'Join this group first.');
    switch (command.type) {
      case 'leaveGroup':
        if (mine.host) {
          db.query('UPDATE carts SET closed = 1 WHERE code = ?').run(code);
          db.query('DELETE FROM participants WHERE code = ?').run(code);
          return true;
        }
        db.query('DELETE FROM participants WHERE code = ? AND customer = ?').run(code, customer);
        break;
      case 'setItems': {
        checkVersion(command.version, mine.version);
        // allow reducing a sold-out quantity, including when multiple items sell out together.
        checkStock(
          db,
          command.lines.filter(
            ({ itemId, quantity }) =>
              quantity > (mine.lines.find((line) => line.itemId === itemId)?.quantity ?? 0),
          ),
        );
        db.query(
          `
          UPDATE participants SET lines = ?, ready = 0, version = version + 1
          WHERE code = ? AND customer = ?
        `,
        ).run(JSON.stringify(command.lines), code, customer);
        break;
      }
      case 'setReady':
        if (mine.host) throw new RequestError(403, 'Only guests need to mark themselves ready.');
        checkVersion(command.version, mine.version);
        if (command.ready) {
          if (!mine.lines.length) throw new RequestError(409, 'Add an item before getting ready.');
          checkStock(db, mine.lines);
          if (group.split) approve(db, group, customer, command.amount);
        }
        if (command.ready === mine.ready) return false;
        db.query(
          `
          UPDATE participants SET ready = ?, version = version + 1 WHERE code = ? AND customer = ?
        `,
        ).run(Number(command.ready), code, customer);
        break;
      case 'placeGroup': {
        if (!mine.host) throw new RequestError(403, 'Only the host can place this order.');
        checkVersion(command.version, group.version);
        if (group.members.length < 2)
          throw new RequestError(409, 'Invite someone to your group first.');
        if (group.members.some((member) => !member.host && !member.ready)) {
          throw new RequestError(409, 'Wait for everyone to be ready.');
        }
        // solo request ids cannot contain '/', so these namespaces cannot collide.
        const orderId = createOrder(
          db,
          customer,
          'group/' + code,
          group.address,
          combinedLines(group.members),
          {
            code,
            names: group.members.map((member) => member.name),
          },
        );
        if (group.split) settle(db, group);
        // seal the roster at checkout. each guest retains access to their receipt.
        db.query('UPDATE carts SET closed = 1, orderId = ? WHERE code = ?').run(orderId, code);
        return true;
      }
    }
  }
  db.query('UPDATE carts SET version = version + 1 WHERE code = ?').run(code);
  return true;
}
