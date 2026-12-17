import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { WalletCards, ChevronDown } from 'lucide-react-native';
import { dish, money, type Order, type Share, type ShareLine } from '../../domain/model';
import { useSession } from '../../data/session';
import { Button, colors } from '../../ui/theme';
import { Sheet } from '../../ui/sheet';
import { s } from './common';

export function Payment({ order, share }: { order: Order; share: Share }) {
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState<ShareLine>();
  const { busy, send } = useSession();
  const close = () => setMissing(undefined);
  const pending = share.lines.some((line) => line.state === 'reported');
  const net = share.total - share.refunded;
  const delivered = order.status === 'delivered';
  const canReport = delivered && share.lines.some((line) => !line.state);
  async function report(line: ShareLine) {
    close();
    await send({ type: 'reportMissing', orderId: order.id, itemId: line.itemId });
  }
  return (
    <View
      style={{
        backgroundColor: colors.paper,
        borderRadius: 16,
        paddingHorizontal: 14,
        gap: 10,
        paddingVertical: 10,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Your payment"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={[s.row, { minHeight: 42, gap: 8 }]}
      >
        <WalletCards color={colors.green} size={20} />
        <View style={{ flex: 1 }}>
          <Text style={s.strong}>Your share</Text>
          <Text style={s.hint}>Test payment</Text>
        </View>
        <Text style={[s.name, { color: colors.green }]}>{money(net)}</Text>
        <ChevronDown
          size={16}
          color={colors.green}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {pending ? (
        <Text accessibilityLiveRegion="polite" style={[s.strong, { color: '#794609' }]}>
          Waiting for kitchen review
        </Text>
      ) : null}
      {share.refunded > 0 ? (
        <Text accessibilityLiveRegion="polite" style={[s.strong, { color: colors.green }]}>
          {money(share.refunded)} refunded to you
        </Text>
      ) : null}
      {open ? (
        <View style={[s.rule, { gap: 14 }]}>
          <Text style={s.hint}>{share.name} · Tax included</Text>
          {share.lines.map((line) => (
            <View key={line.itemId} style={{ gap: 5 }}>
              <View style={s.between}>
                <Text style={[s.strong, { flex: 1 }]}>
                  {line.quantity} × {dish(line.itemId).name}
                </Text>
                <Text style={s.strong}>{money(line.amount)}</Text>
              </View>
              {line.state ? (
                <Text style={s.hint}>
                  {line.state === 'reported' ? 'Reported missing' : 'Refunded'}
                </Text>
              ) : delivered ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Report missing ' + dish(line.itemId).name}
                  disabled={busy}
                  onPress={() => setMissing(line)}
                  style={{ justifyContent: 'center', minHeight: 44 }}
                >
                  <Text style={[s.strong, { color: colors.red }]}>Report missing</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
          {share.delivery > 0 ? (
            <View style={s.between}>
              <Text style={[s.hint, { flex: 1 }]}>Delivery incl. tax &amp; rounding</Text>
              <Text style={s.strong}>{money(share.delivery)}</Text>
            </View>
          ) : null}
          {share.refunded > 0 ? (
            <View style={s.between}>
              <Text style={s.hint}>Original share</Text>
              <Text style={s.strong}>{money(share.total)}</Text>
            </View>
          ) : null}
        </View>
      ) : canReport ? (
        <Pressable
          accessibilityRole="button"
          style={{ minHeight: 42, justifyContent: 'center' }}
          onPress={() => setOpen(true)}
        >
          <Text style={[s.strong, { color: colors.green }]}>Missing an item?</Text>
        </Pressable>
      ) : null}
      {missing ? (
        <Sheet title="Report missing items?" close={close}>
          <Text style={s.name}>
            {missing.quantity} × {dish(missing.itemId).name}
          </Text>
          <Text style={s.hint}>
            Ask the kitchen to refund {money(missing.amount)} for this entire line on your test
            receipt. Other guests keep their items.
          </Text>
          <Button
            label="Send report"
            disabled={busy}
            tone="green"
            onPress={() => void report(missing)}
          />
          <Button label="Go back" tone="soft" onPress={close} />
        </Sheet>
      ) : null}
    </View>
  );
}
