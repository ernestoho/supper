import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
export default function Layout() {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#f7f8f3' }}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar style="dark" />
      <Slot />
    </SafeAreaView>
  );
}
