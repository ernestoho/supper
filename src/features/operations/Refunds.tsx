import { useState } from 'react';
import { Text, View } from 'react-native';
import { ReceiptText } from 'lucide-react-native';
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
    <View style={[s.sheet, { gap: 12, maxWidth: 520 }]}>
      <View style={s.row}>
        <ReceiptText size={20} color={colors.red} />
        <Text style={[s.eyebrow, { color: colors.red }]}>Missing item · #{orderId}</Text>
      </View>
      <Text style={s.smallTitle}>{name}</Text>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text style={[s.item, { flex: 1 }]}>{item}</Text>
        <Text style={s.item}>{amount}</Text>
      </View>
      <Button label="Review refund" tone="green" disabled={busy} onPress={() => setConfirm(true)} />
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
            onPress={() => {
              close();
              void send({ type: 'refund', orderId, name, itemId: line.itemId });
            }}
          />
          <Button label="Go back" tone="soft" onPress={close} />
        </Sheet>
      ) : null}
    </View>
  );
}

export function pendingClaims(orders: Order[]) {
  return orders.flatMap((order) =>
    (order.shares ?? []).flatMap((share) =>
      share.lines
        .filter((line) => line.state === 'reported')
        .map((line) => ({ orderId: order.id, name: share.name, line })),
    ),
  );
}
export function Refunds({
  claims,
  busy,
  send,
}: Pick<Props, 'busy' | 'send'> & { claims: Claim[] }) {
  if (!claims.length) return null;
  return (
    <View style={{ gap: 12 }}>
      {claims.map((claim) => (
        <Review
          key={JSON.stringify([claim.orderId, claim.name, claim.line.itemId])}
          claim={claim}
          busy={busy}
          send={send}
        />
      ))}
    </View>
  );
}
