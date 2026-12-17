import { Text, View, useWindowDimensions } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import type { Order } from '../../domain/model';
import { useSession } from '../../data/session';
import { Button, colors } from '../../ui/theme';
import { s } from './common';

export function DeliveryHelp({ order, description }: { order: Order; description: string }) {
  const { busy, send } = useSession();
  const { height } = useWindowDimensions();
  const { status, delivery } = order;
  const { issue, reply, releases, attempt = 1 } = delivery ?? {};
  const guest = order.group?.host === false;

  if (!issue || status !== 'pickedUp') {
    let notice;
    if (status === 'ready' && releases) notice = 'Finding another courier';
    if (status === 'claimed' && releases) notice = 'Pickup reassigned';
    if (status === 'pickedUp' && attempt > 1) notice = 'Trying again';
    if (!notice) return <Text style={[s.hint, { textAlign: 'center' }]}>{description}</Text>;
    return (
      <Text
        accessibilityLiveRegion="polite"
        style={[s.strong, { textAlign: 'center', color: colors.green }]}
      >
        {notice}
      </Text>
    );
  }

  if (reply) {
    const message =
      reply === 'meetOutside'
        ? guest
          ? 'The host will meet the courier outside.'
          : 'Meet the courier outside the building.'
        : 'The courier has been asked to try the door again.';
    return (
      <View accessibilityLiveRegion="polite" style={{ gap: 6, alignItems: 'center' }}>
        <View style={s.row}>
          <CircleCheck size={17} color={colors.green} />
          <Text style={[s.strong, { color: colors.green }]}>
            {guest ? 'Host replied' : 'Reply sent'}
          </Text>
        </View>
        <Text style={[s.hint, { textAlign: 'center' }]}>{message}</Text>
      </View>
    );
  }

  return (
    <View accessibilityLiveRegion="polite" style={{ width: '100%', gap: 5 }}>
      <Text style={[s.strong, { textAlign: 'center' }]}>
        {issue === 'noAccess' ? 'The courier can’t get in' : 'No answer at the door'}
      </Text>
      {guest || height >= 540 ? (
        <Text style={[s.hint, { textAlign: 'center' }]}>
          {guest ? 'Waiting for the host to reply.' : 'Tell the courier what to do next.'}
        </Text>
      ) : null}
      {!guest ? (
        <View style={{ gap: 9, marginTop: 11 }}>
          <Button
            label="Meet outside"
            disabled={busy}
            tone="ink"
            onPress={() =>
              void send({ type: 'reply', orderId: order.id, reply: 'meetOutside', attempt })
            }
          />
          <Button
            label="Try again"
            disabled={busy}
            tone="soft"
            onPress={() =>
              void send({ type: 'reply', orderId: order.id, reply: 'tryAgain', attempt })
            }
          />
        </View>
      ) : null}
    </View>
  );
}
