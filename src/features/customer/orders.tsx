import { Fragment, useState } from 'react';
import { View, ScrollView, Pressable, Text, StyleSheet, useWindowDimensions } from 'react-native';
import {
  Bike,
  Check,
  ChevronDown,
  ChefHat,
  House,
  MapPin,
  ReceiptText,
  ShoppingBag,
  UsersRound,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Order, type Status, dish, restaurant, money } from '../../domain/model';
import { useSession } from '../../data/session';
import { colors as c, fonts as f, Button, feedback } from '../../ui/theme';
import { backToMenu } from '../../ui/navigation';
import { Receipt, s } from './common';
import { Sheet } from '../../ui/sheet';
import { DeliveryHelp } from './DeliveryHelp';
import { Payment } from './Payment';
import { PizzaBox } from './pizza-box';
import { ReceiptRow, ItemRow, r } from './receipt-row';

export const labels: Record<Status, string> = {
  placed: 'Order received',
  preparing: 'In the kitchen',
  ready: 'Ready for pickup',
  claimed: 'Courier assigned',
  pickedUp: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const descriptions = {
  placed: 'Waiting for Frankie’s to accept your order.',
  preparing: 'Frankie’s is making your food.',
  ready: 'Packed and waiting for a courier.',
  claimed: 'A courier is heading to Frankie’s.',
  pickedUp: 'Your courier has picked up your order.',
  delivered: 'Enjoy your meal!',
  cancelled: 'This order won’t be delivered.',
};

const stages = [ReceiptText, ChefHat, ShoppingBag, Bike, House];
const step = { placed: 0, preparing: 1, ready: 2, claimed: 2, pickedUp: 3, delivered: 4 };

function Timeline({ status }: { status: Exclude<Status, 'cancelled'> }) {
  const current = step[status];
  const tone = status === 'delivered' ? c.green : c.red;
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityLabel="Delivery progress"
      accessibilityValue={{ min: 0, max: stages.length, now: current + 1 }}
    >
      {stages.map((Icon, i) => {
        const active = i <= current;
        const Mark = i < current ? Check : Icon;
        return (
          <Fragment key={i}>
            {i ? (
              <View style={[styles.connector, { backgroundColor: active ? tone : c.line }]} />
            ) : null}
            <View style={[styles.marker, { backgroundColor: active ? tone : c.paper }]}>
              <Mark
                color={active ? c.white : c.muted}
                size={17}
                strokeWidth={i < current ? 3 : 2}
              />
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

function Tracker({ order }: { order: Order }) {
  const { status, delivery } = order;
  const paused = !!delivery?.issue;
  const { height, width } = useWindowDimensions();
  const compact = height < 540;
  const illustrationHeight = compact ? 60 : width < 360 || paused ? 106 : 128;
  return (
    <View style={[r.section, styles.tracker, compact && { paddingVertical: 12 }]}>
      <PizzaBox
        status={status}
        paused={paused}
        replied={!!delivery?.reply}
        height={illustrationHeight}
      />
      <Text accessibilityLiveRegion="polite" accessibilityRole="header" style={styles.heading}>
        {paused ? 'Delivery paused' : labels[status]}
      </Text>
      <DeliveryHelp order={order} description={descriptions[status]} />
      {status !== 'cancelled' && !paused ? <Timeline status={status} /> : null}
    </View>
  );
}

function OrderInfo({ order }: { order: Order }) {
  const [show, setShow] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { busy, send, message } = useSession();
  const canCancel = order.status === 'placed' && (!order.group || order.group.host);
  const time = new Date(order.createdAt).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <View style={r.section}>
      <View style={[s.between, { paddingTop: 17, flexWrap: 'wrap', gap: 4 }]}>
        <Text style={s.name}>{restaurant.name}</Text>
        <Text style={r.meta}>
          #{order.id} · {time}
        </Text>
      </View>
      <View style={{ gap: 9, paddingVertical: 15 }}>
        <View style={[s.row, { gap: 10 }]}>
          <MapPin color={c.muted} size={17} />
          <Text selectable style={[s.hint, { flex: 1, color: c.ink }]}>
            {order.address}
          </Text>
        </View>
        {order.group ? (
          <View style={[s.row, { gap: 10 }]}>
            <UsersRound color={c.muted} size={17} />
            <Text style={[s.hint, { flex: 1, color: c.ink }]}>{order.group.names.join(', ')}</Text>
          </View>
        ) : null}
      </View>
      <View style={r.divider}>
        <ReceiptRow
          icon={ReceiptText}
          title="Order details"
          amount={order.totals.total}
          toggle={() => setShow(!show)}
          open={show}
        />
      </View>
      {show ? (
        <View style={[r.divider, r.details]}>
          {order.lines.map((line) => (
            <ItemRow
              key={line.itemId}
              line={line}
              amount={line.quantity * dish(line.itemId).price}
            />
          ))}
          <Receipt totals={order.totals} />
        </View>
      ) : null}
      {canCancel ? (
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => [
            r.divider,
            styles.cancel,
            { opacity: busy || pressed ? 0.45 : 1 },
          ]}
          onPress={() => {
            feedback();
            setConfirm(true);
          }}
        >
          <Text style={r.link}>Cancel order</Text>
        </Pressable>
      ) : null}
      {confirm && canCancel ? (
        <Sheet title={'Cancel order #' + order.id + '?'} close={() => setConfirm(false)}>
          <Text style={s.hint}>
            {order.group
              ? 'This cancels the order for everyone in your group.'
              : 'Frankie’s will stop processing your order.'}
          </Text>
          {message ? (
            <Text accessibilityRole="alert" style={r.link}>
              {message}
            </Text>
          ) : null}
          <Button
            label="Yes, cancel order"
            tone="red"
            disabled={busy}
            onPress={() => void send({ type: 'cancel', orderId: order.id })}
          />
          <Button label="Keep order" tone="soft" onPress={() => setConfirm(false)} />
        </Sheet>
      ) : null}
    </View>
  );
}

function Purchase({ order, history }: { order: Order; history: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const share = order.shares?.[0];
  const previous = history && (order.status === 'cancelled' || order.status === 'delivered');
  const placed = new Date(order.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return (
    <View style={{ gap: 12 }}>
      {previous ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          style={({ pressed }) => [r.section, r.row, { opacity: pressed ? 0.6 : 1 }]}
          onPress={() => {
            feedback();
            setExpanded(!expanded);
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={r.strong}>
              {restaurant.name} · #{order.id}
            </Text>
            <Text style={r.meta}>
              {labels[order.status]} · {placed}
            </Text>
          </View>
          <Text
            style={[
              r.amount,
              !share &&
                order.status === 'cancelled' && {
                  textDecorationLine: 'line-through',
                  color: c.muted,
                },
            ]}
          >
            {money(share ? share.total - share.refunded : order.totals.total)}
          </Text>
          <ChevronDown
            size={18}
            color={c.muted}
            style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}
          />
        </Pressable>
      ) : (
        <Tracker order={order} />
      )}
      {!previous || expanded ? (
        <>
          {share ? <Payment order={order} share={share} /> : null}
          <OrderInfo order={order} />
        </>
      ) : null}
    </View>
  );
}

export function Orders() {
  const {
    state: { orders },
  } = useSession();
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: c.paper }}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 24 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.layout, !orders.length && { flex: 1, justifyContent: 'center' }]}>
        {orders.length ? (
          orders.map((order, index) => (
            <Purchase key={order.id} order={order} history={index > 0} />
          ))
        ) : (
          <View style={{ alignItems: 'center', gap: 10, paddingBottom: 12 }}>
            <PizzaBox height={146} />
            <Text style={styles.heading}>No orders yet</Text>
            <Text style={[s.hint, styles.caption]}>
              Your deliveries and receipts will appear here.
            </Text>
          </View>
        )}
        <Button label="Browse menu" tone={orders.length ? 'ink' : 'red'} onPress={backToMenu} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  layout: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 18,
    width: '100%',
    maxWidth: 540,
  },
  tracker: { alignItems: 'center', paddingVertical: 20, gap: 6 },
  heading: {
    fontFamily: f.black,
    color: c.ink,
    letterSpacing: -1.15,
    fontSize: 29,
    textAlign: 'center',
  },
  caption: { textAlign: 'center' },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 310,
    marginTop: 13,
    gap: 4,
  },
  connector: { height: 3, borderRadius: 3, flex: 1 },
  marker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
});
