import { Slot, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_900Black } from '@expo-google-fonts/dm-sans/900Black';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { Fraunces_900Black_Italic } from '@expo-google-fonts/fraunces/900Black_Italic';
import { colors } from '../ui/theme';
import { Header } from '../ui/navigation';
import { BagProvider } from '../data/bag';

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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={['left', 'right']}>
      <StatusBar style="dark" />
      {loaded ? (
        <BagProvider>
          {role !== 'customer' ? <Header role={role} /> : null}
          <Slot />
        </BagProvider>
      ) : (
        <ActivityIndicator style={{ flex: 1 }} color={colors.red} />
      )}
    </SafeAreaView>
  );
}
