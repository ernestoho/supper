import { deliveryAddresses, menu, type Command, type ItemId, type Role } from '../src/domain/model';

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new RequestError(400, 'Expected a JSON object.');
  }
  return value as Record<string, unknown>;
}

export function parseRole(value: unknown): Role {
  if (value === 'customer' || value === 'kitchen' || value === 'courier') return value;
  throw new RequestError(400, 'Choose a valid role.');
}

function parseDish(id: unknown): ItemId {
  const dish = menu.find((item) => item.id === id);
  if (!dish) throw new RequestError(400, 'Unknown menu item.');
  return dish.id;
}

export function parseCommand(input: Record<string, unknown>): Command {
  const { type, address, lines, requestId, orderId, available } = input;
  switch (type) {
    case 'place': {
      if (!deliveryAddresses.some((choice) => choice === address) || typeof address !== 'string') {
        throw new RequestError(400, 'Choose a delivery address.');
      }
      if (typeof requestId !== 'string' || !/^[A-Za-z0-9:._-]{1,128}$/.test(requestId)) {
        throw new RequestError(400, 'A valid request ID is required.');
      }
      if (!Array.isArray(lines) || lines.length < 1 || lines.length > menu.length) {
        throw new RequestError(400, 'Check the items in your bag.');
      }
      const seen = new Set<ItemId>();
      const items = lines.map((entry) => {
        const { itemId, quantity } = record(entry);
        const id = parseDish(itemId);
        if (seen.has(id)) throw new RequestError(400, 'Use one line per menu item.');
        seen.add(id);
        if (
          typeof quantity !== 'number' ||
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 99
        ) {
          throw new RequestError(400, 'Each item needs a quantity between 1 and 99.');
        }
        return { itemId: id, quantity };
      });
      return { type, address, lines: items, requestId };
    }
    case 'stock': {
      if (typeof available !== 'boolean') throw new RequestError(400, 'Specify item availability.');
      return { type, itemId: parseDish(input.itemId), available };
    }
    case 'accept':
    case 'cancel':
    case 'ready':
    case 'claim':
    case 'pickup':
    case 'deliver':
      if (typeof orderId !== 'number' || !Number.isSafeInteger(orderId) || orderId < 1) {
        throw new RequestError(400, 'Choose a valid order.');
      }
      return { type, orderId };
    default:
      throw new RequestError(400, 'Unknown action.');
  }
}
