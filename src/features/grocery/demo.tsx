import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import {
  ShoppingCart,
  Search,
  MapPin,
  Store,
  Truck,
  Heart,
  CheckCircle,
  ArrowLeft,
  Package,
  Plus,
  Minus,
  Home,
  Receipt,
  ChevronRight,
} from 'lucide-react-native';
import {
  products,
  categories,
  addresses,
  subtotal,
  total,
  money,
  unitCount,
  changeQuantity,
  makeOrder,
  encodeOrder,
  decodeOrder,
  mergeOrder,
  advance,
  steps,
  statusText,
  delivery,
  type Cart,
  type Order,
} from './model';
const C = {
  red: '#AB2034',
  dark: '#232323',
  muted: '#6e716a',
  bg: '#f7f8f3',
  white: '#fff',
  green: '#227344',
  line: '#e4e5df',
  soft: '#f9e9e9',
};
const KEY = 'delacruz-demo-v1';
type State = { cart: Cart; orders: Order[] };
type Page = 'shop' | 'cart' | 'orders' | 'staff' | 'driver' | 'pay';
const empty: State = { cart: {}, orders: [] };
function read(): State {
  if (typeof window === 'undefined' || !window.localStorage) return empty;
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || 'null') || empty;
  } catch {
    return empty;
  }
}
function write(s: State) {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* private browsing: keep memory state */
    }
  }
}
function link(order: Order, receipt = false) {
  const query = new URLSearchParams({
    [receipt ? 'receipt' : 'pay']: encodeOrder(order),
  }).toString();
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http'))
    return window.location.origin + window.location.pathname + '?' + query;
  return Linking.createURL('/', {
    queryParams: { [receipt ? 'receipt' : 'pay']: encodeOrder(order) },
  });
}
function Btn({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        {
          backgroundColor: secondary ? C.white : C.red,
          borderColor: secondary ? C.line : C.red,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <Text
        style={{
          color: secondary ? C.dark : C.white,
          fontSize: 15,
          fontWeight: '800',
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
function H({ children }: { children: React.ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}
function Small({ children }: { children: React.ReactNode }) {
  return <Text style={s.small}>{children}</Text>;
}
function Summary({ cart }: { cart: Cart }) {
  return (
    <View style={s.panel}>
      {products
        .filter((p) => cart[p.id])
        .map((p) => (
          <View key={p.id} style={s.between}>
            <Text style={s.body}>
              {cart[p.id]} × {p.name}
            </Text>
            <Text style={s.body}>{money(p.price * cart[p.id])}</Text>
          </View>
        ))}
      <View style={s.divider} />
      <View style={s.between}>
        <Small>Subtotal</Small>
        <Text>{money(subtotal(cart))}</Text>
      </View>
      <View style={s.between}>
        <Small>Delivery</Small>
        <Text>{money(subtotal(cart) ? delivery : 0)}</Text>
      </View>
      <View style={s.between}>
        <H>Total</H>
        <Text style={s.amount}>{money(total(cart))}</Text>
      </View>
    </View>
  );
}
export default function GroceryDemo({ initialPage = 'shop' }: { initialPage?: Page }) {
  const { width } = useWindowDimensions();
  const wide = width >= 850;
  const params = useLocalSearchParams<{ pay?: string; receipt?: string }>();
  const [state, setState] = useState<State>(read);
  const [page, setPage] = useState<Page>(initialPage);
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [address, setAddress] = useState(addresses[0]);
  const [active, setActive] = useState<Order | null>(null);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [payMethod, setPayMethod] = useState('Tarjeta de prueba');
  const [badLink, setBadLink] = useState(false);
  const [paidHere, setPaidHere] = useState(false);
  const save = (fn: (prev: State) => State) =>
    setState((prev) => {
      const next = fn(prev);
      write(next);
      return next;
    });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = (e: StorageEvent) => {
      if (e.key === KEY) setState(read());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const raw = params.pay || params.receipt;
    if (!raw) return;
    // Expo Router may populate parameters after the initial web render.
    queueMicrotask(() => {
      if (cancelled) return;
      const order = decodeOrder(raw);
      if (!order) {
        setBadLink(true);
        setPage('pay');
        return;
      }
      if (params.receipt) {
        const confirmed = { ...order, status: 'paid' as const };
        setState((prev) => {
          const next = { ...prev, orders: mergeOrder(prev.orders, confirmed) };
          write(next);
          return next;
        });
        setPage('orders');
        setNotice('Confirmación simulada recibida.');
      } else {
        setActive(order);
        setPage('pay');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [params.pay, params.receipt]);
  const selected = active ? state.orders.find((o) => o.id === active.id) || active : null;
  const currentPaid =
    paidHere || (!!selected && selected.status !== 'pending' && selected.status !== 'cancelled');
  const openPage = (p: Page) => {
    setPage(p);
    setNotice('');
    setCopied(false);
  };
  const add = (id: string, delta: number) =>
    save((prev) => ({ ...prev, cart: changeQuantity(prev.cart, id, delta) }));
  const checkout = (family: boolean) => {
    if (!unitCount(state.cart)) return;
    const order = makeOrder(state.cart, address);
    const next = family ? order : { ...order, status: 'paid' as const };
    save((prev) => ({ cart: {}, orders: mergeOrder(prev.orders, next) }));
    setActive(next);
    setNotice(
      family ? 'Pedido creado. Comparte el enlace con tu familiar.' : 'Pago simulado confirmado.',
    );
    setPage('orders');
  };
  const share = async (order: Order, receipt = false) => {
    const url = link(order, receipt);
    try {
      await Clipboard.setStringAsync(url);
      setCopied(true);
      setNotice(
        receipt
          ? 'Enlace de confirmación copiado. Envíalo a tu familiar.'
          : 'Enlace de pago copiado.',
      );
    } catch {
      setNotice('Copia manualmente el enlace que aparece debajo.');
    }
  };
  const shareNative = async (order: Order, receipt = false) => {
    try {
      await Share.share({
        message:
          (receipt
            ? 'Pago de demostración confirmado: '
            : '¿Puedes pagar mi compra en De La Cruz? ') + link(order, receipt),
      });
    } catch {
      await share(order, receipt);
    }
  };
  const pay = () => {
    if (!selected || currentPaid || selected.status === 'cancelled') return;
    const confirmed: Order = { ...selected, status: 'paid' };
    save((prev) => ({ ...prev, orders: mergeOrder(prev.orders, confirmed) }));
    setActive(confirmed);
    setPaidHere(true);
    setNotice('Pago simulado exitoso. No se realizó ningún cargo.');
  };
  const update = (order: Order) =>
    save((prev) => ({ ...prev, orders: mergeOrder(prev.orders, advance(order)) }));
  const shown = products.filter(
    (p) =>
      (category === 'Todos' || p.category === category) &&
      (p.name + ' ' + p.category).toLowerCase().includes(search.toLowerCase().trim()),
  );
  const nav = [
    { id: 'shop', label: 'Inicio', Icon: Home },
    { id: 'cart', label: 'Carrito', Icon: ShoppingCart },
    { id: 'orders', label: 'Pedidos', Icon: Receipt },
    { id: 'staff', label: 'Tienda', Icon: Store },
    { id: 'driver', label: 'Reparto', Icon: Truck },
  ] as const;
  return (
    <View style={s.root}>
      <View style={s.header}>
        <View style={s.headerInner}>
          <Pressable onPress={() => openPage('shop')} style={s.brand}>
            <View style={s.logo}>
              <ShoppingCart size={25} color={C.white} />
            </View>
            <View>
              <Text style={s.brandTop}>SUPERMERCADO</Text>
              <Text style={s.brandName}>DE LA CRUZ</Text>
            </View>
          </Pressable>
          <Pressable onPress={() => openPage('cart')} style={s.cartHead}>
            <ShoppingCart size={23} color={C.red} />
            <Text style={{ fontWeight: '800', color: C.red }}>{unitCount(state.cart)}</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: wide ? 28 : 16,
          paddingBottom: 28,
          gap: 16,
          width: '100%',
          maxWidth: 1160,
          alignSelf: 'center',
        }}
      >
        <View style={s.demo}>
          <Text style={{ color: '#786127', fontSize: 12, fontWeight: '700' }}>
            MODO DEMOSTRACIÓN · No se procesan pagos reales
          </Text>
        </View>
        {!!notice && (
          <View style={s.success}>
            <Text style={{ color: C.green, fontWeight: '600' }}>{notice}</Text>
          </View>
        )}
        {page === 'shop' && (
          <>
            <View style={s.between}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <MapPin size={19} color={C.red} />
                <View>
                  <Small>Entregar a</Small>
                  <Text style={{ fontWeight: '700', color: C.dark }}>
                    {address.split(' · ')[0]}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setAddress(address === addresses[0] ? addresses[1] : addresses[0])}
              >
                <Text style={{ color: C.red, fontWeight: '700' }}>Cambiar</Text>
              </Pressable>
            </View>
            <View style={s.hero}>
              <View style={{ flex: 1, gap: 12 }}>
                <Text style={{ color: '#ffd9ad', fontWeight: '800', letterSpacing: 1 }}>
                  COMPRA FAMILIAR
                </Text>
                <Text style={[s.heroTitle, { fontSize: wide ? 42 : 30 }]}>
                  Tu familia cerca, estés donde estés.
                </Text>
                <Text style={{ color: '#fff2e8', lineHeight: 21 }}>
                  Haz tu compra y permite que un familiar, desde cualquier país, pague por ti.
                </Text>
                <Pressable onPress={() => openPage('cart')} style={s.heroButton}>
                  <Heart size={17} color={C.red} />
                  <Text style={{ color: C.red, fontWeight: '800' }}>Preparar una compra</Text>
                </Pressable>
              </View>
              <Text style={{ fontSize: wide ? 102 : 60 }}>🛒</Text>
            </View>
            <View style={s.search}>
              <Search size={20} color={C.muted} />
              <TextInput
                accessibilityLabel="Buscar productos"
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar arroz, leche, frutas..."
                placeholderTextColor={C.muted}
                style={{ flex: 1, fontSize: 15, color: C.dark }}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {categories.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[
                    s.chip,
                    {
                      backgroundColor: category === cat ? C.red : C.white,
                      borderColor: category === cat ? C.red : C.line,
                    },
                  ]}
                >
                  <Text style={{ fontWeight: '700', color: category === cat ? C.white : C.dark }}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={s.between}>
              <H>{category === 'Todos' ? 'Productos para tu hogar' : category}</H>
              <Small>{shown.length} productos</Small>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {shown.map((p) => (
                <View key={p.id} style={[s.product, { width: wide ? '23.8%' : (width - 44) / 2 }]}>
                  <View style={[s.picture, { backgroundColor: p.color }]}>
                    <Text style={{ fontSize: 64 }}>{p.icon}</Text>
                  </View>
                  <View style={{ padding: 12, gap: 7 }}>
                    <Text style={s.productName}>{p.name}</Text>
                    <Small>{p.size}</Small>
                    <View style={s.between}>
                      <Text style={{ color: C.dark, fontWeight: '900', fontSize: 16 }}>
                        {money(p.price)}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={'Agregar ' + p.name}
                        onPress={() => add(p.id, 1)}
                        style={s.plus}
                      >
                        <Plus size={19} color={C.white} />
                      </Pressable>
                    </View>
                    {!!state.cart[p.id] && <Small>{state.cart[p.id]} en el carrito</Small>}
                  </View>
                </View>
              ))}
            </View>
            {!shown.length && (
              <View style={s.panel}>
                <H>Sin resultados</H>
                <Small>Prueba otra búsqueda o categoría.</Small>
                <Btn
                  title="Ver todos"
                  onPress={() => {
                    setSearch('');
                    setCategory('Todos');
                  }}
                  secondary
                />
              </View>
            )}
          </>
        )}
        {page === 'cart' && (
          <>
            <H>Tu carrito · {unitCount(state.cart)} productos</H>
            {!unitCount(state.cart) ? (
              <View style={s.panel}>
                <Text style={{ fontSize: 48 }}>🛒</Text>
                <H>Tu carrito está vacío</H>
                <Small>Agrega productos para preparar tu compra familiar.</Small>
                <Btn title="Explorar productos" onPress={() => openPage('shop')} />
              </View>
            ) : (
              <>
                <View style={s.panel}>
                  {products
                    .filter((p) => state.cart[p.id])
                    .map((p) => (
                      <View key={p.id} style={s.between}>
                        <View
                          style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flex: 1 }}
                        >
                          <View style={[s.mini, { backgroundColor: p.color }]}>
                            <Text style={{ fontSize: 30 }}>{p.icon}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.productName}>{p.name}</Text>
                            <Small>
                              {money(p.price)} · {p.size}
                            </Small>
                          </View>
                        </View>
                        <View style={s.quantity}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={'Quitar ' + p.name}
                            onPress={() => add(p.id, -1)}
                            style={s.qtyBtn}
                          >
                            <Minus size={18} color={C.red} />
                          </Pressable>
                          <Text style={{ fontWeight: '800' }}>{state.cart[p.id]}</Text>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={'Agregar ' + p.name}
                            onPress={() => add(p.id, 1)}
                            style={s.qtyBtn}
                          >
                            <Plus size={18} color={C.red} />
                          </Pressable>
                        </View>
                      </View>
                    ))}
                </View>
                <View style={s.panel}>
                  <H>Entrega</H>
                  {addresses.map((a) => (
                    <Pressable
                      key={a}
                      onPress={() => setAddress(a)}
                      style={[s.choice, { borderColor: a === address ? C.red : C.line }]}
                    >
                      <MapPin size={19} color={C.red} />
                      <Text style={{ flex: 1, color: C.dark }}>{a}</Text>
                      {a === address && <CheckCircle size={19} color={C.green} />}
                    </Pressable>
                  ))}
                </View>
                <Summary cart={state.cart} />
                <Btn title="Pagar ahora (simulación)" onPress={() => checkout(false)} />
                <Btn
                  title="Solicitar pago a un familiar"
                  onPress={() => checkout(true)}
                  secondary
                />
                <Small>
                  Enlaces de prueba: solo contienen datos ficticios y productos; no compartas datos
                  personales.
                </Small>
              </>
            )}
          </>
        )}
        {page === 'orders' && (
          <>
            <H>Mis pedidos</H>
            {!state.orders.length && (
              <View style={s.panel}>
                <H>Aún no tienes pedidos</H>
                <Btn title="Hacer una compra" onPress={() => openPage('shop')} />
              </View>
            )}
            {state.orders.map((o) => (
              <View key={o.id} style={s.panel}>
                <View style={s.between}>
                  <Text style={s.productName}>{o.id}</Text>
                  <Text
                    style={{ color: o.status === 'pending' ? C.red : C.green, fontWeight: '800' }}
                  >
                    {statusText[o.status]}
                  </Text>
                </View>
                <Small>
                  {o.address} · {unitCount(o.cart)} artículos
                </Small>
                <Text style={s.amount}>{money(total(o.cart))}</Text>
                {o.status === 'pending' ? (
                  <>
                    <Text style={s.body}>Comparte este enlace con quien pagará tu compra.</Text>
                    <Text selectable numberOfLines={3} style={s.url}>
                      {link(o)}
                    </Text>
                    <View style={s.actions}>
                      <Btn
                        title={copied ? 'Copiar otra vez' : 'Copiar enlace'}
                        onPress={() => void share(o)}
                        secondary
                      />
                      <Btn title="Compartir" onPress={() => void shareNative(o)} />
                    </View>
                    <Pressable
                      onPress={() => {
                        setActive(o);
                        setPaidHere(false);
                        setPage('pay');
                        setNotice('');
                      }}
                    >
                      <Text style={{ color: C.red, fontWeight: '700' }}>
                        Abrir checkout de prueba <ChevronRight size={12} color={C.red} />
                      </Text>
                    </Pressable>
                    <Btn
                      title="Cancelar solicitud"
                      onPress={() =>
                        save((p) => ({
                          ...p,
                          orders: mergeOrder(p.orders, { ...o, status: 'cancelled' }),
                        }))
                      }
                      secondary
                    />
                  </>
                ) : o.status !== 'cancelled' ? (
                  <>
                    <View style={{ gap: 10 }}>
                      {steps.map((step, i) => (
                        <View
                          key={step}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                        >
                          <CheckCircle
                            size={19}
                            color={i <= steps.indexOf(o.status) ? C.green : C.line}
                          />
                          <Text
                            style={{
                              color: i <= steps.indexOf(o.status) ? C.dark : C.muted,
                              fontWeight: i === steps.indexOf(o.status) ? '800' : '400',
                            }}
                          >
                            {statusText[step]}
                          </Text>
                        </View>
                      ))}
                    </View>
                    {!!o.refunded && (
                      <Text style={{ color: C.green }}>
                        Reembolso simulado: {money(o.refunded)}
                      </Text>
                    )}
                  </>
                ) : null}
              </View>
            ))}
          </>
        )}
        {page === 'pay' && (
          <>
            <Pressable onPress={() => openPage('shop')} style={s.actions}>
              <ArrowLeft size={20} color={C.red} />
              <Text style={{ color: C.red, fontWeight: '700' }}>Volver a la tienda</Text>
            </Pressable>
            {badLink || !selected ? (
              <View style={s.panel}>
                <H>Enlace inválido</H>
                <Small>Pide un nuevo enlace a tu familiar.</Small>
              </View>
            ) : (
              <>
                <View style={s.panel}>
                  <Heart size={35} color={C.red} />
                  <H>
                    {currentPaid
                      ? '¡Gracias por apoyar a tu familia!'
                      : 'Paga la compra de tu familia'}
                  </H>
                  <Small>
                    Pedido {selected.id} · {selected.address}
                  </Small>
                  <Text style={{ color: currentPaid ? C.green : C.red, fontWeight: '800' }}>
                    {currentPaid ? 'Pago de prueba confirmado' : statusText[selected.status]}
                  </Text>
                </View>
                <Summary cart={selected.cart} />
                {selected.status === 'cancelled' ? (
                  <Small>Esta solicitud fue cancelada en este navegador.</Small>
                ) : !currentPaid ? (
                  <View style={s.panel}>
                    <H>Método de pago simulado</H>
                    {['Tarjeta de prueba', 'PayPal de prueba'].map((method) => (
                      <Pressable
                        key={method}
                        onPress={() => setPayMethod(method)}
                        style={[s.choice, { borderColor: method === payMethod ? C.red : C.line }]}
                      >
                        <Text style={{ flex: 1, fontWeight: '600' }}>{method}</Text>
                        {method === payMethod && <CheckCircle size={19} color={C.green} />}
                      </Pressable>
                    ))}
                    <Small>No ingreses datos bancarios: este checkout no cobra dinero.</Small>
                    <Btn title={'Simular pago de ' + money(total(selected.cart))} onPress={pay} />
                  </View>
                ) : (
                  <View style={s.panel}>
                    <CheckCircle size={38} color={C.green} />
                    <H>Pago confirmado (demo)</H>
                    <Small>
                      En otro dispositivo, envía este recibo a quien creó el pedido para actualizar
                      su estado.
                    </Small>
                    <Text selectable numberOfLines={3} style={s.url}>
                      {link(selected, true)}
                    </Text>
                    <Btn title="Copiar confirmación" onPress={() => void share(selected, true)} />
                    <Btn
                      title="Compartir confirmación"
                      onPress={() => void shareNative(selected, true)}
                      secondary
                    />
                  </View>
                )}
              </>
            )}
          </>
        )}
        {(page === 'staff' || page === 'driver') && (
          <>
            <View style={s.panel}>
              <Text style={s.brandTop}>OPERACIONES · DEMO</Text>
              <H>{page === 'staff' ? 'Preparación de pedidos' : 'Entregas'}</H>
              <Small>
                {page === 'staff'
                  ? 'Acepta y prepara las compras pagadas.'
                  : 'Recoge pedidos listos y confirma la entrega.'}
              </Small>
            </View>
            {state.orders
              .filter((o) =>
                page === 'staff'
                  ? ['paid', 'preparing', 'ready', 'delivered'].includes(o.status)
                  : ['ready', 'transit', 'delivered'].includes(o.status),
              )
              .map((o) => (
                <View key={o.id} style={s.panel}>
                  <View style={s.between}>
                    <Text style={s.productName}>{o.id}</Text>
                    <Text style={{ color: C.green, fontWeight: '800' }}>
                      {statusText[o.status]}
                    </Text>
                  </View>
                  <Small>{o.address}</Small>
                  <Summary cart={o.cart} />
                  {page === 'staff' && o.status === 'paid' && (
                    <Btn title="Aceptar y preparar" onPress={() => update(o)} />
                  )}{' '}
                  {page === 'staff' && o.status === 'preparing' && (
                    <Btn title="Pedido listo" onPress={() => update(o)} />
                  )}{' '}
                  {page === 'driver' && o.status === 'ready' && (
                    <Btn title="Recoger pedido" onPress={() => update(o)} />
                  )}{' '}
                  {page === 'driver' && o.status === 'transit' && (
                    <Btn title="Confirmar entrega" onPress={() => update(o)} />
                  )}{' '}
                  {page === 'staff' && o.status === 'delivered' && !o.refunded && (
                    <Btn
                      title="Simular reembolso del primer producto"
                      onPress={() => {
                        const p = products.find((p) => o.cart[p.id]);
                        if (p)
                          save((prev) => ({
                            ...prev,
                            orders: mergeOrder(prev.orders, {
                              ...o,
                              refunded: p.price * o.cart[p.id],
                            }),
                          }));
                      }}
                      secondary
                    />
                  )}
                  {!!o.refunded && <Small>Reembolso simulado: {money(o.refunded)}</Small>}
                </View>
              ))}
            {!state.orders.some((o) =>
              page === 'staff'
                ? ['paid', 'preparing', 'ready', 'delivered'].includes(o.status)
                : ['ready', 'transit', 'delivered'].includes(o.status),
            ) && (
              <View style={s.panel}>
                <Package color={C.muted} size={34} />
                <H>Sin pedidos asignados</H>
                <Small>Completa primero un pago de prueba desde Inicio.</Small>
                <Btn title="Ir a la tienda" onPress={() => openPage('shop')} secondary />
              </View>
            )}
          </>
        )}
      </ScrollView>
      {page !== 'pay' && (
        <View style={s.nav}>
          {nav.map(({ id, label, Icon }) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: page === id }}
              key={id}
              onPress={() => openPage(id)}
              style={s.navItem}
            >
              <Icon size={21} color={page === id ? C.red : C.muted} />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: page === id ? '800' : '500',
                  color: page === id ? C.red : C.muted,
                }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.line },
  headerInner: {
    width: '100%',
    maxWidth: 1160,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: C.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTop: { fontSize: 10, letterSpacing: 1.4, fontWeight: '800', color: C.red },
  brandName: { fontSize: 24, fontWeight: '900', letterSpacing: -0.7, color: C.red },
  cartHead: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  demo: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff4d3',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 7,
  },
  success: { backgroundColor: '#e4f3e7', borderRadius: 12, padding: 12 },
  hero: {
    borderRadius: 22,
    backgroundColor: C.red,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroTitle: { color: C.white, fontWeight: '900', letterSpacing: -1.1 },
  heroButton: {
    alignSelf: 'flex-start',
    backgroundColor: C.white,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    padding: 14,
    backgroundColor: C.white,
  },
  chip: { paddingVertical: 10, paddingHorizontal: 15, borderRadius: 24, borderWidth: 1 },
  h: { fontSize: 22, fontWeight: '900', color: C.dark, letterSpacing: -0.4 },
  small: { fontSize: 13, color: C.muted, lineHeight: 19 },
  body: { fontSize: 14, color: C.dark, flexShrink: 1 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  product: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: C.white,
  },
  picture: { height: 126, alignItems: 'center', justifyContent: 'center' },
  productName: { fontSize: 15, fontWeight: '800', color: C.dark },
  plus: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  mini: { width: 52, height: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  quantity: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: {
    width: 31,
    height: 31,
    borderRadius: 8,
    backgroundColor: C.soft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  choice: {
    borderWidth: 1,
    borderRadius: 11,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  divider: { height: 1, backgroundColor: C.line },
  amount: { fontSize: 22, fontWeight: '900', color: C.red },
  button: {
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 48,
  },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  url: { backgroundColor: C.bg, borderRadius: 8, padding: 10, color: C.muted, fontSize: 12 },
  nav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: C.white,
    borderTopWidth: 1,
    borderColor: C.line,
    paddingVertical: 10,
  },
  navItem: { alignItems: 'center', gap: 4, flex: 1 },
});
