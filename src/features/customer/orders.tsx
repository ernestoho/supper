import { useState } from 'react';
import { View, ScrollView, Pressable, Text } from 'react-native';
import {
  ChevronDown,
  Check,
  Bike,
  Clock3,
  CookingPot,
  MapPin,
  PackageCheck,
  CircleX,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Order, type Status, dish, restaurant, money } from '../../domain/model';
import { useSession } from '../../data/session';
import { colors as c, fonts as f, Button } from '../../ui/theme';
import { Receipt, s } from './common';
import { Sheet } from '../../ui/sheet';
import { DeliveryHelp } from './DeliveryHelp';
import { Payment } from './Payment';

export const labels: Record<Status, string> = {
  placed: 'Order received',
  preparing: 'In the kitchen',
  ready: 'Ready for pickup',
  claimed: 'Courier assigned',
  pickedUp: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const phases = ['placed', 'preparing', 'ready', 'claimed', 'pickedUp', 'delivered'] as const;
const icons = {
  placed: Clock3,
  preparing: CookingPot,
  ready: PackageCheck,
  claimed: Bike,
  pickedUp: Bike,
  delivered: Check,
  cancelled: CircleX,
};
const descriptions = {
  placed: 'Waiting for the kitchen to accept your order.',
  preparing: 'Frankie’s is making your food.',
  ready: 'Your food is packed and waiting for a courier.',
  claimed: 'A courier is heading to Frankie’s.',
  pickedUp: 'Your courier has picked up your order.',
  delivered: 'Enjoy your meal!',
  cancelled: 'This order won’t be delivered.',
};

function Card({ order }: { order: Order }) {
  const [show, setShow] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { busy, send } = useSession();
  const { status } = order;
  const Icon = icons[status];
  const cancelled = status === 'cancelled';
  const paused = !!order.delivery?.issue;
  const tone = cancelled ? c.red : paused ? '#794609' : c.green;
  return (
    <View style={s.paper}>
      <View style={s.between}>
        <Text style={s.strong}>
          {restaurant.name} · #{order.id}
        </Text>
        <Text style={s.hint}>
          {new Date(order.createdAt).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
      {order.group ? (
        <Text style={s.hint}>Group order · {order.group.names.join(', ')}</Text>
      ) : null}
      <View style={{ gap: 10 }}>
        <View style={[s.row, { gap: 10 }]}>
          <Icon size={25} color={tone} />
          <Text
            accessibilityLiveRegion="polite"
            style={{ flex: 1, fontFamily: f.serif, fontSize: 25, color: tone, letterSpacing: -0.6 }}
          >
            {paused ? 'Delivery paused' : labels[status]}
          </Text>
        </View>
        {!cancelled ? (
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {phases.map((phase, index) => (
              <View
                key={phase}
                style={{
                  height: 6,
                  borderRadius: 3,
                  flex: 1,
                  backgroundColor: index <= phases.indexOf(status) ? tone : c.line,
                }}
              />
            ))}
          </View>
        ) : null}
        {!paused && !(status === 'ready' && order.delivery?.releases) ? (
          <Text style={s.hint}>{descriptions[status]}</Text>
        ) : null}
      </View>
      <DeliveryHelp order={order} />
      {order.shares?.[0] ? <Payment order={order} share={order.shares[0]} /> : null}
      <View style={s.row}>
        <MapPin color={c.red} size={17} />
        <Text style={s.strong}>{order.address}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: show }}
        onPress={() => setShow(!show)}
        style={[s.between, s.rule]}
      >
        <Text style={s.strong}>Order details</Text>
        <View style={s.row}>
          <Text style={s.strong}>{money(order.totals.total)}</Text>
          <ChevronDown
            size={17}
            color={c.ink}
            style={{ transform: [{ rotate: show ? '180deg' : '0deg' }] }}
          />
        </View>
      </Pressable>
      {show ? (
        <>
          {order.lines.map((line) => (
            <Text key={line.itemId} style={s.hint}>
              {line.quantity} × {dish(line.itemId).name}
            </Text>
          ))}
          <Receipt totals={order.totals} />
        </>
      ) : null}
      {status === 'placed' && (!order.group || order.group.host) ? (
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          style={{ paddingVertical: 8 }}
          onPress={() => setConfirm(true)}
        >
          <Text style={[s.strong, { color: c.red }]}>Cancel order</Text>
        </Pressable>
      ) : null}
      {confirm && status === 'placed' ? (
        <Sheet title={'Cancel order #' + order.id + '?'} close={() => setConfirm(false)}>
          <Button label="Keep order" onPress={() => setConfirm(false)} />
          <Button
            label="Yes, cancel order"
            tone="red"
            disabled={busy}
            onPress={() => {
              setConfirm(false);
              void send({ type: 'cancel', orderId: order.id });
            }}
          />
        </Sheet>
      ) : null}
    </View>
  );
}
export function Orders() {
  const { state } = useSession();
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottom + 20 }}>
      <View style={s.block}>
        <Text style={s.title}>My orders</Text>
        {!state.orders.length ? <Text style={s.hint}>You haven’t ordered yet.</Text> : null}
        {state.orders.map((order) => (
          <Card key={order.id} order={order} />
        ))}
        <Button label="Browse menu" onPress={() => router.replace('/')} />
      </View>
    </ScrollView>
  );
}
