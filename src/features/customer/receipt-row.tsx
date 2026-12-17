import type { ReactNode } from 'react';
import { Text, View, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { ChevronDown, type LucideIcon } from 'lucide-react-native';
import { dish, money, type Line } from '../../domain/model';
import { photos } from '../../ui/photos';
import { colors as c, feedback, fonts as f, shadows } from '../../ui/theme';

export function ReceiptRow({
  icon: Icon,
  title,
  subtitle,
  amount,
  open,
  toggle,
  label,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  amount: number;
  open: boolean;
  toggle: () => void;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={label ?? title}
      accessibilityValue={{ text: subtitle ? subtitle + ', ' + money(amount) : money(amount) }}
      style={({ pressed }) => [r.row, { opacity: pressed ? 0.55 : 1 }]}
      onPress={() => {
        feedback();
        toggle();
      }}
    >
      <Icon size={21} color={c.ink} strokeWidth={1.8} />
      <View style={{ flex: 1 }}>
        <Text style={r.strong}>{title}</Text>
        {subtitle ? <Text style={r.meta}>{subtitle}</Text> : null}
      </View>
      <Text style={r.amount}>{money(amount)}</Text>
      <ChevronDown
        color={c.muted}
        size={16}
        style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
      />
    </Pressable>
  );
}

export function ItemRow({
  line,
  amount,
  children,
}: {
  line: Line;
  amount: number;
  children?: ReactNode;
}) {
  return (
    <View
      style={[
        r.row,
        { alignItems: children ? 'flex-start' : 'center', paddingVertical: 0, minHeight: 40 },
      ]}
    >
      <Image source={photos[line.itemId]} loading="eager" style={r.thumb} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', gap: 9 }}>
          <Text style={[r.item, { flex: 1 }]}>
            {line.quantity} × {dish(line.itemId).name}
          </Text>
          <Text style={[r.item, { fontVariant: ['tabular-nums'] }]}>{money(amount)}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

export const r = StyleSheet.create({
  section: {
    backgroundColor: c.surface,
    boxShadow: shadows.paper,
    borderRadius: 24,
    borderCurve: 'continuous',
    paddingHorizontal: 18,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 14 },
  divider: { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth },
  details: { gap: 14, paddingTop: 16, paddingBottom: 18 },
  amount: {
    fontFamily: f.bold,
    fontSize: 17,
    letterSpacing: -0.45,
    color: c.ink,
    fontVariant: ['tabular-nums'],
  },
  strong: { fontFamily: f.bold, fontSize: 16, letterSpacing: -0.35, color: c.ink },
  item: { fontFamily: f.bold, fontSize: 15, letterSpacing: -0.25, color: c.ink },
  meta: { fontFamily: f.medium, fontSize: 13, lineHeight: 18, color: c.muted },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderCurve: 'continuous',
    backgroundColor: c.paper,
  },
  link: { fontFamily: f.bold, fontSize: 15, letterSpacing: -0.25, color: c.red },
});
