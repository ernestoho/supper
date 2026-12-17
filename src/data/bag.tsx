import { randomUUID } from 'expo-crypto';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { deliveryAddresses, type ItemId, type Line } from '../domain/model';

import { useSession } from './session';
function adjust(previous: Line[], itemId: ItemId, delta: number) {
  const current = previous.find((line) => line.itemId === itemId);
  const quantity = Math.min(99, (current?.quantity ?? 0) + delta);
  return (
    current
      ? previous.map((line) => (line.itemId === itemId ? { itemId, quantity } : line))
      : [...previous, { itemId, quantity }]
  ).filter((line) => line.quantity > 0);
}

type Bag = { lines: Line[]; address: string; requestId: string };
const Context = createContext<
  | null
  | (Bag & {
      change: (id: ItemId, delta: number) => Promise<boolean>;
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
  async function change(itemId: ItemId, delta: number) {
    const requestId = randomUUID();
    set((prev) => ({ ...prev, requestId, lines: adjust(prev.lines, itemId, delta) }));
    return true;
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
  const {
    state: { group },
    send,
  } = useSession();
  if (!value) throw new Error('No bag provider');
  if (!group) return { ...value, locked: false };
  const me = group.members.find((m) => m.me)!;
  return {
    ...value,
    address: group.address,
    lines: me.lines,
    locked: me.ready,
    change: async (id: ItemId, delta: number) => {
      if (me.ready) return false;
      return send({
        type: 'setItems',
        code: group.code,
        version: me.version,
        lines: adjust(me.lines, id, delta),
      });
    },
  };
}
