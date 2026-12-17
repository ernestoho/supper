import { Header } from '../../ui/navigation';
import { Orders } from '../../features/customer/orders';

export default function OrderScreen() {
  return (
    <>
      <Header title="My orders" />
      <Orders />
    </>
  );
}
