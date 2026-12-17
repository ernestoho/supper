import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bike, ChevronRight, Clock3, ShoppingBag } from 'lucide-react-native';
import { Button, colors as c, fonts as f, feedback, shadows } from '../../ui/theme';
import { Header, barHeight } from '../../ui/navigation';
import { Sheet } from '../../ui/sheet';
import { photos } from '../../ui/photos';
import { combinedLines, menu, money, price, restaurant, type Dish } from '../../domain/model';
import { useBag } from '../../data/bag';
import { useSession } from '../../data/session';
import { Counter, Destination, Stepper, s } from './common';
import { Invite, GroupBanner, SharedBag } from './group';
import { Summary } from './summary';
import { labels } from './orders';
import { Frankie } from './frankie';

const categories = ['All', ...new Set(menu.map((d) => d.category))];

function DishDetail({ item, close }: { item: Dish; close: () => void }) {
  const [quantity, setQuantity] = useState(1);
  const { lines, change, locked } = useBag();
  const { state, busy, message } = useSession();
  const max = 99 - (lines.find((l) => l.itemId === item.id)?.quantity ?? 0);
  const unavailable = state.soldOut.includes(item.id);
  const reason = unavailable
    ? 'Sold out'
    : locked
      ? 'Edit your items in the group bag to make changes.'
      : !max
        ? 'You have the maximum quantity.'
        : null;
  return (
    <Sheet title={item.name} close={close}>
      <Image source={photos[item.id]} style={m.detail} contentFit="cover" />
      <Text style={[s.hint, { fontSize: 16, color: c.ink, lineHeight: 23 }]}>
        {item.description}
      </Text>
      {reason ? (
        <Text style={s.strong}>{reason}</Text>
      ) : (
        <>
          <View style={s.between}>
            <Text style={s.name}>{money(item.price)}</Text>
            <Counter
              item={item}
              quantity={quantity}
              min={1}
              max={max}
              disabled={busy}
              change={(delta) => setQuantity((q) => q + delta)}
            />
          </View>
          {message ? (
            <Text accessibilityRole="alert" style={s.hint}>
              {message}
            </Text>
          ) : null}
          <Button
            label="Add to bag"
            detail={money(quantity * item.price)}
            tone="red"
            disabled={busy || quantity > max}
            onPress={async () => {
              if (await change(item.id, quantity)) close();
            }}
          />
        </>
      )}
    </Sheet>
  );
}

function DishRow({ item, open }: { item: Dish; open: () => void }) {
  const { state } = useSession();
  const sold = state.soldOut.includes(item.id);
  const { width } = useWindowDimensions();
  const compact = width < 365;
  const side = compact ? 104 : width >= 600 ? 148 : 122;
  return (
    <View style={m.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'View ' + item.name}
        onPress={open}
        style={({ pressed }) => [m.dish, { gap: compact ? 12 : 18 }, pressed && s.pressed]}
      >
        <View style={m.copy}>
          <Text style={[s.name, compact && { fontSize: 17 }]}>{item.name}</Text>
          <Text numberOfLines={3} style={[s.hint, { fontSize: compact ? 13 : 14, lineHeight: 19 }]}>
            {item.description}
          </Text>
          <Text style={[m.price, sold && { color: c.red }]}>
            {sold ? 'Sold out' : money(item.price)}
          </Text>
        </View>
        <Image
          source={photos[item.id]}
          style={[m.photo, { width: side, height: side * 0.94, opacity: sold ? 0.48 : 1 }]}
          contentFit="cover"
        />
      </Pressable>
      <View style={m.add}>
        <Stepper item={item} raised />
      </View>
    </View>
  );
}

function Restaurant({ compact }: { compact: boolean }) {
  const {
    state: { group },
  } = useSession();
  return (
    <View style={m.intro}>
      <View style={m.seal}>
        <Frankie size={compact ? 74 : 92} />
      </View>
      <Text style={[m.title, compact && { fontSize: 35 }]}>{restaurant.name}</Text>
      <Text style={m.location}>Pizzeria · Ossington, Toronto</Text>
      <View style={[s.row, { gap: 14, flexWrap: 'wrap', marginTop: 12 }]}>
        <View style={s.row}>
          <Clock3 size={16} color={c.ink} />
          <Text style={m.meta}>25–35 min</Text>
        </View>
        <View style={s.row}>
          <Bike size={18} color={c.ink} />
          <Text style={m.meta}>$2.99 delivery</Text>
        </View>
      </View>
      {!group ? (
        <View style={[s.between, { marginTop: 14, flexWrap: 'wrap', gap: 4 }]}>
          <Destination />
          <Invite />
        </View>
      ) : null}
    </View>
  );
}

export function Menu() {
  const [category, select] = useState('All');
  const [selected, show] = useState<Dish>();
  const [collapsed, collapse] = useState(false);
  const path = usePathname();
  const [scroll] = useState(() => new Animated.Value(0));
  const bag = useBag();
  const { state } = useSession();
  const { group } = state;
  const lines = group ? combinedLines(group.members) : bag.lines;
  const { top, bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const compact = width < 365;
  const gutter = compact ? 16 : 20;
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const current = state.orders.find((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const bagVisible = (count > 0 || !!group) && !wide;
  const hero = top + Math.min(345, Math.max(175, Math.min(width * 0.63, height * 0.36)));
  const edge = hero - top - barHeight - 28;
  const progress = scroll.interpolate({
    inputRange: [edge - 62, edge],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  return (
    <View style={m.screen}>
      {path === '/' ? <StatusBar style={collapsed ? 'dark' : 'light'} /> : null}
      <Header progress={progress} />
      <Animated.ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], {
          useNativeDriver: process.env.EXPO_OS !== 'web',
          listener: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
            const isCollapsed = event.nativeEvent.contentOffset.y > edge - 28;
            if (isCollapsed !== collapsed) collapse(isCollapsed);
          },
        })}
        contentContainerStyle={{ paddingBottom: bottom + (bagVisible ? 96 : 28) }}
      >
        <View style={{ height: hero }}>
          <Image
            source={photos.hero}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessibilityLabel="Fresh basil and tomato pizza at Frankie's"
          />
        </View>
        <View style={[m.wrap, { paddingHorizontal: gutter }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Restaurant compact={compact} />
            {group && !wide ? (
              <View style={{ marginTop: 16 }}>
                <GroupBanner group={group} />
              </View>
            ) : null}
            {current ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/orders')}
                style={[s.between, m.notice]}
              >
                <Text style={[s.strong, { color: c.green, flexShrink: 1 }]}>
                  Order #{current.id} ·{' '}
                  {current.delivery?.issue && !current.delivery.reply
                    ? 'Delivery paused'
                    : labels[current.status]}
                </Text>
                <ChevronRight size={18} color={c.green} />
              </Pressable>
            ) : null}
            <View style={m.categories}>
              {categories.map((name) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: category === name }}
                  key={name}
                  onPress={() => {
                    feedback();
                    select(name);
                  }}
                  style={[m.tab, category === name && m.selected]}
                >
                  <Text
                    style={[
                      m.tabText,
                      { fontSize: compact ? 14 : 16 },
                      category === name && { color: c.red },
                    ]}
                  >
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
            {menu
              .filter((item) => category === 'All' || item.category === category)
              .map((item) => (
                <DishRow item={item} key={item.id} open={() => show(item)} />
              ))}
          </View>
          {wide ? (
            <View style={m.sidebar}>
              <View style={s.between}>
                <Text style={[s.title, { fontSize: 26 }]}>{group ? 'Group bag' : 'Your bag'}</Text>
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
          ) : null}
        </View>
      </Animated.ScrollView>
      {selected ? <DishDetail item={selected} close={() => show(undefined)} /> : null}
      {bagVisible ? (
        <LinearGradient
          colors={['#FFFFFF00', c.surface, c.surface]}
          locations={[0, 0.55, 1]}
          style={[m.dock, { paddingBottom: Math.max(bottom, 16) }]}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={() => router.push('/bag')}
            accessibilityLabel="View bag"
            accessibilityRole="button"
            style={({ pressed }) => [s.between, m.cta, pressed && { opacity: 0.9 }]}
          >
            <View style={[s.row, { gap: 10 }]}>
              <View style={m.badge}>
                <Text style={[m.ctaText, { fontSize: 15 }]}>{count}</Text>
              </View>
              <Text style={m.ctaText}>{group ? 'Group bag' : 'View bag'}</Text>
            </View>
            <Text style={m.ctaText}>{bag.locked ? 'Ready' : money(price(lines).subtotal)}</Text>
          </Pressable>
        </LinearGradient>
      ) : null}
    </View>
  );
}
const m = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.surface },
  wrap: {
    marginTop: -25,
    paddingTop: 18,
    flexDirection: 'row',
    gap: 44,
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    backgroundColor: c.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  intro: { paddingBottom: 2 },
  title: {
    fontSize: 40,
    lineHeight: 47,
    fontFamily: f.black,
    letterSpacing: -2,
    color: c.ink,
    paddingRight: 74,
  },
  location: { fontFamily: f.medium, fontSize: 15, color: c.muted, letterSpacing: -0.25 },
  meta: { fontFamily: f.medium, fontSize: 14, letterSpacing: -0.15, color: c.ink },
  seal: { position: 'absolute', right: 0, top: -61 },
  categories: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: c.line,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  tab: {
    minHeight: 48,
    minWidth: 34,
    paddingHorizontal: 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  selected: { borderBottomColor: c.red },
  tabText: { fontFamily: f.bold, letterSpacing: -0.35, color: c.muted },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  dish: { flexDirection: 'row', paddingTop: 20, paddingBottom: 24, alignItems: 'center' },
  copy: { flex: 1, gap: 5 },
  price: { fontSize: 16, fontFamily: f.bold, letterSpacing: -0.4, color: c.ink, marginTop: 5 },
  photo: { borderRadius: 20, borderCurve: 'continuous', backgroundColor: c.paper },
  add: { position: 'absolute', right: 5, bottom: 17 },
  detail: { width: '100%', aspectRatio: 1.55, borderRadius: 20, backgroundColor: c.soft },
  sidebar: {
    width: 355,
    alignSelf: 'flex-start',
    marginTop: 12,
    padding: 18,
    borderRadius: 26,
    gap: 16,
    backgroundColor: c.paper,
  },
  dock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 20,
    paddingHorizontal: 16,
  },
  cta: {
    backgroundColor: c.red,
    paddingLeft: 16,
    paddingRight: 22,
    borderRadius: 30,
    minHeight: 58,
    boxShadow: shadows.action,
  },
  badge: {
    minWidth: 29,
    minHeight: 29,
    borderRadius: 16,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A62514',
  },
  ctaText: {
    fontFamily: f.bold,
    color: c.white,
    fontSize: 17,
    letterSpacing: -0.35,
    fontVariant: ['tabular-nums'],
  },
  notice: { backgroundColor: c.sage, padding: 14, borderRadius: 16, marginTop: 12 },
});
