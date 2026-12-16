import { Courier } from '../features/operations';
import { useSession, SessionProvider } from '../data/session';
function Screen() {
  return <Courier {...useSession()} />;
}

export default function StaffRoute() {
  return (
    <SessionProvider role="courier">
      <Screen />
    </SessionProvider>
  );
}
