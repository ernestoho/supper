import { Kitchen } from '../features/operations';
import { useSession, SessionProvider } from '../data/session';
function Screen() {
  return <Kitchen {...useSession()} />;
}

export default function StaffRoute() {
  return (
    <SessionProvider role="kitchen">
      <Screen />
    </SessionProvider>
  );
}
