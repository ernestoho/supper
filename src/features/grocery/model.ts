export const products = [
  {
    id: 'arroz',
    name: 'Arroz selecto',
    size: '5 lb',
    category: 'Despensa',
    price: 245,
    icon: '🍚',
    color: '#f7efdb',
  },
  {
    id: 'habichuelas',
    name: 'Habichuelas rojas',
    size: '1 lb',
    category: 'Despensa',
    price: 89,
    icon: '🫘',
    color: '#f5ded9',
  },
  {
    id: 'aceite',
    name: 'Aceite de soya',
    size: '32 oz',
    category: 'Despensa',
    price: 239,
    icon: '🫗',
    color: '#fff0bd',
  },
  {
    id: 'platano',
    name: 'Plátano verde',
    size: 'Unidad',
    category: 'Frutas y vegetales',
    price: 25,
    icon: '🍌',
    color: '#e8efd1',
  },
  {
    id: 'aguacate',
    name: 'Aguacate criollo',
    size: 'Unidad',
    category: 'Frutas y vegetales',
    price: 95,
    icon: '🥑',
    color: '#d9ecd6',
  },
  {
    id: 'tomate',
    name: 'Tomate fresco',
    size: '1 lb',
    category: 'Frutas y vegetales',
    price: 65,
    icon: '🍅',
    color: '#fbe4de',
  },
  {
    id: 'pollo',
    name: 'Pollo fresco entero',
    size: '3 lb aprox.',
    category: 'Carnes',
    price: 395,
    icon: '🍗',
    color: '#fae7d7',
  },
  {
    id: 'carne',
    name: 'Carne de res molida',
    size: '1 lb',
    category: 'Carnes',
    price: 275,
    icon: '🥩',
    color: '#f5dcd5',
  },
  {
    id: 'huevo',
    name: 'Huevos frescos',
    size: 'Cartón de 15',
    category: 'Lácteos y huevos',
    price: 195,
    icon: '🥚',
    color: '#fbefd9',
  },
  {
    id: 'leche',
    name: 'Leche entera',
    size: '1 L',
    category: 'Lácteos y huevos',
    price: 92,
    icon: '🥛',
    color: '#e4eef7',
  },
  {
    id: 'queso',
    name: 'Queso blanco',
    size: '½ lb',
    category: 'Lácteos y huevos',
    price: 175,
    icon: '🧀',
    color: '#fff1c6',
  },
  {
    id: 'pan',
    name: 'Pan de agua',
    size: '6 unidades',
    category: 'Panadería',
    price: 80,
    icon: '🥖',
    color: '#f9e9d6',
  },
  {
    id: 'cafe',
    name: 'Café dominicano',
    size: '8 oz',
    category: 'Despensa',
    price: 225,
    icon: '☕',
    color: '#efe1d6',
  },
  {
    id: 'jugo',
    name: 'Jugo de naranja',
    size: '1 L',
    category: 'Bebidas',
    price: 125,
    icon: '🧃',
    color: '#ffecd0',
  },
  {
    id: 'agua',
    name: 'Agua purificada',
    size: '1 galón',
    category: 'Bebidas',
    price: 75,
    icon: '💧',
    color: '#ddecf5',
  },
  {
    id: 'jabon',
    name: 'Detergente líquido',
    size: '1 L',
    category: 'Hogar',
    price: 195,
    icon: '🧴',
    color: '#e6e6fa',
  },
] as const;
export const categories = ['Todos', ...new Set(products.map((p) => p.category))];
export type Cart = Record<string, number>;
export type Status =
  'pending' | 'paid' | 'preparing' | 'ready' | 'transit' | 'delivered' | 'cancelled';
export type Order = {
  id: string;
  cart: Cart;
  address: string;
  status: Status;
  created: number;
  refunded?: number;
};
export const addresses = [
  'Casa familiar · Dirección de ejemplo A',
  'Apartamento familiar · Dirección de ejemplo B',
];
export const steps: Status[] = ['paid', 'preparing', 'ready', 'transit', 'delivered'];
export const statusText: Record<Status, string> = {
  pending: 'Pendiente de pago',
  paid: 'Pago confirmado',
  preparing: 'Preparando compra',
  ready: 'Lista para entrega',
  transit: 'En camino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};
export const delivery = 150;
export const subtotal = (cart: Cart) =>
  products.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0);
export const total = (cart: Cart) => subtotal(cart) + (subtotal(cart) > 0 ? delivery : 0);
export const money = (amount: number) =>
  'RD$ ' + amount.toLocaleString('en-US', { maximumFractionDigits: 0 });
export const unitCount = (cart: Cart) => Object.values(cart).reduce((sum, q) => sum + q, 0);
export function changeQuantity(cart: Cart, id: string, delta: number): Cart {
  if (!products.some((p) => p.id === id)) return cart;
  const next = { ...cart };
  const qty = Math.max(0, Math.min(99, (next[id] || 0) + delta));
  if (qty) next[id] = qty;
  else delete next[id];
  return next;
}
export function makeOrder(
  cart: Cart,
  address: string,
  now = Date.now(),
  random = Math.random(),
): Order {
  return {
    id:
      'DLC-' +
      now.toString(36).toUpperCase() +
      Math.floor(random * 1679616)
        .toString(36)
        .toUpperCase(),
    cart: { ...cart },
    address,
    status: 'pending',
    created: now,
  };
}
export function encodeOrder(order: Order) {
  return JSON.stringify({
    id: order.id,
    cart: order.cart,
    address: order.address,
    created: order.created,
  });
}
export function decodeOrder(raw: string | null): Order | null {
  if (!raw || raw.length > 5000) return null;
  try {
    const o = JSON.parse(raw);
    if (
      !o ||
      typeof o.id !== 'string' ||
      !/^DLC-[A-Z0-9]{6,30}$/.test(o.id) ||
      !Number.isFinite(o.created) ||
      !addresses.includes(o.address) ||
      !o.cart ||
      typeof o.cart !== 'object' ||
      Array.isArray(o.cart)
    )
      return null;
    const cart: Cart = {};
    for (const [id, qty] of Object.entries(o.cart)) {
      if (
        !products.some((p) => p.id === id) ||
        typeof qty !== 'number' ||
        !Number.isInteger(qty) ||
        qty < 1 ||
        qty > 99
      )
        return null;
      cart[id] = qty;
    }
    if (!unitCount(cart)) return null;
    return { id: o.id, cart, address: o.address, status: 'pending', created: o.created };
  } catch {
    return null;
  }
}
export function advance(order: Order): Order {
  const next = steps[steps.indexOf(order.status) + 1];
  return order.status !== 'pending' && order.status !== 'cancelled' && next
    ? { ...order, status: next }
    : order;
}
export function mergeOrder(orders: Order[], incoming: Order): Order[] {
  const existing = orders.find((o) => o.id === incoming.id);
  if (
    existing &&
    (existing.status === 'cancelled' ||
      steps.indexOf(existing.status) > steps.indexOf(incoming.status))
  )
    return orders;
  return [incoming, ...orders.filter((o) => o.id !== incoming.id)];
}
