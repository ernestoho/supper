import { Slot, usePathname, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_900Black } from '@expo-google-fonts/dm-sans/900Black';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { Fraunces_900Black_Italic } from '@expo-google-fonts/fraunces/900Black_Italic';
import {
  ArrowLeft,
  Bike,
  Check,
  ChevronDown,
  CookingPot,
  ReceiptText,
  UserRound,
} from 'lucide-react-native';
import { colors, fonts } from '../ui/theme';
import { Sheet } from '../ui/sheet';
import { SessionProvider } from '../data/session';
import { BagProvider } from '../data/bag';
import type { Role } from '../domain/model';

const roles = {
  customer: { label: 'Customer', Icon: UserRound, path: '/' },
  kitchen: { label: 'Kitchen', Icon: CookingPot, path: '/kitchen' },
  courier: { label: 'Courier', Icon: Bike, path: '/courier' },
} as const;

function Header({ role, detail }: { role: Role; detail: boolean }) {
  const [open, setOpen] = useState(false);
  const compact = useWindowDimensions().width < 365;
  const { Icon, label } = roles[role];
  return (
    <View style={styles.header}>
      <View style={styles.bar}>
        {detail ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to menu"
            onPress={() => router.replace('/')}
            style={styles.icon}
          >
            <ArrowLeft size={22} color={colors.ink} />
          </Pressable>
        ) : null}
        <Text style={[styles.brand, compact && { fontSize: 26 }]}>Supper</Text>
        {role === 'customer' && !detail ? (
          <Pressable
            accessibilityLabel="My orders"
            accessibilityRole="button"
            style={styles.icon}
            onPress={() => router.push('/orders')}
          >
            <ReceiptText size={22} color={colors.ink} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="Switch role"
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={styles.role}
        >
          {!compact && <Icon color={colors.ink} size={16} />}
          <Text style={styles.label}>{label}</Text>
          <ChevronDown size={15} color={colors.ink} />
        </Pressable>
      </View>
      {open ? (
        <Sheet title="Switch role" close={() => setOpen(false)}>
          {Object.entries(roles).map(([key, r]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              onPress={() => {
                setOpen(false);
                router.replace(r.path);
              }}
              style={[styles.choice, key === role && { backgroundColor: colors.sage }]}
            >
              <r.Icon size={24} color={colors.ink} />
              <Text style={[styles.label, { flex: 1, fontSize: 17 }]}>{r.label}</Text>
              {role === key ? <Check color={colors.green} /> : null}
            </Pressable>
          ))}
        </Sheet>
      ) : null}
    </View>
  );
}

export default function Layout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    DMSans_900Black,
    Fraunces_700Bold,
    Fraunces_900Black_Italic,
  });
  const path = usePathname();
  const role = path === '/kitchen' ? 'kitchen' : path === '/courier' ? 'courier' : 'customer';
  if (error) throw error;
  return (
    <SafeAreaView style={styles.main} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      {loaded ? (
        <BagProvider>
          <Header role={role} detail={path === '/bag' || path === '/orders'} />
          <SessionProvider key={role} role={role}>
            <Slot />
          </SessionProvider>
        </BagProvider>
      ) : (
        <ActivityIndicator color={colors.red} />
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  main: { flex: 1, backgroundColor: colors.paper, justifyContent: 'center' },
  header: { borderBottomWidth: 1, borderColor: colors.line },
  bar: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: 20,
    minHeight: 65,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brand: {
    flex: 1,
    fontFamily: fonts.logo,
    fontSize: 32,
    letterSpacing: -1.9,
    color: colors.red,
    paddingRight: 5,
  },
  role: {
    borderColor: colors.line,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFDF8',
  },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  icon: { minHeight: 44, minWidth: 40, justifyContent: 'center', alignItems: 'center' },
  choice: { padding: 16, gap: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center' },
});
