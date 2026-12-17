import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { ChevronRight, Store } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { menu, money, restaurant, type Order } from '../../domain/model';
import { colors, feedback, fonts, shadows } from '../../ui/theme';
import { Toggle } from '../../ui/toggle';
import { photos } from '../../ui/photos';
import { Tickets } from './Illustrations';
import { Ticket, itemCount, ticketStatus } from './kitchen-ticket';
import { pendingClaims } from './Refunds';
import { History, s, time, type Props } from './shared';

function Tabs({
  count,
  stock,
  setStock,
}: {
  count: number;
  stock: boolean;
  setStock: (value: boolean) => void;
}) {
  const labels = [count ? `Orders (${count})` : 'Orders', 'Menu'];
  if (process.env.EXPO_OS !== 'web') {
    return (
      <SegmentedControl
        values={labels}
        selectedIndex={stock ? 1 : 0}
        onChange={({ nativeEvent }) => setStock(nativeEvent.selectedSegmentIndex === 1)}
        appearance="light"
        style={{ width: '100%' }}
      />
    );
  }
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {labels.map((name, index) => {
        const selected = stock === (index === 1);
        return (
          <Pressable
            key={index}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.tab,
              selected && styles.selected,
              pressed && { opacity: 0.7 },
            ]}
            onPress={() => setStock(index === 1)}
          >
            <Text style={[s.label, !selected && { fontFamily: fonts.medium }]}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const sections = [
  { title: 'Pizza', items: menu.filter((item) => item.category === 'Pizza') },
  { title: 'Sides, sweets & drinks', items: menu.filter((item) => item.category !== 'Pizza') },
];

function Availability({ busy, state, send, wide }: Props & { wide: boolean }) {
  return (
    <View style={{ gap: 18 }}>
      <View style={[{ gap: 20 }, wide && { flexDirection: 'row' }]}>
        {sections.map(({ title, items }) => (
          <View key={title} style={[{ gap: 10 }, wide && { flex: 1 }]}>
            <Text style={styles.section}>{title}</Text>
            <View style={styles.stock}>
              {items.map((item, i) => {
                const available = !state.soldOut.includes(item.id);
                return (
                  <View key={item.id} style={[s.row, styles.dish, i > 0 && styles.rule]}>
                    <Image
                      source={photos[item.id]}
                      style={[
                        styles.photo,
                        wide && { width: 76, height: 76 },
                        !available && { opacity: 0.5 },
                      ]}
                    />
                    <View style={{ gap: 4, flex: 1 }}>
                      <Text style={s.item}>{item.name}</Text>
                      <Text
                        style={[
                          s.body,
                          !available && { color: colors.red, fontFamily: fonts.bold },
                        ]}
                      >
                        {available ? money(item.price) : 'Sold out'}
                      </Text>
                    </View>
                    <Toggle
                      value={available}
                      disabled={busy}
                      accessibilityLabel={item.name + ' available'}
                      onValueChange={(next) =>
                        void send({ type: 'stock', itemId: item.id, available: next })
                      }
                    />
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>
      <Text style={s.body}>Turn off a dish to mark it sold out on the customer menu.</Text>
    </View>
  );
}

type Selection = { id: number; recent: boolean };

function OrderList({
  recent = false,
  orders,
  selected,
  select,
}: {
  recent?: boolean;
  orders: Order[];
  selected: number;
  select: (selection: Selection) => void;
}) {
  if (!orders.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.section}>{recent ? 'Recent orders' : 'Active'}</Text>
      {orders.map((order) => {
        const current = selected === order.id;
        const { label, color } = ticketStatus(order);
        return (
          <Pressable
            key={order.id}
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            onPress={() => {
              feedback();
              select({ id: order.id, recent });
            }}
            style={({ pressed }) => [
              styles.preview,
              current && styles.current,
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <View style={[s.row, { gap: 8, flexWrap: 'wrap' }]}>
                <Text style={[s.smallTitle, current && styles.inverse]}>#{order.id}</Text>
                <Text style={[s.label, { color }, current && styles.inverse]}>{label}</Text>
              </View>
              <Text style={[s.body, current && { color: colors.line }]}>
                {itemCount(order)} · {time(order.createdAt)}
              </Text>
            </View>
            <ChevronRight color={current ? colors.white : colors.muted} size={18} />
          </Pressable>
        );
      })}
    </View>
  );
}

function Queue({
  queue,
  history,
  wide,
  compact,
  send,
  busy,
}: Pick<Props, 'send' | 'busy'> & {
  queue: Order[];
  history: Order[];
  wide: boolean;
  compact: boolean;
}) {
  const [selection, select] = useState<Selection>();
  const { bottom } = useSafeAreaInsets();
  const paddingBottom = bottom + 28;
  // follow the next ticket when an active order leaves the queue.
  const selected =
    (selection?.recent ? history : queue).find((order) => order.id === selection?.id) ??
    queue[0] ??
    history[0];
  if (!selected)
    return (
      <ScrollView
        contentContainerStyle={[styles.empty, { paddingBottom }, compact && { paddingVertical: 8 }]}
      >
        <Tickets />
        <Text style={styles.emptyTitle}>All caught up</Text>
        {!compact && (
          <Text style={[s.body, { textAlign: 'center', maxWidth: 260 }]}>
            New orders appear here as soon as customers check out.
          </Text>
        )}
      </ScrollView>
    );
  if (!wide)
    return (
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom }}>
        {queue.map((order) => (
          <Ticket
            key={order.id}
            order={order}
            busy={busy}
            send={send}
            wide={false}
            compact={compact}
          />
        ))}
        <History title="Recent orders" orders={history} />
      </ScrollView>
    );
  return (
    <View style={styles.split}>
      <ScrollView style={styles.rail} contentContainerStyle={{ gap: 24, paddingBottom }}>
        <OrderList orders={queue} selected={selected.id} select={select} />
        <OrderList recent orders={history} selected={selected.id} select={select} />
      </ScrollView>
      <ScrollView key={selected.id} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom }}>
        <Ticket order={selected} busy={busy} send={send} wide />
      </ScrollView>
    </View>
  );
}

export function Kitchen(props: Props) {
  const [stock, setStock] = useState(false);
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 740 && fontScale <= 1.3;
  const compact = height < 540;
  const inline = compact && !wide && width >= 350 && fontScale <= 1.1;
  const { state, send, busy } = props;
  const { bottom } = useSafeAreaInsets();
  const queue: Order[] = [];
  const history: Order[] = [];
  for (const order of state.orders) {
    if (
      ['placed', 'preparing', 'ready', 'claimed'].includes(order.status) ||
      pendingClaims(order).length
    ) {
      queue.push(order);
    } else history.push(order);
  }
  queue.sort((a, b) => a.createdAt - b.createdAt);
  history.sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <View style={styles.page}>
      <View style={[styles.workspace, { paddingHorizontal: wide ? 20 : 16 }]}>
        <View
          style={[
            styles.toolbar,
            wide && styles.tablet,
            compact && { paddingVertical: 10, gap: 8 },
            inline && {
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            },
          ]}
        >
          <View style={{ gap: 4, flexShrink: 1 }}>
            <Text
              accessibilityRole="header"
              style={[styles.title, compact && { fontSize: 21, letterSpacing: -0.75 }]}
            >
              {stock ? (inline ? 'Availability' : 'Menu availability') : 'Order queue'}
            </Text>
            {wide && (
              <View style={[s.row, { gap: 6 }]}>
                <Store size={16} color={colors.muted} />
                <Text style={s.body}>
                  {restaurant.name} · {restaurant.address}
                </Text>
              </View>
            )}
          </View>
          <View style={[wide && { width: 272 }, inline && { width: '55%' }]}>
            <Tabs stock={stock} setStock={setStock} count={queue.length} />
          </View>
        </View>
        {stock ? (
          <ScrollView contentContainerStyle={{ paddingBottom: bottom + 28 }}>
            <Availability {...props} wide={wide} />
          </ScrollView>
        ) : (
          <Queue
            queue={queue}
            history={history.slice(0, 8)}
            wide={wide}
            compact={compact}
            send={send}
            busy={busy}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  workspace: { width: '100%', maxWidth: 1120, alignSelf: 'center', flex: 1 },
  toolbar: { gap: 16, paddingVertical: 18 },
  tablet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 20,
  },
  title: { fontSize: 34, fontFamily: fonts.black, letterSpacing: -1.35, color: colors.ink },
  section: { ...s.smallTitle, fontSize: 18, marginLeft: 4 },
  tabs: { flexDirection: 'row', borderRadius: 24, padding: 3, backgroundColor: colors.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 38, borderRadius: 22 },
  selected: { backgroundColor: colors.surface, boxShadow: shadows.control },
  split: { flexDirection: 'row', gap: 24, flex: 1 },
  rail: { width: '31%', flexGrow: 0, flexShrink: 0 },
  preview: {
    ...s.row,
    padding: 16,
    gap: 6,
    borderRadius: 20,
  },
  current: { backgroundColor: colors.ink },
  inverse: { color: colors.white },
  stock: { backgroundColor: colors.surface, borderRadius: 22, paddingHorizontal: 16 },
  rule: { borderTopColor: colors.line, borderTopWidth: StyleSheet.hairlineWidth },
  dish: { paddingVertical: 16 },
  photo: { height: 54, width: 54, borderRadius: 14, backgroundColor: colors.line },
  empty: {
    flexGrow: 1,
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: { ...s.smallTitle, fontSize: 25, letterSpacing: -0.8, marginTop: 12 },
});
