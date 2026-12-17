import { Slot, Stack } from 'expo-router';
import { SessionProvider } from '../../data/session';
import { colors } from '../../ui/theme';

export default function CustomerLayout() {
  return (
    <SessionProvider role="customer">
      {process.env.EXPO_OS === 'web' ? (
        <Slot />
      ) : (
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}
        />
      )}
    </SessionProvider>
  );
}
