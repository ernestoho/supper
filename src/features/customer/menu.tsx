import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bike, ChevronRight, Clock3, ShoppingBag } from 'lucide-react-native';
import { colors as c, fonts as f } from '../../ui/theme';
import { photos } from '../../ui/photos';
import { combinedLines, menu, money, price, restaurant, type Dish } from '../../domain/model';
import { useBag } from '../../data/bag';
import { useSession } from '../../data/session';
import { Destination, Stepper, s } from './common';
import { Invite, GroupBanner, SharedBag } from './group';
import { Summary } from './summary';
import { labels } from './orders';

const categories = ['All', ...new Set(menu.map((d) => d.category))];

function DishRow({ item }: { item: Dish }) {
  const { state } = useSession();
  const sold = state.soldOut.includes(item.id);
  const compact = useWindowDimensions().width < 365;
  return (
    <View style={[local.dish, { gap: compact ? 10 : 20 }]}>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={s.name}>{item.name}</Text>
        <Text style={s.hint}>{item.description}</Text>
        <Text style={[s.strong, { marginTop: 4, color: sold ? c.red : c.ink }]}>
          {sold ? 'Sold out' : money(item.price)}
        </Text>
      </View>
      <View style={{ width: compact ? 98 : 116, alignItems: 'flex-end', marginBottom: 6 }}>
        <Image
          source={photos[item.id]}
          style={{
            width: '100%',
            height: compact ? 94 : 110,
            borderRadius: 19,
            backgroundColor: c.line,
            opacity: sold ? 0.55 : 1,
          }}
        />
        <View style={{ position: 'absolute', bottom: -9, right: -4 }}>
          <Stepper item={item} />
        </View>
      </View>
    </View>
  );
}

export function Menu() {
  const [category, select] = useState('All');
  const bag = useBag();
  const { state } = useSession();
  const { group } = state;
  const lines = group ? combinedLines(group.members) : bag.lines;
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const inset = width >= 650 ? 0 : -20;
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const current = state.orders.find((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[local.wrap, { paddingTop: wide ? 14 : 0 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Destination />
            <View style={{ marginHorizontal: inset }}>
              <Image
                style={{
                  width: '100%',
                  height: Math.min(width * 0.47, wide ? 274 : 290),
                  borderRadius: inset ? 0 : 25,
                  backgroundColor: c.line,
                }}
                source={photos.hero}
                accessibilityLabel="Fresh basil and tomato pizza at Frankie's"
              />
            </View>
            <View style={{ gap: 7, paddingTop: 19, paddingBottom: 21 }}>
              <Text style={local.kicker}>OSSINGTON · TORONTO</Text>
              <View style={[s.between, { flexWrap: 'wrap', gap: 6 }]}>
                <Text style={[local.heading, width < 378 && { fontSize: 33 }]}>
                  {restaurant.name}
                </Text>
                {!group ? <Invite /> : null}
              </View>
              <View style={[s.row, { gap: 15, flexWrap: 'wrap' }]}>
                <View style={s.row}>
                  <Clock3 size={17} color={c.muted} />
                  <Text style={s.hint}>25–35 min</Text>
                </View>
                <View style={s.row}>
                  <Bike size={19} color={c.muted} />
                  <Text style={s.hint}>$2.99 delivery</Text>
                </View>
              </View>
            </View>
            {group && !wide ? (
              <View style={{ marginBottom: 12 }}>
                <GroupBanner group={group} />
              </View>
            ) : null}
            {current ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/orders')}
                style={[s.between, local.notice]}
              >
                <Text style={[s.strong, { color: c.green, flexShrink: 1 }]}>
                  Order #{current.id} ·{' '}
                  {current.delivery?.issue ? 'Delivery paused' : labels[current.status]}
                </Text>
                <ChevronRight size={18} color={c.green} />
              </Pressable>
            ) : null}
            <View
              style={{
                flexDirection: 'row',
                gap: width < 365 ? 4 : 6,
                flexWrap: 'wrap',
                paddingBottom: 4,
              }}
            >
              {categories.map((name) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: category === name }}
                  key={name}
                  onPress={() => select(name)}
                  style={[
                    local.pill,
                    { paddingHorizontal: width < 365 ? 7 : width < 420 ? 11 : 16 },
                    category === name && { backgroundColor: c.ink, borderColor: c.ink },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: f.bold,
                      fontSize: width < 365 ? 12 : 14,
                      color: category === name ? c.paper : c.ink,
                    }}
                  >
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
            {menu
              .filter((item) => category === 'All' || item.category === category)
              .map((item) => (
                <DishRow item={item} key={item.id} />
              ))}
          </View>
          {wide ? (
            <View style={{ width: 342, paddingTop: 44 }}>
              <View style={s.paper}>
                <View style={s.between}>
                  <Text style={[s.title, { fontSize: 27 }]}>
                    {group ? 'Group bag' : 'Your bag'}
                  </Text>
                  <ShoppingBag color={c.ink} size={22} />
                </View>
                {group ? (
                  <SharedBag group={group} />
                ) : count ? (
                  <Summary />
                ) : (
                  <Text style={s.hint}>Add something from Frankie’s to get started.</Text>
                )}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>
      {(count > 0 || group) && !wide ? (
        <View
          style={{
            paddingHorizontal: 18,
            paddingTop: 12,
            paddingBottom: Math.max(bottom, 14),
            borderTopWidth: 1,
            borderColor: c.line,
          }}
        >
          <Pressable
            onPress={() => router.push('/bag')}
            accessibilityLabel="View bag"
            accessibilityRole="button"
            style={({ pressed }) => [s.between, local.cta, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={[s.row, { gap: 10 }]}>
              <ShoppingBag size={21} color={c.white} />
              <Text style={local.ctaText}>
                {group ? 'Group bag' : 'View bag'} · {count}
              </Text>
            </View>
            <Text style={local.ctaText}>{bag.locked ? 'Ready' : money(price(lines).subtotal)}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
const local = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: 42,
    width: '100%',
    maxWidth: 1152,
    paddingHorizontal: 20,
    alignSelf: 'center',
  },
  heading: { fontSize: 42, lineHeight: 47, fontFamily: f.serif, letterSpacing: -2, color: c.ink },
  kicker: { fontSize: 11, letterSpacing: 1.7, fontFamily: f.black, color: c.red },
  pill: {
    paddingHorizontal: 16,
    minHeight: 39,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.line,
    justifyContent: 'center',
  },
  dish: {
    flexDirection: 'row',
    paddingVertical: 21,
    alignItems: 'center',
    borderBottomColor: c.line,
    borderBottomWidth: 1,
  },
  cta: { backgroundColor: c.red, paddingHorizontal: 20, borderRadius: 19, minHeight: 56 },
  ctaText: { fontFamily: f.bold, color: c.white, fontSize: 17 },
  notice: { backgroundColor: c.sage, padding: 14, borderRadius: 16, marginBottom: 16 },
});
