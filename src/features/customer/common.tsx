import { useState } from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import { Plus, Minus, MapPin, ChevronDown, Check } from 'lucide-react-native';
import { colors as c, fonts as f } from '../../ui/theme';
import { Sheet } from '../../ui/sheet';
import { useBag } from '../../data/bag';
import { useSession } from '../../data/session';
import { deliveryAddresses, money, type Totals, type Dish } from '../../domain/model';

export function Destination() {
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
        style={[s.row, { alignSelf: 'flex-start', minHeight: 44 }]}
      >
        <MapPin size={17} color={c.red} strokeWidth={2.4} />
        <Text style={s.hint}>
          Deliver to <Text style={s.strong}>{address}</Text>
        </Text>
        {!group ? <ChevronDown size={16} color={c.ink} /> : null}
      </Pressable>
      {open ? (
        <Sheet title="Delivery address" close={() => setOpen(false)}>
          {deliveryAddresses.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="button"
              style={[s.row, { paddingVertical: 14 }]}
              onPress={() => {
                deliverTo(value);
                setOpen(false);
              }}
            >
              <MapPin color={c.red} size={20} />
              <Text style={[s.strong, { flex: 1 }]}>{value}</Text>
              {value === address ? <Check color={c.green} size={19} /> : null}
            </Pressable>
          ))}
        </Sheet>
      ) : null}
    </>
  );
}

export function Stepper({ item }: { item: Dish }) {
  const { change, lines, locked } = useBag();
  const { state, busy } = useSession();
  const quantity = lines.find((l) => l.itemId === item.id)?.quantity ?? 0;
  const out = state.soldOut.includes(item.id);
  const disabled = locked || out || busy || quantity >= 99;
  if (out && !quantity) return null;
  if (locked)
    return quantity ? (
      <Text style={[s.sold, { color: c.green, backgroundColor: c.sage }]}>{quantity} in bag</Text>
    ) : null;
  return (
    <View
      style={[
        s.row,
        { gap: 0, backgroundColor: c.white, borderRadius: 26, boxShadow: '0px 2px 8px #39241822' },
      ]}
    >
      {quantity > 0 ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Remove ' + item.name}
            disabled={busy}
            onPress={() => change(item.id, -1)}
            style={s.step}
          >
            <Minus size={18} color={c.ink} />
          </Pressable>
          <Text style={s.strong}>{quantity}</Text>
        </>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Add ' + item.name}
        disabled={disabled}
        onPress={() => change(item.id, 1)}
        style={({ pressed }) => [
          s.step,
          {
            backgroundColor: quantity ? c.white : c.red,
            opacity: disabled ? 0.35 : pressed ? 0.8 : 1,
          },
        ]}
      >
        <Plus size={20} strokeWidth={2.6} color={quantity ? c.ink : c.white} />
      </Pressable>
    </View>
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
          <Text style={s.hint}>{money(value)}</Text>
        </View>
      ))}
      <View style={[s.between, s.rule]}>
        <Text style={s.name}>Total</Text>
        <Text style={s.name}>{money(totals.total)}</Text>
      </View>
    </View>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rule: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 },
  strong: { fontFamily: f.bold, fontSize: 15, color: c.ink },
  name: { fontFamily: f.bold, fontSize: 18, letterSpacing: -0.4, color: c.ink },
  title: { fontFamily: f.serif, fontSize: 35, letterSpacing: -1.4, color: c.ink },
  hint: { fontFamily: f.medium, color: c.muted, fontSize: 14, lineHeight: 20 },
  step: { height: 42, width: 42, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  sold: {
    color: c.red,
    fontFamily: f.bold,
    fontSize: 14,
    backgroundColor: '#FCE6DC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  block: { width: '100%', maxWidth: 620, padding: 20, gap: 20, alignSelf: 'center' },
  paper: {
    backgroundColor: c.white,
    borderRadius: 22,
    padding: 20,
    gap: 18,
    borderColor: c.line,
    borderWidth: 1,
  },
});
