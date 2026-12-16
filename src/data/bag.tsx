import { randomUUID } from 'expo-crypto';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { deliveryAddresses, type ItemId, type Line } from '../domain/model';

type Bag = { lines: Line[]; address: string; requestId: string };
const Context = createContext<
  | null
  | (Bag & {
      change: (id: ItemId, delta: number) => void;
      deliverTo: (address: string) => void;
      clear: () => void;
    })
>(null);

export function BagProvider({ children }: { children: ReactNode }) {
  const [bag, set] = useState<Bag>(() => ({
    address: deliveryAddresses[0],
    lines: [],
    requestId: randomUUID(),
  }));
  function change(itemId: ItemId, delta: number) {
    const requestId = randomUUID();
    set((prev) => {
      const current = prev.lines.find((line) => line.itemId === itemId);
      const quantity = Math.min(99, (current?.quantity ?? 0) + delta);
      const lines = current
        ? prev.lines.map((line) => (line.itemId === itemId ? { itemId, quantity } : line))
        : [...prev.lines, { itemId, quantity }];
      return { ...prev, requestId, lines: lines.filter((line) => line.quantity > 0) };
    });
  }
  function deliverTo(address: string) {
    set({ ...bag, address, requestId: randomUUID() });
  }
  function clear() {
    set({ ...bag, lines: [], requestId: randomUUID() });
  }
  return (
    <Context.Provider value={{ ...bag, change, deliverTo, clear }}>{children}</Context.Provider>
  );
}
export function useBag() {
  const value = useContext(Context);
  if (!value) throw new Error('No bag provider');
  return value;
}
