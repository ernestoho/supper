import { useState } from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import {
  Plus,
  Minus,
  MapPin,
  ChevronDown,
  Check,
  House,
  Building2,
  BriefcaseBusiness,
} from 'lucide-react-native';
import { colors as c, fonts as f, shadows, feedback } from '../../ui/theme';
import { Sheet } from '../../ui/sheet';
import { useBag } from '../../data/bag';
import { useSession } from '../../data/session';
import { deliveryAddresses, money, type Totals, type Dish } from '../../domain/model';

const pins = [House, Building2, BriefcaseBusiness];
export function Destination({ full = false }: { full?: boolean }) {
  const { address, deliverTo } = useBag();
  const [open, setOpen] = useState(false);
  const {
    busy,
    state: { group },
  } = useSession();
  return (
    <>
      <Pressable
        disabled={busy || !!group}
        accessibilityRole="button"
        accessibilityLabel={'Deliver to ' + address}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [s.row, full ? s.fullAddress : s.address, pressed && s.pressed]}
      >
        <MapPin size={full ? 20 : 16} color={full ? c.red : c.ink} strokeWidth={2.2} />
        <View style={{ flexShrink: 1, gap: 2 }}>
          {full ? <Text style={s.hint}>Deliver to</Text> : null}
          <Text style={[s.strong, !full && { fontSize: 14 }]}>{address}</Text>
        </View>
        {!group ? <ChevronDown size={16} color={c.ink} /> : null}
      </Pressable>
      {open ? (
        <Sheet title="Deliver to" close={() => setOpen(false)}>
          {deliveryAddresses.map((value, i) => {
            const Pin = pins[i];
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: value === address }}
                style={({ pressed }) => [s.row, { minHeight: 52, gap: 14 }, pressed && s.pressed]}
                onPress={() => {
                  deliverTo(value);
                  feedback();
                  setOpen(false);
                }}
              >
                <View style={s.circle}>
                  <Pin color={c.ink} size={20} />
                </View>
                <Text style={[s.strong, { flex: 1, fontSize: 17 }]}>{value}</Text>
                {value === address ? <Check color={c.red} strokeWidth={2.5} size={22} /> : null}
              </Pressable>
            );
          })}
        </Sheet>
      ) : null}
    </>
  );
}

export function Counter({
  item,
  quantity,
  min = 0,
  max = 99,
  disabled,
  change,
  raised = false,
}: {
  item: Dish;
  quantity: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  change: (delta: number) => void;
  raised?: boolean;
}) {
  function control(delta: number) {
    const add = delta > 0;
    const Icon = add ? Plus : Minus;
    const blocked = disabled || (add ? quantity >= max : quantity <= min);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={(add ? 'Add ' : 'Remove ') + item.name}
        disabled={blocked}
        hitSlop={4}
        onPress={() => {
          feedback(add ? 'add' : 'select');
          change(delta);
        }}
        style={({ pressed }) => [s.step, pressed && s.pressed, blocked && { opacity: 0.3 }]}
      >
        <Icon size={quantity ? 18 : 22} strokeWidth={2.4} color={c.ink} />
      </Pressable>
    );
  }
  return (
    <View style={[s.row, s.counter, raised && s.raised]}>
      {quantity > 0 ? (
        <>
          {control(-1)}
          <Text
            style={[s.strong, { minWidth: 17, textAlign: 'center', fontVariant: ['tabular-nums'] }]}
          >
            {quantity}
          </Text>
        </>
      ) : null}
      {control(1)}
    </View>
  );
}

export function Stepper({ item, raised = false }: { item: Dish; raised?: boolean }) {
  const { change, lines, locked } = useBag();
  const { state, busy } = useSession();
  const quantity = lines.find((l) => l.itemId === item.id)?.quantity ?? 0;
  const out = state.soldOut.includes(item.id);
  if (out && !quantity) return null;
  if (locked)
    return quantity ? (
      <Text style={[s.sold, { color: c.green, backgroundColor: c.sage }]}>{quantity} in bag</Text>
    ) : null;
  return (
    <Counter
      item={item}
      quantity={quantity}
      max={out ? 0 : 99}
      disabled={busy}
      change={(delta) => change(item.id, delta)}
      raised={raised}
    />
  );
}

export function Receipt({ totals }: { totals: Totals }) {
  return (
    <View style={{ gap: 10 }}>
      {(
        [
          ['Subtotal', totals.subtotal],
          ['Delivery', totals.delivery],
          ['HST (13%)', totals.tax],
        ] as const
      ).map(([title, value]) => (
        <View style={s.between} key={title}>
          <Text style={s.hint}>{title}</Text>
          <Text style={[s.hint, { fontVariant: ['tabular-nums'] }]}>{money(value)}</Text>
        </View>
      ))}
      <View style={[s.between, s.rule]}>
        <Text style={s.name}>Total</Text>
        <Text style={[s.name, { fontVariant: ['tabular-nums'] }]}>{money(totals.total)}</Text>
      </View>
    </View>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, paddingTop: 14 },
  strong: { fontFamily: f.bold, fontSize: 15, letterSpacing: -0.25, color: c.ink },
  name: { fontFamily: f.bold, fontSize: 19, letterSpacing: -0.55, color: c.ink },
  title: { fontFamily: f.black, fontSize: 32, letterSpacing: -1.4, color: c.ink },
  hint: { fontFamily: f.regular, color: c.muted, fontSize: 15, lineHeight: 21 },
  pressed: { opacity: 0.65 },
  address: { minHeight: 42, flexShrink: 1, gap: 5 },
  fullAddress: { gap: 10, minHeight: 48 },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 42,
    height: 42,
    borderRadius: 22,
    backgroundColor: c.soft,
  },
  counter: { gap: 0, backgroundColor: c.soft, borderRadius: 24, alignSelf: 'flex-start' },
  raised: { backgroundColor: c.white, boxShadow: shadows.control },
  step: { height: 38, width: 38, alignItems: 'center', justifyContent: 'center' },
  sold: {
    color: c.red,
    fontFamily: f.bold,
    fontSize: 14,
    backgroundColor: c.tint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  block: { width: '100%', maxWidth: 620, padding: 16, gap: 14, alignSelf: 'center' },
  paper: {
    backgroundColor: c.surface,
    borderRadius: 24,
    borderCurve: 'continuous',
    padding: 18,
    gap: 16,
    boxShadow: shadows.paper,
  },
});
