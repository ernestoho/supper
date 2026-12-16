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
export type Order = {
  id: number;
  address: string;
  lines: Line[];
  totals: Totals;
  status: Status;
  createdAt: number;
  updatedAt: number;
};
export type State = { orders: Order[]; soldOut: ItemId[]; revision: number };
export type Command =
  | { type: 'place'; lines: Line[]; address: string; requestId: string }
  | { type: 'stock'; itemId: ItemId; available: boolean }
  | { type: 'accept' | 'cancel' | 'ready' | 'claim' | 'pickup' | 'deliver'; orderId: number };

export function dish(id: ItemId): Dish {
  const item = menu.find((entry) => entry.id === id);
  if (!item) throw new Error('Unknown item');
  return item;
}
export function price(lines: Line[]): Totals {
  const subtotal = lines.reduce((sum, line) => sum + dish(line.itemId).price * line.quantity, 0);
  const delivery = subtotal === 0 ? 0 : 299;
  const tax = Math.round(((subtotal + delivery) * 13) / 100);
  return { subtotal, delivery, tax, total: subtotal + delivery + tax };
}
export const money = (cents: number) => '$' + (cents / 100).toFixed(2);
