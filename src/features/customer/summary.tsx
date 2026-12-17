import { View, Pressable, Text, StyleSheet, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { colors as c, Button } from '../../ui/theme';
import { Header, backToMenu } from '../../ui/navigation';
import { photos } from '../../ui/photos';
import { dish, money, price } from '../../domain/model';
import { useBag } from '../../data/bag';
import { useSession } from '../../data/session';
import { SharedBag } from './group';
import { Destination, Stepper, Receipt, s } from './common';
import { Frankie } from './frankie';
import { Checkout } from './checkout';

export function Summary({ page = false }: { page?: boolean }) {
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
    <Checkout
      page={page}
      actions={
        <>
          {unavailable ? (
            <Text
              accessibilityRole="alert"
              style={[s.strong, { color: c.red, textAlign: 'center' }]}
            >
              Remove sold-out items to place your order.
            </Text>
          ) : null}
          <Button
            label="Place order"
            detail={money(totals.total)}
            tone="red"
            onPress={place}
            disabled={busy || unavailable}
          />
        </>
      }
    >
      {page ? (
        <View style={[s.paper, s.between, local.address]}>
          <Destination full />
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text style={s.hint}>Arrival</Text>
            <Text style={s.strong}>25–35 min</Text>
          </View>
        </View>
      ) : null}
      <View style={s.paper}>
        <View style={s.row}>
          <Frankie size={38} />
          <Text style={[s.name, { flex: 1 }]}>Frankie’s</Text>
          {page ? (
            <Pressable style={local.more} onPress={backToMenu} accessibilityRole="button">
              <Text style={[s.strong, { color: c.red }]}>Add items</Text>
            </Pressable>
          ) : null}
        </View>
        {lines.map(({ itemId, quantity }) => (
          <View key={itemId} style={[s.rule, local.item]}>
            <Image source={photos[itemId]} style={local.thumb} />
            <View style={{ flex: 1, gap: 10 }}>
              <View style={[s.between, { alignItems: 'flex-start' }]}>
                <Text style={[s.strong, { flex: 1 }]}>{dish(itemId).name}</Text>
                <Text style={s.strong}>{money(dish(itemId).price * quantity)}</Text>
              </View>
              <View style={[s.between, { flexWrap: 'wrap', gap: 5 }]}>
                {state.soldOut.includes(itemId) ? (
                  <Text style={s.sold}>Sold out</Text>
                ) : (
                  <Stepper item={dish(itemId)} />
                )}
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  hitSlop={5}
                  onPress={() => change(itemId, -quantity)}
                  style={local.more}
                >
                  <Text style={[s.hint, { fontSize: 13 }]}>Remove</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}
      </View>
      <View style={s.paper}>
        <Receipt totals={totals} />
      </View>
    </Checkout>
  );
}

export function Bag() {
  const { lines } = useBag();
  const {
    state: { group },
  } = useSession();
  return (
    <>
      <Header title={group ? 'Group bag' : 'Your bag'} />
      {group ? (
        <SharedBag group={group} page />
      ) : lines.length ? (
        <Summary page />
      ) : (
        <ScrollView contentContainerStyle={local.empty}>
          <View style={local.center}>
            <Frankie size={106} />
            <Text style={s.title}>Your bag is empty</Text>
            <Text style={[s.hint, { textAlign: 'center' }]}>
              Pick something from Frankie’s to get started.
            </Text>
          </View>
          <Button label="Browse menu" onPress={backToMenu} />
        </ScrollView>
      )}
    </>
  );
}
const local = StyleSheet.create({
  address: { flexWrap: 'wrap', paddingVertical: 13 },
  item: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumb: { width: 62, height: 68, borderRadius: 15, borderCurve: 'continuous' },
  more: { minHeight: 38, justifyContent: 'center' },
  empty: {
    flexGrow: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    padding: 24,
    width: '100%',
    maxWidth: 460,
    gap: 30,
  },
  center: { alignItems: 'center', gap: 10 },
});
