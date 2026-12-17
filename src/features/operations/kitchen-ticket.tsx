import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bike, Check, Clock3, UsersRound } from 'lucide-react-native';
import { dish, type Order } from '../../domain/model';
import { photos } from '../../ui/photos';
import { Sheet } from '../../ui/sheet';
import { Button, colors, fonts } from '../../ui/theme';
import { Refunds, pendingClaims } from './Refunds';
import { historyLabel, s, time, type Props } from './shared';

const attention = { color: colors.red, backgroundColor: colors.tint };
const good = { color: colors.green, backgroundColor: colors.sage };
const neutral = { color: colors.ink, backgroundColor: colors.soft };

export function itemCount(order: Order) {
  const count = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  return count === 1 ? '1 item' : count + ' items';
}

export function ticketStatus(order: Order) {
  if (pendingClaims(order).length) return { label: 'Missing item', ...attention };
  switch (order.status) {
    case 'placed':
      return { label: 'New order', ...attention };
    case 'preparing':
      return { label: 'Preparing', color: colors.ink, backgroundColor: colors.cream };
    case 'ready':
      return { label: 'Ready', ...good };
    case 'claimed':
      return { label: 'Courier assigned', ...good };
    case 'cancelled':
      return { label: 'Cancelled', ...neutral };
    default:
      return {
        label: historyLabel(order),
        ...(order.delivery?.issue && !order.delivery.reply ? attention : good),
      };
  }
}

type TicketProps = Pick<Props, 'send' | 'busy'> & { order: Order };

function Actions({ order, busy, send }: TicketProps) {
  const [confirm, setConfirm] = useState(false);
  const { id: orderId, status } = order;
  if (status === 'claimed' || status === 'ready') {
    const released = !!order.delivery?.releases;
    return (
      <View style={styles.pickup}>
        <Bike size={22} color={colors.green} />
        <Text style={[s.body, { flex: 1, color: colors.green }]} accessibilityLiveRegion="polite">
          {status === 'ready'
            ? released
              ? 'The courier released this pickup. Hold the order for another courier.'
              : 'Waiting for a courier to accept.'
            : released
              ? 'Pickup reassigned. Check the order number at handoff.'
              : 'Check the order number at handoff.'}
        </Text>
      </View>
    );
  }
  if (status !== 'placed' && status !== 'preparing') return null;
  const close = () => setConfirm(false);
  const isNew = status === 'placed';
  return (
    <View style={{ gap: 4 }}>
      <Button
        label={isNew ? 'Accept order' : 'Mark ready for pickup'}
        disabled={busy}
        tone={isNew ? 'red' : 'green'}
        icon={<Check size={20} color={colors.white} />}
        onPress={() => void send({ type: isNew ? 'accept' : 'ready', orderId })}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Cancel order #' + orderId}
        disabled={busy}
        style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.6 }]}
        onPress={() => setConfirm(true)}
      >
        <Text style={[s.label, { color: colors.muted }]}>Cancel order</Text>
      </Pressable>
      {confirm && (
        <Sheet title={'Cancel order #' + orderId + '?'} close={close}>
          <Text style={s.body}>
            This removes the ticket from the queue and cancels the delivery.
          </Text>
          <Button label="Keep order" onPress={close} disabled={busy} />
          <Button
            label="Yes, cancel order"
            tone="red"
            disabled={busy}
            onPress={() => void send({ type: 'cancel', orderId })}
          />
        </Sheet>
      )}
    </View>
  );
}

export function Ticket({
  order,
  busy,
  send,
  wide,
  compact = false,
}: TicketProps & { wide: boolean; compact?: boolean }) {
  const status = ticketStatus(order);
  return (
    <View style={[styles.ticket, wide && styles.large, compact && { gap: 10 }]}>
      <View
        style={[
          styles.header,
          { paddingHorizontal: wide ? 26 : 16 },
          compact && { paddingTop: 12, gap: 4 },
        ]}
      >
        <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }]}>
          <Text style={[styles.number, wide && { fontSize: 32 }]}>Order #{order.id}</Text>
          <View style={[styles.badge, { backgroundColor: status.backgroundColor }]}>
            <View style={[styles.dot, { backgroundColor: status.color }]} />
            <Text style={[s.label, { color: status.color }]} accessibilityLiveRegion="polite">
              {status.label}
            </Text>
          </View>
        </View>
        <View style={[s.row, { flexWrap: 'wrap', gap: 14 }]}>
          <View style={[s.row, { gap: 6 }]}>
            <Clock3 size={16} color={colors.muted} />
            <Text style={s.body}>{time(order.createdAt)}</Text>
          </View>
          {order.group && (
            <View style={[s.row, { gap: 6, flexShrink: 1 }]}>
              <UsersRound size={17} color={colors.muted} />
              <Text style={[s.body, { flexShrink: 1 }]}>{order.group.names.join(', ')}</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.tear}>
        <View style={[styles.notch, { left: -9 }]} />
        <View style={styles.perforation} />
        <View style={[styles.notch, { right: -9 }]} />
      </View>
      <View style={{ paddingHorizontal: wide ? 26 : 16, gap: compact ? 4 : 16 }}>
        <Refunds order={order} busy={busy} send={send} />
        <View>
          {!compact && (
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={styles.column}>{itemCount(order)}</Text>
              <Text style={[styles.column, { minWidth: 34, textAlign: 'center' }]}>Qty</Text>
            </View>
          )}
          {order.lines.map(({ itemId, quantity }, index) => {
            const item = dish(itemId);
            const diners = order.shares?.flatMap((share) => {
              const line = share.lines.find((l) => l.itemId === itemId);
              if (!line) return [];
              return line.quantity > 1 ? [share.name + ' × ' + line.quantity] : [share.name];
            });
            return (
              <View
                key={itemId}
                style={[
                  s.row,
                  styles.row,
                  index > 0 && styles.rule,
                  compact && { paddingVertical: 8 },
                ]}
              >
                <Image
                  source={photos[itemId]}
                  style={[
                    styles.image,
                    wide && { width: 76, height: 76, borderRadius: 16 },
                    compact && { width: 40, height: 40 },
                  ]}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={[s.row, { gap: 8 }]}>
                    <Text style={[s.item, { flex: 1 }, wide && { fontSize: 20 }]}>{item.name}</Text>
                    <Text style={styles.quantity}>{quantity}</Text>
                  </View>
                  {diners?.length ? <Text style={s.body}>{diners.join(', ')}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>
        <Actions order={order} send={send} busy={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { backgroundColor: colors.surface, borderRadius: 24, paddingBottom: 16, gap: 18 },
  large: { paddingBottom: 24, gap: 24 },
  header: { paddingTop: 20, gap: 7 },
  number: {
    fontFamily: fonts.black,
    fontSize: 24,
    letterSpacing: -1,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 24,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tear: { justifyContent: 'center', paddingHorizontal: 16 },
  notch: {
    position: 'absolute',
    backgroundColor: colors.paper,
    borderRadius: 9,
    width: 18,
    height: 18,
  },
  perforation: { borderTopWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  row: { paddingVertical: 14 },
  image: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.line },
  column: { ...s.label, color: colors.muted, fontSize: 13 },
  quantity: {
    ...s.qty,
    backgroundColor: colors.ink,
    color: colors.white,
    fontSize: 18,
    minWidth: 34,
  },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  pickup: { ...s.row, backgroundColor: colors.sage, padding: 16, borderRadius: 16 },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: -8 },
});
