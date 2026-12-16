import { Slot } from 'expo-router';
import { SessionProvider } from '../../data/session';
export default function CustomerLayout() {
  return (
    <SessionProvider role="customer">
      <Slot />
    </SessionProvider>
  );
}
