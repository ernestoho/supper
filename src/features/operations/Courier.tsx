import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Bike, Check, CheckCircle2, House, Store } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { restaurant, type Order } from '../../domain/model';
import { colors, Button } from '../../ui/theme';
import { Scooter } from './Illustrations';
import { Empty, History, Items, Workspace, s, time, type Props } from './shared';

function Route({ collected }: { collected: boolean }) {
  const route = 'M64 91H125V56H195V30H256';
  return (
    <View style={styles.route} accessible={false}>
      <Svg width="100%" height="100%" viewBox="0 0 320 120" preserveAspectRatio="none">
        <Path fill="#BCD8E0" d="M277 126Q278 80 330 79V126Z" />
        <Path fill="#CDDCB9" d="M-4 55V-4H61V56ZM194 92H257V124H193Z" />
        <Path
          fill="none"
          stroke="#FBFAF3"
          strokeWidth={6}
          d="M0 30H320M0 56H320M0 91H320M29 0V120M64 0V120M95 0V120M125 0V120M161 0V120M195 0V120M221 0V120M256 0V120M293 0V81M-10 124L173 -12"
        />
        <Path d={route} stroke="white" strokeWidth={9} strokeLinejoin="round" fill="none" />
        <Path
          d={route}
          stroke={collected ? colors.green : colors.red}
          strokeWidth={4}
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View
        style={[
          styles.stop,
          {
            left: '20%',
            top: '76%',
            backgroundColor: collected ? colors.green : colors.red,
          },
        ]}
      >
        {collected ? <Check size={19} color="white" /> : <Store size={18} color="white" />}
      </View>
      <View
        style={[
          styles.stop,
          {
            left: '80%',
            top: '25%',
            backgroundColor: collected ? colors.green : colors.ink,
          },
        ]}
      >
        <House size={18} color="white" />
      </View>
      <Text style={styles.legend}>Illustrated route</Text>
    </View>
  );
}

function Stops({ order }: { order: Order }) {
  const collected = order.status === 'pickedUp';
  return (
    <View style={{ gap: 18 }}>
      <View style={s.row}>
        {collected ? (
          <CheckCircle2 size={22} color={colors.green} />
        ) : (
          <Store color={colors.red} size={22} />
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.body}>
            {collected ? 'Picked up from ' : 'Pickup at '}
            {restaurant.name}
          </Text>
          <Text style={[s.item, collected && { color: colors.muted }]}>{restaurant.address}</Text>
        </View>
      </View>
      <View style={s.row}>
        <House size={22} color={collected ? colors.green : colors.ink} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.body}>Drop-off</Text>
          <Text style={s.item}>{order.address}</Text>
        </View>
      </View>
    </View>
  );
}

type JobProps = Pick<Props, 'busy' | 'send'> & { order: Order };

function Offer({ order, busy, send }: JobProps) {
  const count = order.lines.reduce((total, line) => total + line.quantity, 0);
  return (
    <View style={s.sheet}>
      <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Text style={s.smallTitle}>#{order.id}</Text>
        <Text style={s.body}>
          {count} {count === 1 ? 'item' : 'items'} · Ready at {time(order.updatedAt)}
        </Text>
      </View>
      <Stops order={order} />
      <Button
        label="Accept delivery"
        disabled={busy}
        tone="red"
        icon={<ArrowRight size={18} color="white" />}
        onPress={() => void send({ type: 'claim', orderId: order.id })}
      />
    </View>
  );
}

function ActiveJob({ order, busy, send }: JobProps) {
  const [confirming, setConfirming] = useState(false);
  const collected = order.status === 'pickedUp';
  return (
    <View style={s.sheet}>
      <Route collected={collected} />
      <Stops order={order} />
      {!collected && (
        <View style={styles.manifest}>
          <Text style={s.eyebrow}>Check order #{order.id}</Text>
          <Items order={order} />
        </View>
      )}
      {!collected ? (
        <Button
          label="Confirm pickup"
          disabled={busy}
          tone="ink"
          onPress={() => void send({ type: 'pickup', orderId: order.id })}
        />
      ) : confirming ? (
        <View style={{ gap: 10 }}>
          <Text style={s.item}>Handed off order #{order.id}?</Text>
          <Button
            label="Confirm delivery"
            tone="green"
            disabled={busy}
            onPress={() => void send({ type: 'deliver', orderId: order.id })}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={styles.cancel}
            onPress={() => setConfirming(false)}
          >
            <Text style={s.label}>Not yet</Text>
          </Pressable>
        </View>
      ) : (
        <Button
          label="Mark delivered"
          tone="green"
          disabled={busy}
          onPress={() => setConfirming(true)}
        />
      )}
    </View>
  );
}

export function Courier({ state, busy, send }: Props) {
  const job = state.orders.find(
    (order) => order.status === 'claimed' || order.status === 'pickedUp',
  );
  const offers = state.orders
    .filter((order) => order.status === 'ready')
    .sort((a, b) => a.updatedAt - b.updatedAt);
  const history = state.orders
    .filter((order) => order.status === 'delivered')
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <Workspace compact>
      <View style={{ gap: 7 }}>
        <View style={[s.row, { gap: 7 }]}>
          <Bike size={17} color={colors.green} />
          <Text style={[s.eyebrow, { color: colors.green }]}>
            {job ? 'Delivery #' + job.id : 'Toronto'}
          </Text>
        </View>
        <Text style={s.title}>
          {!job ? 'Available pickups' : job.status === 'claimed' ? 'Pick up order' : 'On the way'}
        </Text>
      </View>
      {job ? (
        <ActiveJob key={job.id} order={job} busy={busy} send={send} />
      ) : offers.length ? (
        offers.map((order) => <Offer key={order.id} order={order} busy={busy} send={send} />)
      ) : (
        <Empty
          title={history.length ? 'Delivery complete' : 'Waiting for pickups'}
          caption={'When ' + restaurant.name + ' marks an order ready, you can accept it here.'}
        >
          <Scooter />
        </Empty>
      )}
      {!job && <History title="Recent deliveries" orders={history} />}
    </Workspace>
  );
}

const styles = StyleSheet.create({
  route: {
    height: 124,
    backgroundColor: '#EDE9DA',
    borderRadius: 12,
    overflow: 'hidden',
  },
  stop: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    borderColor: 'white',
    marginLeft: -19,
    marginTop: -19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    ...s.label,
    position: 'absolute',
    right: 8,
    bottom: 8,
    fontSize: 11,
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6,
    overflow: 'hidden',
    color: colors.muted,
    backgroundColor: colors.white,
  },
  manifest: {
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 18,
    gap: 12,
  },
  cancel: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
