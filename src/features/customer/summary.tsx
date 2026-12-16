import { Image, ScrollView, View, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors as c, fonts as f, Button } from '../../ui/theme';
import { photos } from '../../ui/photos';
import { dish, money, price } from '../../domain/model';
import { useBag } from '../../data/bag';
import { useSession } from '../../data/session';
import { SharedBag } from './group';
import { Destination, Stepper, Receipt, s } from './common';

export function Summary() {
  const { lines, requestId, address, clear, change } = useBag();
  const { state, send, busy } = useSession();
  const totals = price(lines);
  const unavailable = lines.some((l) => state.soldOut.includes(l.itemId));
  async function place() {
    if (await send({ type: 'place', address, lines, requestId })) {
      clear();
      router.replace('/orders');
    }
  }
  return (
    <>
      {lines.map(({ itemId, quantity }) => (
        <View key={itemId} style={{ gap: 10 }}>
          <View style={s.row}>
            <Image
              style={{ height: 48, width: 48, borderRadius: 12, marginRight: 5 }}
              source={photos[itemId]}
            />
            <Text style={[s.strong, { flex: 1 }]}>{dish(itemId).name}</Text>
            <Text style={s.strong}>{money(dish(itemId).price * quantity)}</Text>
          </View>
          <View style={s.between}>
            {state.soldOut.includes(itemId) ? (
              <Text style={s.sold}>Sold out</Text>
            ) : (
              <Stepper item={dish(itemId)} />
            )}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              hitSlop={6}
              onPress={() => change(itemId, -quantity)}
              style={{ paddingVertical: 10 }}
            >
              <Text style={{ fontFamily: f.bold, fontSize: 14, color: c.red }}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ))}
      <View style={s.rule}>
        <Receipt totals={totals} />
      </View>
      {unavailable ? (
        <Text accessibilityRole="alert" style={[s.hint, { color: c.red }]}>
          Remove sold-out items to place your order.
        </Text>
      ) : null}
      <Pressable
        disabled={busy || unavailable}
        accessibilityState={{ disabled: busy || unavailable }}
        accessibilityLabel="Place order"
        accessibilityRole="button"
        onPress={place}
        style={({ pressed }) => [
          s.between,
          {
            backgroundColor: c.red,
            paddingHorizontal: 16,
            paddingVertical: 16,
            borderRadius: 17,
            opacity: busy || unavailable ? 0.45 : pressed ? 0.8 : 1,
          },
        ]}
      >
        <Text style={[s.strong, { color: c.white }]}>Place order</Text>
        <Text style={[s.strong, { color: c.white }]}>{money(totals.total)}</Text>
      </Pressable>
      <Text style={[s.hint, { textAlign: 'center', fontSize: 13 }]}>
        Test order · No payment collected
      </Text>
    </>
  );
}

export function Bag() {
  const { lines } = useBag();
  const {
    state: { group },
  } = useSession();
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottom + 20 }}>
      <View style={s.block}>
        <Text style={s.title}>{group ? 'Group bag' : 'Your bag'}</Text>
        {group ? (
          <View style={s.paper}>
            <SharedBag group={group} />
          </View>
        ) : lines.length ? (
          <>
            <Destination />
            <View style={s.paper}>
              <Summary />
            </View>
          </>
        ) : (
          <>
            <Text style={s.hint}>Your bag is empty.</Text>
            <Button label="Browse menu" onPress={() => router.replace('/')} />
          </>
        )}
      </View>
    </ScrollView>
  );
}
