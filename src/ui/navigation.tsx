import { useState } from 'react';
import { router } from 'expo-router';
import { Animated, Pressable, Text, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bike,
  Check,
  ChevronDown,
  ChevronLeft,
  CookingPot,
  ReceiptText,
  UserRound,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sheet } from './sheet';
import { colors as c, fonts, feedback, hit, shadows } from './theme';
import type { Role } from '../domain/model';

const roles = {
  customer: {
    label: 'Customer',
    Icon: UserRound,
    path: '/',
    hint: 'Order food and track delivery',
  },
  kitchen: {
    label: 'Kitchen',
    Icon: CookingPot,
    path: '/kitchen',
    hint: 'Prepare orders and update the menu',
  },
  courier: {
    label: 'Courier',
    Icon: Bike,
    path: '/courier',
    hint: 'Pick up orders and deliver them',
  },
} as const;

export function backToMenu() {
  if (process.env.EXPO_OS !== 'web' && router.canGoBack()) router.back();
  else router.replace('/');
}

function RoleButton({ role, overlay }: { role: Role; overlay: boolean }) {
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const table =
    process.env.EXPO_OS === 'web' &&
    typeof window !== 'undefined' &&
    window.name.startsWith('supper-seat-');
  const expanded = role !== 'customer' || (overlay && (width >= 650 || table));
  const { Icon, label } = roles[role];
  return (
    <>
      <Pressable
        accessibilityLabel="Switch role"
        accessibilityValue={{ text: label }}
        accessibilityRole="button"
        onPress={() => {
          feedback();
          setOpen(true);
        }}
        style={({ pressed }) => [hit, pressed && styles.pressed]}
      >
        <View style={[styles.circle, expanded && styles.role, overlay && styles.floating]}>
          <Icon size={expanded ? 17 : 20} strokeWidth={2.1} color={c.ink} />
          {expanded ? (
            <>
              <Text style={styles.roleLabel}>{label}</Text>
              <ChevronDown size={14} strokeWidth={2.2} color={c.ink} />
            </>
          ) : null}
        </View>
      </Pressable>
      {open ? (
        <Sheet title="Switch role" close={() => setOpen(false)}>
          {Object.entries(roles).map(([key, r]) => (
            <Pressable
              key={key}
              accessibilityLabel={r.label}
              accessibilityRole="button"
              accessibilityState={{ selected: key === role }}
              onPress={() => {
                setOpen(false);
                if (key !== role) router.replace(r.path);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.circle, key === role && { backgroundColor: c.tint }]}>
                <r.Icon size={21} color={key === role ? c.red : c.ink} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.title}>{r.label}</Text>
                <Text style={styles.hint}>{r.hint}</Text>
              </View>
              {key === role ? <Check color={c.red} size={21} strokeWidth={2.5} /> : null}
            </Pressable>
          ))}
        </Sheet>
      ) : null}
    </>
  );
}

export function Header({
  role = 'customer',
  title,
  progress,
}: {
  role?: Role;
  title?: string;
  progress?: Animated.AnimatedInterpolation<number>;
}) {
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const overlay = !!progress;
  const detail = !!title;
  const tight = width < 365;
  return (
    <View style={[styles.bar, { paddingTop: top }, overlay && styles.overlay]}>
      {progress ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={['#15100B9E', '#15100B55', '#15100B00']}
            style={[StyleSheet.absoluteFill, { bottom: -32 }]}
          />
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.scrolled, { opacity: progress }]}
          />
        </>
      ) : null}
      <View style={[styles.inner, tight && { paddingHorizontal: 12 }]}>
        {detail ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to menu"
              onPress={backToMenu}
              style={({ pressed }) => [hit, pressed && styles.pressed]}
            >
              <View style={styles.circle}>
                <ChevronLeft color={c.ink} size={24} strokeWidth={2.3} />
              </View>
            </Pressable>
            <Text
              accessibilityRole="header"
              style={[styles.title, { flex: 1, textAlign: 'center' }]}
            >
              {title}
            </Text>
          </>
        ) : (
          <View style={styles.wordmark}>
            <Text style={[styles.brand, overlay && { color: c.white }, tight && { fontSize: 29 }]}>
              Supper
            </Text>
            {progress ? (
              <Animated.Text
                accessible={false}
                style={[
                  styles.brand,
                  styles.redBrand,
                  { opacity: progress },
                  tight && { fontSize: 29 },
                ]}
              >
                Supper
              </Animated.Text>
            ) : null}
          </View>
        )}
        {overlay ? (
          <Pressable
            accessibilityLabel="My orders"
            accessibilityRole="button"
            style={({ pressed }) => [hit, pressed && styles.pressed]}
            onPress={() => router.push('/orders')}
          >
            <View style={[styles.circle, styles.floating]}>
              <ReceiptText size={20} color={c.ink} />
            </View>
          </Pressable>
        ) : null}
        <RoleButton role={role} overlay={overlay} />
      </View>
    </View>
  );
}

export const barHeight = 60;
const styles = StyleSheet.create({
  bar: { backgroundColor: c.paper, zIndex: 2 },
  overlay: { position: 'absolute', left: 0, top: 0, right: 0, backgroundColor: 'transparent' },
  inner: {
    minHeight: barHeight,
    width: '100%',
    maxWidth: 1120,
    paddingHorizontal: 18,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  wordmark: { flex: 1, justifyContent: 'center', paddingLeft: 2 },
  brand: { fontFamily: fonts.logo, fontSize: 34, letterSpacing: -2, color: c.red, paddingRight: 5 },
  redBrand: { position: 'absolute', left: 2 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.paper,
  },
  floating: { backgroundColor: c.glass, boxShadow: shadows.control },
  role: { width: 'auto', flexDirection: 'row', gap: 6, paddingHorizontal: 13 },
  roleLabel: { fontFamily: fonts.bold, fontSize: 14, color: c.ink, letterSpacing: -0.2 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pressed: { opacity: 0.68 },
  title: { fontFamily: fonts.bold, fontSize: 18, letterSpacing: -0.5, color: c.ink },
  hint: { fontSize: 14, fontFamily: fonts.regular, color: c.muted },
  scrolled: {
    backgroundColor: c.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
});
