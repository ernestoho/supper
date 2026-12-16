import { Kitchen } from '../features/operations';
import { useSession } from '../data/session';
export default function KitchenRoute() {
  return <Kitchen {...useSession()} />;
}
