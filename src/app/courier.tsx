import { Courier } from '../features/operations';
import { useSession } from '../data/session';
export default function CourierRoute() {
  return <Courier {...useSession()} />;
}
