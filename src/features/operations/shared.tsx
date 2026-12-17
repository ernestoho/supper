import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dish, money, type Command, type Order, type State } from '../../domain/model';
import { colors, fonts, shadows } from '../../ui/theme';

export type Props = {
  state: State;
  busy: boolean;
  send: (command: Command) => Promise<boolean>;
};

export function Workspace({ children, compact }: { children: ReactNode; compact?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ paddingBottom: bottom + 36 }}
      contentInsetAdjustmentBehavior="never"
    >
      <View style={[s.content, compact && { maxWidth: 640 }]}>{children}</View>
    </ScrollView>
  );
}

export function Empty({
  children,
  title,
  caption,
}: {
  children: ReactNode;
  title: string;
  caption: string;
}) {
  return (
    <View style={s.empty}>
      {children}
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={[s.body, { maxWidth: 285, textAlign: 'center' }]}>{caption}</Text>
    </View>
  );
}

export function Items({ order }: { order: Order }) {
  return (
    <View style={{ gap: 12 }}>
      {order.lines.map(({ itemId, quantity }) => (
        <View key={itemId} style={s.row}>
          <Text style={s.qty}>{quantity}</Text>
          <Text style={[s.item, { flex: 1 }]}>{dish(itemId).name}</Text>
        </View>
      ))}
    </View>
  );
}

export function time(stamp: number) {
  return new Date(stamp).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

const statusLabels: Partial<Record<Order['status'], string>> = {
  cancelled: 'Cancelled',
  pickedUp: 'Picked up',
  delivered: 'Delivered',
};

export function historyLabel({ status, delivery }: Order) {
  if (status === 'pickedUp') {
    if (delivery?.reply) return 'Customer replied';
    if (delivery?.issue) return 'Delivery paused';
    if (delivery && delivery.attempt > 1) return 'Trying again';
  }
  return statusLabels[status];
}

export function History({ orders, title }: { orders: Order[]; title: string }) {
  if (!orders.length) return null;
  return (
    <View style={{ marginTop: 12, gap: 16 }}>
      <Text style={s.smallTitle}>{title}</Text>
      {orders.slice(0, 8).map((order) => (
        <View style={[s.row, s.record]} key={order.id}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={s.item}>#{order.id}</Text>
            <Text style={s.body}>{time(order.updatedAt)}</Text>
            {order.shares
              ?.filter((share) => share.refunded > 0)
              .map((share) => (
                <Text key={share.name} style={[s.label, { color: colors.green }]}>
                  {share.name} · {money(share.refunded)} refunded
                </Text>
              ))}
          </View>
          <Text
            accessibilityLiveRegion="polite"
            style={[
              s.label,
              {
                flexShrink: 1,
                textAlign: 'right',
                color:
                  order.status === 'cancelled' || (order.delivery?.issue && !order.delivery.reply)
                    ? colors.red
                    : colors.green,
              },
            ]}
          >
            {historyLabel(order)}
          </Text>
        </View>
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    gap: 22,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 1080,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    color: colors.ink,
    fontFamily: fonts.black,
    fontSize: 36,
    letterSpacing: -1.45,
    lineHeight: 43,
  },
  smallTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 20,
    letterSpacing: -0.6,
  },
  item: {
    fontFamily: fonts.bold,
    color: colors.ink,
    fontSize: 17,
    letterSpacing: -0.35,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.muted,
    lineHeight: 21,
  },
  label: { fontFamily: fonts.bold, color: colors.ink, fontSize: 14 },
  eyebrow: {
    fontFamily: fonts.black,
    fontSize: 12,
    letterSpacing: 1.4,
    color: colors.muted,
    textTransform: 'uppercase',
  },
  sheet: {
    backgroundColor: colors.white,
    boxShadow: shadows.paper,
    borderColor: colors.line,
    borderRadius: 20,
    padding: 18,
    gap: 18,
  },
  qty: {
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 4,
    minWidth: 32,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: colors.paper,
  },
  record: { paddingBottom: 14, borderBottomWidth: 1, borderColor: colors.line },
  empty: {
    paddingHorizontal: 8,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    textAlign: 'center',
    fontFamily: fonts.black,
    fontSize: 26,
    color: colors.ink,
    letterSpacing: -0.7,
    marginTop: 10,
  },
});
