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

function parseAddress(address: unknown) {
  if (typeof address !== 'string' || !deliveryAddresses.some((choice) => choice === address)) {
    throw new RequestError(400, 'Choose a delivery address.');
  }
  return address;
}

function parseName(value: unknown) {
  const name = typeof value === 'string' ? value.trim().normalize() : '';
  if (!name || [...name].length > 24 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) {
    throw new RequestError(400, 'Enter a name between 1 and 24 characters.');
  }
  return name;
}

function parseCode(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Z0-9]{6}$/.test(value)) {
    throw new RequestError(400, 'Enter a six-character group code.');
  }
  return value;
}

function parseVersion(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new RequestError(400, 'Include the version of your bag.');
  }
  return value;
}

function parseOrderId(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new RequestError(400, 'Choose a valid order.');
  }
  return value;
}

function parseAttempt(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new RequestError(400, 'Include the current delivery attempt.');
  }
  return value;
}

function parseLines(lines: unknown, allowEmpty: boolean) {
  if (!Array.isArray(lines) || (!allowEmpty && !lines.length) || lines.length > menu.length) {
    throw new RequestError(400, 'Check the items in your bag.');
  }
  const seen = new Set<ItemId>();
  return lines.map((entry) => {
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
}

export function parseCommand(input: Record<string, unknown>): Command {
  const { type, address, lines, requestId, orderId, available, code, name, ready, version } = input;
  switch (type) {
    case 'startGroup':
      if (input.split !== undefined && typeof input.split !== 'boolean')
        throw new RequestError(400, 'Choose who pays for this order.');
      return { type, address: parseAddress(address), name: parseName(name), split: input.split };
    case 'joinGroup':
      return { type, code: parseCode(code), name: parseName(name) };
    case 'leaveGroup':
      return { type, code: parseCode(code) };
    case 'setItems':
      return {
        type,
        code: parseCode(code),
        lines: parseLines(lines, true),
        version: parseVersion(version),
      };
    case 'setReady': {
      if (typeof ready !== 'boolean') throw new RequestError(400, 'Specify your ready status.');
      const { amount } = input;
      if (
        amount !== undefined &&
        (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0)
      )
        throw new RequestError(400, 'Invalid approval amount.');
      return { type, code: parseCode(code), ready, version: parseVersion(version), amount };
    }
    case 'reportMissing':
      return { type, orderId: parseOrderId(orderId), itemId: parseDish(input.itemId) };
    case 'refund':
      return {
        type,
        orderId: parseOrderId(orderId),
        itemId: parseDish(input.itemId),
        name: parseName(name),
      };
    case 'placeGroup':
      return { type, code: parseCode(code), version: parseVersion(version) };
    case 'place': {
      if (typeof requestId !== 'string' || !/^[A-Za-z0-9:._-]{1,128}$/.test(requestId)) {
        throw new RequestError(400, 'A valid request ID is required.');
      }
      return { type, address: parseAddress(address), lines: parseLines(lines, false), requestId };
    }
    case 'stock': {
      if (typeof available !== 'boolean') throw new RequestError(400, 'Specify item availability.');
      return { type, itemId: parseDish(input.itemId), available };
    }
    case 'reportIssue': {
      const { issue } = input;
      if (issue !== 'noAnswer' && issue !== 'noAccess') {
        throw new RequestError(400, 'Choose a delivery issue.');
      }
      return { type, orderId: parseOrderId(orderId), issue, attempt: parseAttempt(input.attempt) };
    }
    case 'reply': {
      const { reply } = input;
      if (reply !== 'meetOutside' && reply !== 'tryAgain') {
        throw new RequestError(400, 'Choose a reply for your courier.');
      }
      return { type, orderId: parseOrderId(orderId), reply, attempt: parseAttempt(input.attempt) };
    }
    case 'retry':
      return { type, orderId: parseOrderId(orderId), attempt: parseAttempt(input.attempt) };
    case 'deliver':
      return {
        type,
        orderId: parseOrderId(orderId),
        attempt: input.attempt === undefined ? 1 : parseAttempt(input.attempt),
      };
    case 'release':
    case 'accept':
    case 'cancel':
    case 'ready':
    case 'claim':
    case 'pickup':
      return { type, orderId: parseOrderId(orderId) };
    default:
      throw new RequestError(400, 'Unknown action.');
  }
}
