import { describe, expect, test } from 'bun:test';
import {
  addresses,
  advance,
  changeQuantity,
  decodeOrder,
  encodeOrder,
  makeOrder,
  mergeOrder,
  total,
  type Order,
} from '../src/features/grocery/model';

describe('grocery checkout demo', () => {
  test('cart quantities and totals', () => {
    const cart = changeQuantity(changeQuantity({}, 'arroz', 2), 'leche', 1);
    expect(total(cart)).toBe(732);
    expect(total(changeQuantity(cart, 'arroz', -2))).toBe(242);
    expect(total({})).toBe(0);
  });
  test('shareable order round trips and cannot contain arbitrary products or prices', () => {
    const order = makeOrder({ arroz: 2, leche: 1 }, addresses[0], 1700000000000, 0.5);
    expect(decodeOrder(encodeOrder(order))).toEqual(order);
    expect(decodeOrder(JSON.stringify({ ...order, cart: { bogus: 1 } }))).toBeNull();
    expect(decodeOrder(JSON.stringify({ ...order, cart: { arroz: -1 } }))).toBeNull();
    expect(decodeOrder(JSON.stringify({ ...order, address: 'private address' }))).toBeNull();
  });
  test('paid order flows to delivery and replay cannot regress its status', () => {
    const order = makeOrder({ arroz: 1 }, addresses[0]);
    expect(advance(order)).toEqual(order);
    let paid: Order = { ...order, status: 'paid' };
    for (let i = 0; i < 4; i++) paid = advance(paid);
    expect(paid.status).toBe('delivered');
    expect(mergeOrder([paid], { ...order, status: 'paid' })).toEqual([paid]);
    expect(
      mergeOrder([{ ...order, status: 'cancelled' }], { ...order, status: 'paid' })[0].status,
    ).toBe('cancelled');
  });
});
