import { useState } from 'react';
import { Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ArrowRight, Check, Store } from 'lucide-react-native';
import { menu, money, restaurant, type Order } from '../../domain/model';
import { colors, fonts, Button } from '../../ui/theme';
import { photos } from '../../ui/photos';
import { Tickets } from './Illustrations';
import { Refunds, pendingClaims } from './Refunds';
import { Empty, History, Items, Workspace, s, time, type Props } from './shared';

const active = {
  placed: { label: 'New order', color: colors.red, background: '#FCE6DC' },
  preparing: { label: 'Preparing', color: '#794609', background: '#FFE9BD' },
  ready: { label: 'Ready', color: colors.green, background: colors.sage },
  claimed: {
    label: 'Courier assigned',
    color: colors.green,
    background: colors.sage,
  },
};

type TicketOrder = Order & { status: keyof typeof active };

function Ticket({ order, busy, send }: Pick<Props, 'busy' | 'send'> & { order: TicketOrder }) {
  const [confirming, setConfirming] = useState(false);
  const { status, id } = order;
  const badge = active[status];
  const released = !!order.delivery?.releases;
  const canAct = status === 'placed' || status === 'preparing';
  return (
    <View style={s.sheet}>
      <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Text style={styles.number}>#{id}</Text>
        <Text
          style={[s.label, styles.badge, { backgroundColor: badge.background, color: badge.color }]}
        >
          {badge.label}
        </Text>
      </View>
      <Text style={[s.body, { marginTop: -12 }]}>Ordered at {time(order.createdAt)}</Text>
      <View style={styles.tear}>
        <View style={[styles.notch, { left: -26 }]} />
        <View style={[styles.notch, { right: -26 }]} />
      </View>
      <Items order={order} />
      {canAct ? (
        confirming ? (
          <View style={{ gap: 8 }}>
            <Text style={s.item}>Cancel order #{id}?</Text>
            <Button
              label="Yes, cancel order"
              tone="red"
              disabled={busy}
              onPress={() => void send({ type: 'cancel', orderId: id })}
            />
            <Pressable
              accessibilityRole="button"
              style={styles.cancel}
              onPress={() => setConfirming(false)}
              disabled={busy}
            >
              <Text style={s.label}>Keep order</Text>
            </Pressable>
          </View>
        ) : (
          <View>
            {status === 'placed' ? (
              <Button
                label="Accept order"
                disabled={busy}
                tone="red"
                icon={<ArrowRight size={19} color={colors.white} />}
                onPress={() => void send({ type: 'accept', orderId: id })}
              />
            ) : (
              <Button
                label="Mark ready for pickup"
                disabled={busy}
                tone="green"
                icon={<Check size={19} color={colors.white} />}
                onPress={() => void send({ type: 'ready', orderId: id })}
              />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Cancel order #' + id}
              disabled={busy}
              style={styles.cancel}
              onPress={() => setConfirming(true)}
            >
              <Text style={[s.label, { color: colors.muted }]}>Cancel order</Text>
            </Pressable>
          </View>
        )
      ) : (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {status === 'ready'
            ? released
              ? 'The courier released this pickup. Hold the order for another courier.'
              : 'Waiting for a courier to accept.'
            : released
              ? 'Pickup reassigned. Check the order number at handoff.'
              : 'Check the order number at handoff.'}
        </Text>
      )}
    </View>
  );
}

function Availability({ busy, state, send }: Props) {
  return (
    <View style={{ gap: 16 }}>
      <Text style={s.body}>Switch off sold-out dishes to stop new orders for those items.</Text>
      {menu.map((item) => {
        const available = !state.soldOut.includes(item.id);
        return (
          <View key={item.id} style={[s.row, styles.dish]}>
            <Image source={photos[item.id]} style={styles.photo} />
            <View style={{ gap: 4, flex: 1 }}>
              <Text style={s.item}>{item.name}</Text>
              <Text style={[s.body, !available && { color: colors.red }]}>
                {available ? money(item.price) : 'Sold out'}
              </Text>
            </View>
            <Switch
              value={available}
              disabled={busy}
              accessibilityLabel={item.name + ' available'}
              trackColor={{ false: colors.line, true: colors.green }}
              onValueChange={(next) =>
                void send({ type: 'stock', itemId: item.id, available: next })
              }
            />
          </View>
        );
      })}
    </View>
  );
}

export function Kitchen(props: Props) {
  const [tab, setTab] = useState<'Orders' | 'Menu'>('Orders');
  const [width, setWidth] = useState(0);
  const { state, send, busy } = props;
  const queue = state.orders
    .filter((o): o is TicketOrder => o.status in active)
    .sort((a, b) => a.createdAt - b.createdAt);
  const history = state.orders
    .filter((o) => !(o.status in active))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const columns = width >= 980 ? 3 : width >= 650 ? 2 : 1;
  const claims = pendingClaims(history);
  return (
    <Workspace>
      <View style={{ gap: 7 }}>
        <View style={[s.row, { gap: 7 }]}>
          <Store size={16} color={colors.red} />
          <Text style={[s.eyebrow, { color: colors.red }]}>{restaurant.name}</Text>
        </View>
        <Text style={s.title}>{tab === 'Orders' ? 'Order queue' : 'Menu availability'}</Text>
      </View>
      <View style={styles.tabs}>
        {(['Orders', 'Menu'] as const).map((name) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === name }}
            style={[styles.tab, tab === name && styles.selected]}
            onPress={() => setTab(name)}
          >
            <Text style={[s.label, { color: tab === name ? colors.white : colors.ink }]}>
              {name}
            </Text>
            {name === 'Orders' && queue.length > 0 && (
              <Text style={styles.count}>{queue.length}</Text>
            )}
          </Pressable>
        ))}
      </View>
      {tab === 'Orders' ? (
        <>
          <Refunds claims={claims} busy={busy} send={send} />
          <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.queue}>
            {queue.length ? (
              queue.map((order) => (
                <View
                  key={order.id}
                  style={{
                    width:
                      columns === 1 ? '100%' : Math.floor((width - 16 * (columns - 1)) / columns),
                  }}
                >
                  <Ticket order={order} busy={busy} send={send} />
                </View>
              ))
            ) : claims.length ? null : (
              <View style={{ width: '100%' }}>
                <Empty
                  title="All caught up"
                  caption="New orders will appear here as soon as customers check out."
                >
                  <Tickets />
                </Empty>
              </View>
            )}
          </View>
          <History title="Recent orders" orders={history} />
        </>
      ) : (
        <Availability {...props} />
      )}
    </Workspace>
  );
}

const styles = StyleSheet.create({
  number: {
    fontFamily: fonts.black,
    fontVariant: ['tabular-nums'],
    fontSize: 26,
    letterSpacing: -0.7,
    color: colors.ink,
  },
  badge: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20 },
  tear: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    justifyContent: 'center',
  },
  notch: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: colors.paper,
  },
  cancel: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: -8,
  },
  tabs: {
    backgroundColor: '#EEE9DE',
    padding: 4,
    flexDirection: 'row',
    borderRadius: 30,
    gap: 4,
    maxWidth: 450,
  },
  tab: {
    flex: 1,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
  },
  selected: { backgroundColor: colors.ink },
  count: {
    borderRadius: 12,
    overflow: 'hidden',
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 13,
    minWidth: 22,
    paddingHorizontal: 5,
    lineHeight: 22,
    backgroundColor: colors.red,
    color: colors.white,
  },
  dish: { paddingBottom: 16, borderBottomWidth: 1, borderColor: colors.line },
  photo: {
    borderRadius: 14,
    width: 56,
    height: 56,
    backgroundColor: colors.line,
  },
  queue: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 16,
  },
});
