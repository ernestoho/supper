export type Role = 'customer' | 'kitchen' | 'courier';
export const restaurant = { name: "Frankie's", address: '84 Ossington Ave' };
export const deliveryAddresses = ['55 Stewart St', '18 Yorkville Ave', '22 King St W'] as const;

export const menu = [
  {
    id: 'pepperoni',
    name: 'Hot honey pepperoni',
    category: 'Pizza',
    price: 2195,
    description: 'Crisp pepperoni cups, mozzarella, tomato and a drizzle of hot honey.',
  },
  {
    id: 'margherita',
    name: 'Margherita',
    category: 'Pizza',
    price: 1795,
    description: 'San Marzano tomato, fior di latte, fresh basil and olive oil.',
  },
  {
    id: 'mushroom',
    name: 'Wild mushroom',
    category: 'Pizza',
    price: 2095,
    description: 'Roasted mushrooms, garlic cream, thyme and parmesan.',
  },
  {
    id: 'caesar',
    name: 'House Caesar',
    category: 'Sides',
    price: 1095,
    description: 'Romaine, sourdough croutons, parmesan and lemon dressing.',
  },
  {
    id: 'tiramisu',
    name: 'Tiramisu',
    category: 'Dessert',
    price: 895,
    description: 'Espresso-soaked ladyfingers, mascarpone and a dusting of cocoa.',
  },
  {
    id: 'lemonade',
    name: 'Fresh lemonade',
    category: 'Drinks',
    price: 495,
    description: 'Freshly squeezed lemon, cane sugar and sparkling water.',
  },
] as const;

export type Dish = (typeof menu)[number];
export type ItemId = Dish['id'];
export type Line = { itemId: ItemId; quantity: number };
export type Status =
  'placed' | 'preparing' | 'ready' | 'claimed' | 'pickedUp' | 'delivered' | 'cancelled';
export type Totals = { subtotal: number; tax: number; delivery: number; total: number };
export type Delivery = {
  releases: number;
  attempt: number;
  issue?: 'noAnswer' | 'noAccess';
  reply?: 'meetOutside' | 'tryAgain';
};
export type DeliveryCommand =
  | { type: 'release'; orderId: number }
  | { type: 'reportIssue'; orderId: number; issue: NonNullable<Delivery['issue']>; attempt: number }
  | { type: 'reply'; orderId: number; reply: NonNullable<Delivery['reply']>; attempt: number }
  | { type: 'retry'; orderId: number; attempt: number };
export type ShareLine = Line & { amount: number; state?: 'reported' | 'refunded' };
export type Share = {
  name: string;
  total: number;
  delivery: number;
  lines: ShareLine[];
  refunded: number;
};
export type BillingCommand =
  | { type: 'reportMissing'; orderId: number; itemId: ItemId }
  | { type: 'refund'; orderId: number; itemId: ItemId; name: string };
export type Order = {
  id: number;
  shares?: Share[];
  delivery?: Delivery;
  address: string;
  lines: Line[];
  totals: Totals;
  status: Status;
  group?: { code: string; host: boolean; names: string[] };
  createdAt: number;
  updatedAt: number;
};
export type State = { group?: Group; orders: Order[]; soldOut: ItemId[]; revision: number };
export type Command =
  | GroupCommand
  | DeliveryCommand
  | BillingCommand
  | { type: 'place'; lines: Line[]; address: string; requestId: string }
  | { type: 'stock'; itemId: ItemId; available: boolean }
  | { type: 'deliver'; orderId: number; attempt?: number }
  | { type: 'accept' | 'cancel' | 'ready' | 'claim' | 'pickup'; orderId: number };

export function dish(id: ItemId): Dish {
  const item = menu.find((entry) => entry.id === id);
  if (!item) throw new Error('Unknown item');
  return item;
}
export const taxFor = (cents: number) => Math.round((cents * 13) / 100);
export function price(lines: Line[]): Totals {
  const subtotal = lines.reduce((sum, line) => sum + dish(line.itemId).price * line.quantity, 0);
  const delivery = subtotal === 0 ? 0 : 299;
  const tax = taxFor(subtotal + delivery);
  return { subtotal, delivery, tax, total: subtotal + delivery + tax };
}
export const money = (cents: number) => '$' + (cents / 100).toFixed(2);

export type Member = {
  name: string;
  lines: Line[];
  ready: boolean;
  host: boolean;
  me: boolean;
  version: number;
};
export type Group = {
  code: string;
  address: string;
  members: Member[];
  version: number;
  split?: boolean;
};
export type GroupCommand =
  | { type: 'startGroup'; name: string; address: string; split?: boolean }
  | { type: 'joinGroup'; code: string; name: string }
  | { type: 'setItems'; code: string; lines: Line[]; version: number }
  | { type: 'setReady'; code: string; ready: boolean; version: number; amount?: number }
  | { type: 'leaveGroup'; code: string }
  | { type: 'placeGroup'; code: string; version: number };

export function combinedLines(members: Member[]): Line[] {
  return menu.flatMap(({ id }) => {
    const quantity = members.reduce(
      (sum, m) => sum + (m.lines.find((l) => l.itemId === id)?.quantity ?? 0),
      0,
    );
    return quantity > 0 ? [{ itemId: id, quantity }] : [];
  });
}
