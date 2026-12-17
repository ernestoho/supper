import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { CreditCard, CircleCheck, Clock3, ChevronRight } from 'lucide-react-native';
import { dish, money, type Order, type Share, type ShareLine } from '../../domain/model';
import { useSession } from '../../data/session';
import { Button, colors, feedback } from '../../ui/theme';
import { Sheet } from '../../ui/sheet';
import { s } from './common';
import { ReceiptRow, ItemRow, r } from './receipt-row';

export function Payment({ order, share }: { order: Order; share: Share }) {
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState<ShareLine>();
  const { busy, send, message } = useSession();
  const close = () => setMissing(undefined);
  const pending = share.lines.some((line) => line.state === 'reported');
  const net = share.total - share.refunded;
  const delivered = order.status === 'delivered';
  const canReport = delivered && share.lines.some((line) => !line.state);
  async function report(line: ShareLine) {
    if (await send({ type: 'reportMissing', orderId: order.id, itemId: line.itemId })) close();
  }
  return (
    <View style={r.section}>
      <ReceiptRow
        icon={CreditCard}
        title="Your share"
        subtitle="Test payment"
        amount={net}
        label="Your payment"
        open={open}
        toggle={() => setOpen(!open)}
      />
      {pending ? (
        <View style={[s.row, { paddingBottom: 13 }]}>
          <Clock3 size={17} color={colors.muted} />
          <Text accessibilityLiveRegion="polite" style={[r.item, { flex: 1 }]}>
            Waiting for kitchen review
          </Text>
        </View>
      ) : null}
      {share.refunded > 0 ? (
        <View style={[s.row, { paddingBottom: 13 }]}>
          <CircleCheck size={18} color={colors.green} />
          <Text accessibilityLiveRegion="polite" style={[r.item, { flex: 1, color: colors.green }]}>
            {money(share.refunded)} refunded to you
          </Text>
        </View>
      ) : null}
      {open ? (
        <View style={[r.divider, r.details]}>
          <Text style={r.meta}>{share.name} · Tax included</Text>
          {share.lines.map((line) => (
            <ItemRow key={line.itemId} line={line} amount={line.amount}>
              {line.state ? (
                <Text
                  style={[
                    r.meta,
                    {
                      color: line.state === 'refunded' ? colors.green : colors.muted,
                      marginTop: 3,
                    },
                  ]}
                >
                  {line.state === 'reported' ? 'Reported missing' : 'Refunded'}
                </Text>
              ) : delivered ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Report missing ' + dish(line.itemId).name}
                  disabled={busy}
                  onPress={() => {
                    feedback();
                    setMissing(line);
                  }}
                  style={({ pressed }) => ({
                    minHeight: 44,
                    justifyContent: 'center',
                    alignSelf: 'flex-start',
                    opacity: busy || pressed ? 0.5 : 1,
                  })}
                >
                  <Text style={r.link}>Report missing</Text>
                </Pressable>
              ) : null}
            </ItemRow>
          ))}
          {share.delivery > 0 ? (
            <View style={s.between}>
              <Text style={[r.meta, { flex: 1 }]}>Delivery incl. tax &amp; rounding</Text>
              <Text style={r.item}>{money(share.delivery)}</Text>
            </View>
          ) : null}
          {share.refunded > 0 ? (
            <View style={[s.between, r.divider, { paddingTop: 14 }]}>
              <Text style={r.meta}>Original share</Text>
              <Text style={r.meta}>{money(share.total)}</Text>
            </View>
          ) : null}
        </View>
      ) : canReport ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            feedback();
            setOpen(true);
          }}
          style={({ pressed }) => [
            s.between,
            r.divider,
            { minHeight: 50, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Text style={[r.item, { flex: 1 }]}>Missing an item?</Text>
          <ChevronRight color={colors.muted} size={16} />
        </Pressable>
      ) : null}
      {missing ? (
        <Sheet title="Request refund?" close={close}>
          <ItemRow line={missing} amount={missing.amount} />
          <Text style={s.hint}>
            Report {missing.quantity > 1 ? 'all ' + missing.quantity + ' items' : 'this item'}{' '}
            missing to the kitchen. The refund includes tax and only applies to your test payment.
          </Text>
          {message ? (
            <Text accessibilityRole="alert" style={r.link}>
              {message}
            </Text>
          ) : null}
          <Button
            label="Send report"
            disabled={busy}
            tone="ink"
            onPress={() => void report(missing)}
          />
          <Button label="Go back" tone="soft" onPress={close} />
        </Sheet>
      ) : null}
    </View>
  );
}
