import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CircleCheck, ReceiptText } from 'lucide-react-native';
import { dish, money, type Order, type ShareLine } from '../../domain/model';
import { Sheet } from '../../ui/sheet';
import { Button, colors } from '../../ui/theme';
import { s, type Props } from './shared';

type Claim = { orderId: number; name: string; line: ShareLine };

function Review({ claim, busy, send }: Pick<Props, 'busy' | 'send'> & { claim: Claim }) {
  const [confirm, setConfirm] = useState(false);
  const { orderId, name, line } = claim;
  const amount = money(line.amount);
  const close = () => setConfirm(false);
  const item = line.quantity + ' × ' + dish(line.itemId).name;
  return (
    <View style={styles.review}>
      <View style={[s.row, { gap: 8 }]}>
        <ReceiptText size={20} color={colors.red} />
        <Text style={[s.item, { flex: 1 }]}>{name}</Text>
        <Text style={s.item}>{amount}</Text>
      </View>
      <Text style={[s.body, { color: colors.ink }]}>{item}</Text>
      <Button label="Review refund" disabled={busy} onPress={() => setConfirm(true)} />
      {confirm ? (
        <Sheet title={'Refund ' + amount + '?'} close={close}>
          <Text style={s.item}>{item}</Text>
          <Text style={s.body}>
            Credit {name}’s test payment for order #{orderId}, including tax. Other payments stay
            the same.
          </Text>
          <Button
            label="Confirm refund"
            tone="green"
            disabled={busy}
            onPress={() => void send({ type: 'refund', orderId, name, itemId: line.itemId })}
          />
          <Button label="Go back" disabled={busy} tone="soft" onPress={close} />
        </Sheet>
      ) : null}
    </View>
  );
}

export function pendingClaims(order: Order) {
  return (order.shares ?? []).flatMap((share) =>
    share.lines
      .filter((line) => line.state === 'reported')
      .map((line) => ({ orderId: order.id, name: share.name, line })),
  );
}

export function Refunds({ order, busy, send }: Pick<Props, 'busy' | 'send'> & { order: Order }) {
  return (
    <>
      {pendingClaims(order).map((claim) => (
        <Review
          key={JSON.stringify([claim.orderId, claim.name, claim.line.itemId])}
          claim={claim}
          busy={busy}
          send={send}
        />
      ))}
      {order.shares
        ?.filter((share) => share.refunded > 0)
        .map((share) => (
          <View style={[s.row, styles.credit]} key={share.name}>
            <CircleCheck size={20} color={colors.green} />
            <Text style={[s.label, { flex: 1, color: colors.green }]}>
              {share.name} · {money(share.refunded)} refunded
            </Text>
          </View>
        ))}
    </>
  );
}

const styles = StyleSheet.create({
  review: { padding: 16, backgroundColor: colors.tint, gap: 12, borderRadius: 18 },
  credit: { padding: 12, backgroundColor: colors.sage, borderRadius: 16 },
});
