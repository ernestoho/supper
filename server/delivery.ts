import type { Database } from 'bun:sqlite';
import type { Delivery, DeliveryCommand, Order, Role } from '../src/domain/model';
import { RequestError } from './input';

export const deliverySchema = `
  CREATE TABLE IF NOT EXISTS releasedJobs (
    orderId INTEGER NOT NULL REFERENCES orders(id),
    courier INTEGER NOT NULL REFERENCES sessions(id),
    PRIMARY KEY (orderId, courier)
  ) STRICT;
`;

export function initialDelivery(): Delivery {
  return { releases: 0, attempt: 1 };
}

function changeHandoff(
  command: Exclude<DeliveryCommand, { type: 'release' }>,
  current: Delivery,
): Delivery {
  if (current.attempt !== command.attempt) {
    throw new RequestError(409, 'This delivery attempt has changed. Check the latest update.');
  }
  switch (command.type) {
    case 'reportIssue':
      if (current.issue) throw new RequestError(409, 'The courier already reported an issue.');
      return { ...current, issue: command.issue };
    case 'reply':
      if (!current.issue || current.reply)
        throw new RequestError(409, 'No reply needed right now.');
      return { ...current, reply: command.reply };
    case 'retry':
      if (!current.issue || !current.reply)
        throw new RequestError(409, 'Wait for the customer to reply.');
      return { releases: current.releases, attempt: current.attempt + 1 };
  }
}

// the store has already checked the customer owns the order or the courier holds the job.
export function changeDelivery(
  db: Database,
  session: { role: Role; id: number },
  order: Order,
  command: DeliveryCommand,
) {
  if (session.role !== (command.type === 'reply' ? 'customer' : 'courier')) {
    throw new RequestError(403, 'This action is unavailable for your role.');
  }
  const current = order.delivery ?? initialDelivery();
  if (command.type === 'release') {
    if (order.status !== 'claimed')
      throw new RequestError(409, 'Only release an order before pickup.');
    db.query('INSERT INTO releasedJobs (orderId, courier) VALUES (?, ?)').run(order.id, session.id);
    const next = { ...current, releases: current.releases + 1 };
    db.query(
      `
      UPDATE orders SET courier = NULL, status = 'ready',
        details = json_set(details, '$.delivery', json(?)), updatedAt = ? WHERE id = ?
    `,
    ).run(JSON.stringify(next), Date.now(), order.id);
  } else {
    if (order.status !== 'pickedUp')
      throw new RequestError(409, 'This order is not out for delivery.');
    const next = changeHandoff(command, current);
    db.query(
      `
      UPDATE orders SET details = json_set(details, '$.delivery', json(?)), updatedAt = ? WHERE id = ?
    `,
    ).run(JSON.stringify(next), Date.now(), order.id);
  }
  return true;
}
