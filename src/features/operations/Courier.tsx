import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Check,
  CheckCheck,
  House,
  MessageCircle,
  Store,
  Clock3,
  PackageCheck,
  MapPin,
} from 'lucide-react-native';
import { dish, restaurant, type Order, type Command } from '../../domain/model';
import { colors, fonts, Button, feedback } from '../../ui/theme';
import { photos } from '../../ui/photos';
import { Sheet } from '../../ui/sheet';
import { CourierMap, type RouteStage } from './courier-map';
import { s, time, type Props } from './shared';

type JobProps = Pick<Props, 'busy' | 'send'> & { order: Order };

function Stops({ order }: { order: Order }) {
  const collected = order.status === 'pickedUp';
  return (
    <View style={{ gap: 14 }}>
      <View style={styles.connector} />
      <View style={s.row}>
        <View style={[styles.stop, { backgroundColor: collected ? colors.green : colors.red }]}>
          {collected ? (
            <Check size={18} color={colors.white} />
          ) : (
            <Store size={17} color={colors.white} />
          )}
        </View>
        <View style={styles.address}>
          <Text style={styles.meta}>
            {collected ? 'Picked up from ' : 'Pickup at '}
            {restaurant.name}
          </Text>
          <Text style={[s.item, collected && { color: colors.muted }]}>{restaurant.address}</Text>
        </View>
      </View>
      <View style={s.row}>
        <View style={styles.stop}>
          <House size={17} color={colors.white} />
        </View>
        <View style={styles.address}>
          <Text style={styles.meta}>Drop-off</Text>
          <Text style={s.item}>{order.address}</Text>
        </View>
      </View>
    </View>
  );
}

function Manifest({ order }: { order: Order }) {
  return (
    <View style={styles.section}>
      {order.lines.map(({ itemId, quantity }) => (
        <View key={itemId} style={s.row}>
          <Image source={photos[itemId]} style={styles.photo} accessible={false} />
          <Text style={[styles.item, { flex: 1 }]}>{dish(itemId).name}</Text>
          <Text style={styles.quantity}>{quantity}</Text>
        </View>
      ))}
    </View>
  );
}

function OrderInfo({ order }: { order: Order }) {
  const count = order.lines.reduce((total, line) => total + line.quantity, 0);
  return (
    <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }]}>
      <Text style={styles.meta}>
        Order #{order.id} · {count} {count === 1 ? 'item' : 'items'}
      </Text>
      {order.status === 'ready' && (
        <View style={[s.row, { gap: 4 }]}>
          <Clock3 size={14} color={colors.muted} />
          <Text style={styles.meta}>
            {order.delivery?.releases ? 'Reopened' : 'Ready'} at {time(order.updatedAt)}
          </Text>
        </View>
      )}
    </View>
  );
}

function Offer({ order, busy, send }: JobProps) {
  return (
    <View style={[styles.section, { gap: 18 }]}>
      <OrderInfo order={order} />
      {order.delivery?.releases ? (
        <Text style={s.body}>Another courier released this pickup. It’s available again.</Text>
      ) : null}
      <Stops order={order} />
      <Button
        label="Accept delivery"
        disabled={busy}
        tone="red"
        icon={<ArrowRight size={19} color={colors.white} />}
        onPress={() => void send({ type: 'claim', orderId: order.id })}
      />
    </View>
  );
}

function JobActions({ order, busy, send }: JobProps) {
  const [dialog, setDialog] = useState<'release' | 'issue' | 'deliver'>();
  const close = () => setDialog(undefined);
  const orderId = order.id;
  const { issue, reply, attempt = 1 } = order.delivery ?? {};
  const pickup = order.status === 'claimed';
  function confirm(command: Command) {
    close();
    void send(command);
  }

  if (issue) {
    const reason = issue === 'noAnswer' ? 'No answer' : 'No building access';
    return (
      <View style={{ gap: 16 }}>
        <View style={[styles.message, { backgroundColor: reply ? colors.sage : colors.cream }]}>
          <Text style={styles.meta}>
            {reason} · Attempt {attempt}
          </Text>
          <View style={[s.row, { gap: 8 }]}>
            <MessageCircle size={18} color={colors.ink} />
            <Text accessibilityLiveRegion="polite" style={[s.item, { flex: 1 }]}>
              {reply ? 'Customer replied' : 'Waiting for a reply'}
            </Text>
          </View>
          <Text style={[s.body, { color: colors.ink }]}>
            {reply === 'meetOutside'
              ? 'Meet the customer outside the building.'
              : reply === 'tryAgain'
                ? 'The customer asked you to try the door again.'
                : 'Keep the order with you. The customer’s instructions will appear here.'}
          </Text>
        </View>
        {reply ? (
          <Button
            label="Retry delivery"
            tone="green"
            disabled={busy}
            onPress={() => void send({ type: 'retry', orderId, attempt })}
          />
        ) : null}
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      {!pickup && attempt > 1 ? (
        <Text style={s.body}>Attempt {attempt} · Confirm once you’ve handed over the order.</Text>
      ) : null}
      {pickup ? (
        <Button
          label="Confirm pickup"
          disabled={busy}
          tone="red"
          onPress={() => void send({ type: 'pickup', orderId })}
        />
      ) : (
        <Button
          label="Mark delivered"
          tone="green"
          disabled={busy}
          onPress={() => setDialog('deliver')}
        />
      )}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.5 }]}
        onPress={() => {
          feedback();
          setDialog(pickup ? 'release' : 'issue');
        }}
      >
        <Text style={s.label}>{pickup ? 'Release delivery' : 'Report a problem'}</Text>
      </Pressable>
      {dialog === 'release' ? (
        <Sheet title={'Release order #' + orderId + '?'} close={close}>
          <Text style={s.body}>
            Leave the order with the kitchen. Another courier can accept this pickup.
          </Text>
          <Button label="Keep delivery" tone="soft" disabled={busy} onPress={close} />
          <Button
            label="Confirm release"
            tone="red"
            disabled={busy}
            onPress={() => confirm({ type: 'release', orderId })}
          />
        </Sheet>
      ) : null}
      {dialog === 'issue' ? (
        <Sheet title="What happened?" close={close}>
          <Text style={s.body}>
            Choose a reason to pause delivery and ask the customer for help.
          </Text>
          <Button
            label="No answer"
            tone="soft"
            disabled={busy}
            onPress={() => confirm({ type: 'reportIssue', orderId, issue: 'noAnswer', attempt })}
          />
          <Button
            label="No building access"
            tone="soft"
            disabled={busy}
            onPress={() => confirm({ type: 'reportIssue', orderId, issue: 'noAccess', attempt })}
          />
        </Sheet>
      ) : null}
      {dialog === 'deliver' ? (
        <Sheet title={'Handed off order #' + orderId + '?'} close={close}>
          <Button
            label="Confirm delivery"
            tone="green"
            disabled={busy}
            onPress={() => confirm({ type: 'deliver', orderId, attempt })}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={styles.cancel}
            onPress={close}
          >
            <Text style={s.label}>Not yet</Text>
          </Pressable>
        </Sheet>
      ) : null}
    </View>
  );
}

function ActiveJob({ order, busy, send }: JobProps) {
  const pickup = order.status === 'claimed';
  const { issue, reply } = order.delivery ?? {};
  const title = pickup
    ? 'Pick up order'
    : issue
      ? reply
        ? 'Ready to retry'
        : 'Delivery paused'
      : 'On the way';
  return (
    <>
      <View style={{ gap: 4 }}>
        <OrderInfo order={order} />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      <Stops order={order} />
      {pickup && <Manifest order={order} />}
      <JobActions
        key={order.status + (order.delivery?.attempt ?? 1)}
        order={order}
        busy={busy}
        send={send}
      />
    </>
  );
}

function Ready({ history, releasedId }: { history: Order[]; releasedId?: number }) {
  const complete = history.length && releasedId === undefined ? history[0] : undefined;
  return (
    <>
      <View style={{ gap: 8 }}>
        <View style={[s.row, { gap: 5 }]}>
          {complete ? (
            <CheckCheck color={colors.green} size={18} />
          ) : (
            <MapPin color={colors.muted} size={16} />
          )}
          <Text style={[styles.meta, complete && { color: colors.green }]}>
            {complete ? 'Order #' + complete.id + ' · ' + time(complete.updatedAt) : 'Toronto'}
          </Text>
        </View>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
          {complete ? 'Delivery complete' : 'Waiting for pickups'}
        </Text>
        <Text style={s.body}>
          {releasedId !== undefined
            ? 'You released order #' + releasedId + '. Another courier can pick it up.'
            : complete
              ? 'Dropped off at ' + complete.address + '. You’re ready for another order.'
              : 'When ' + restaurant.name + ' marks an order ready, you can accept it here.'}
        </Text>
      </View>
      <View style={[styles.section, s.row, { justifyContent: 'space-between' }]}>
        <Text style={s.item}>Available pickups</Text>
        <Text style={styles.quantity}>0</Text>
      </View>
    </>
  );
}

function Recent({ history }: { history: Order[] }) {
  if (!history.length) return null;
  return (
    <View style={styles.section}>
      <Text style={s.item}>Recent deliveries</Text>
      {history.slice(0, 8).map((order) => (
        <View key={order.id} style={s.row}>
          <PackageCheck size={22} color={colors.green} />
          <View style={{ flex: 1 }}>
            <Text style={styles.item}>{order.address}</Text>
            <Text style={styles.meta}>Order #{order.id}</Text>
          </View>
          <Text style={styles.meta}>{time(order.updatedAt)}</Text>
        </View>
      ))}
    </View>
  );
}

export function Courier({ state, busy, send }: Props) {
  const [releasedId, setReleasedId] = useState<number>();
  const { bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 800;
  async function dispatch(command: Command) {
    const ok = await send(command);
    if (ok) setReleasedId(command.type === 'release' ? command.orderId : undefined);
    return ok;
  }
  const job = state.orders.find(
    (order) => order.status === 'claimed' || order.status === 'pickedUp',
  );
  const offers = state.orders
    .filter((order) => order.status === 'ready')
    .sort((a, b) => a.updatedAt - b.updatedAt);
  const history = state.orders
    .filter((order) => order.status === 'delivered')
    .sort((a, b) => b.updatedAt - a.updatedAt);
  let stage: RouteStage = 'idle';
  if (job) {
    const atDoor = job.delivery?.issue || (job.delivery?.attempt ?? 1) > 1;
    stage = job.status === 'claimed' ? 'pickup' : atDoor ? 'door' : 'transit';
  } else if (offers.length === 1) stage = 'offer';
  else if (offers.length === 0 && history.length && releasedId === undefined) stage = 'complete';

  const route = stage === 'idle' ? undefined : (job ?? offers[0] ?? history[0]);
  const map = <CourierMap stage={stage} address={route?.address} />;
  return (
    <View style={styles.workspace}>
      {wide && <View style={{ flex: 1 }}>{map}</View>}
      <ScrollView
        key={job ? job.id + job.status : 'available'}
        contentContainerStyle={{ flexGrow: 1 }}
        style={wide ? { width: Math.min(460, width * 0.46), flexGrow: 0 } : { flex: 1 }}
        showsVerticalScrollIndicator={false}
      >
        {!wide && (
          <View
            style={{
              flexGrow: 1,
              minHeight:
                height < 540
                  ? Math.max(144, height * 0.4)
                  : Math.max(width * 0.56, Math.min(height * 0.3, 320)),
            }}
          >
            {map}
          </View>
        )}
        <View style={[styles.panel, wide && styles.rail, { paddingBottom: Math.max(bottom, 18) }]}>
          {job ? (
            <ActiveJob order={job} busy={busy} send={dispatch} />
          ) : (
            <>
              {offers.length ? (
                <>
                  <Text accessibilityRole="header" style={styles.title}>
                    Available pickups
                  </Text>
                  {releasedId !== undefined && (
                    <Text style={s.body}>
                      You released order #{releasedId}. Another courier can pick it up.
                    </Text>
                  )}
                  {offers.map((order) => (
                    <Offer key={order.id} order={order} busy={busy} send={dispatch} />
                  ))}
                </>
              ) : (
                <Ready history={history} releasedId={releasedId} />
              )}
              <Recent history={history} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { flex: 1, flexDirection: 'row', backgroundColor: colors.surface },
  panel: {
    paddingHorizontal: 22,
    paddingTop: 22,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -26,
    gap: 20,
  },
  rail: { paddingHorizontal: 28, paddingTop: 32, borderRadius: 0, marginTop: 0 },
  title: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 31,
    letterSpacing: -1.35,
    lineHeight: 37,
  },
  meta: { fontFamily: fonts.medium, fontSize: 14, letterSpacing: -0.2, color: colors.muted },
  section: {
    gap: 12,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  stop: {
    width: 33,
    height: 33,
    borderRadius: 17,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: {
    position: 'absolute',
    left: 15,
    width: 3,
    backgroundColor: colors.line,
    top: 18,
    bottom: 18,
  },
  address: { flex: 1, gap: 1 },
  item: { fontFamily: fonts.bold, color: colors.ink, fontSize: 16, letterSpacing: -0.4 },
  photo: { width: 42, height: 38, borderRadius: 10, backgroundColor: colors.soft },
  quantity: {
    minWidth: 30,
    paddingVertical: 4,
    paddingHorizontal: 6,
    textAlign: 'center',
    backgroundColor: colors.soft,
    color: colors.ink,
    borderRadius: 9,
    overflow: 'hidden',
    fontFamily: fonts.bold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  message: { borderRadius: 18, padding: 16, gap: 8 },
  cancel: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
