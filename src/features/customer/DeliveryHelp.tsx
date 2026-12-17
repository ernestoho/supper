import { Text, View } from 'react-native';
import { Bike, MessageCircle, MessageCircleCheck } from 'lucide-react-native';
import type { Order } from '../../domain/model';
import { useSession } from '../../data/session';
import { Button, colors } from '../../ui/theme';
import { s } from './common';

export function DeliveryHelp({ order }: { order: Order }) {
  const { busy, send } = useSession();
  const { status, delivery } = order;
  if (!delivery) return null;
  const { issue, reply, releases, attempt = 1 } = delivery;
  const guest = order.group?.host === false;

  if (status === 'pickedUp' && issue) {
    const Icon = reply ? MessageCircleCheck : MessageCircle;
    const problem = issue === 'noAccess' ? 'The courier can’t get in' : 'No answer at the door';
    const sent = guest ? 'Host replied' : 'Reply sent';
    let message = guest ? 'Waiting for the host to reply.' : 'Tell the courier what to do next.';
    if (reply === 'meetOutside') {
      message = guest
        ? 'The host will meet the courier outside.'
        : 'Meet the courier outside the building.';
    } else if (reply === 'tryAgain') {
      message = 'The courier has been asked to try the door again.';
    }
    return (
      <View style={{ gap: 12 }}>
        <View
          accessibilityLiveRegion="polite"
          style={{
            padding: 14,
            gap: 6,
            borderRadius: 14,
            backgroundColor: reply ? colors.sage : '#FFE9BD',
          }}
        >
          <View style={[s.row, { gap: 9 }]}>
            <Icon color={reply ? colors.green : '#794609'} size={21} />
            <Text style={[s.strong, { flex: 1 }]}>{reply ? sent : problem}</Text>
          </View>
          <Text style={[s.hint, { color: colors.ink }]}>{message}</Text>
        </View>
        {!guest && !reply ? (
          <>
            <Button
              label="Meet outside"
              disabled={busy}
              tone="green"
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
          </>
        ) : null}
      </View>
    );
  }

  let notice;
  if (status === 'ready' && releases) notice = 'Finding another courier';
  if (status === 'claimed' && releases) notice = 'Pickup reassigned';
  if (status === 'pickedUp' && attempt > 1) notice = 'Trying again';
  if (!notice) return null;
  return (
    <View style={[s.row, { padding: 12, borderRadius: 14, backgroundColor: colors.sage }]}>
      <Bike color={colors.green} size={20} />
      <Text accessibilityLiveRegion="polite" style={[s.strong, { flex: 1, color: colors.green }]}>
        {notice}
      </Text>
    </View>
  );
}
