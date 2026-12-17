import { router } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, Text, TextInput, View, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import type { Role, Command, State } from '../domain/model';
import { connect, snapshot, ServerError } from './api';
import { Button, colors, fonts } from '../ui/theme';

export type Session = {
  message: string;
  state: State;
  busy: boolean;
  send: (command: Command, onError?: (message: string) => void) => Promise<boolean>;
};
const Context = createContext<Session | null>(null);
export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('No Supper session');
  return value;
}

export function SessionProvider({ role, children }: { role: Role; children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const [state, setState] = useState<State>();
  const [connecting, setConnecting] = useState(true);
  const [code, setCode] = useState('');
  const [credentials, setCredentials] = useState({ code: '' });
  const [online, setOnline] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const activeCode = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!state) return;
    const previous = activeCode.current;
    activeCode.current = state.group?.code;
    if (!previous || state.group) return;
    if (state.orders.some((order) => order.group?.code === previous)) {
      router.replace('/orders');
    } else {
      setMessage('The group order has ended. Your personal bag is available again.');
    }
  }, [state]);
  const token = useRef('');
  const pending = useRef(false);
  function apply(next: State) {
    setState((old) => (old && old.revision >= next.revision ? old : next));
    setOnline(true);
  }
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function sync() {
      if (!active) return;
      try {
        if (!token.current) {
          const result = await connect(role, credentials.code);
          if (!active) return;
          token.current = result.token;
          setState(result.state);
          setOnline(true);
          setMessage('');
        } else if (AppState.currentState !== 'background' && !pending.current) {
          const next = await snapshot(token.current);
          if (!active) return;
          apply(next);
        }
      } catch (e) {
        if (!active) return;
        setOnline(false);
        if (e instanceof ServerError && e.status === 401) {
          token.current = '';
          setState(undefined);
        }
        if (e instanceof ServerError && e.status === 403) {
          setNeedsCode(true);
          if (credentials.code) setMessage(e.message);
          return;
        }
      } finally {
        if (active) setConnecting(false);
      }
      if (active) timer = setTimeout(sync, 1300);
    }
    void sync();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [role, credentials]);

  async function send(command: Command, onError: (message: string) => void = setMessage) {
    if (!online || pending.current) return false;
    pending.current = true;
    setSending(true);
    setMessage('');
    try {
      apply(await snapshot(token.current, command));
      return true;
    } catch (e) {
      onError(
        e instanceof ServerError
          ? e.message
          : 'No confirmation. Check the order before trying again.',
      );
      if (!(e instanceof ServerError)) setOnline(false);
      return false;
    } finally {
      pending.current = false;
      setSending(false);
    }
  }

  if (!state)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          padding: 32,
          gap: 18,
          maxWidth: 440,
          alignSelf: 'center',
          width: '100%',
        }}
      >
        {connecting ? (
          <ActivityIndicator color={colors.red} />
        ) : (
          <>
            <Text
              style={{
                fontFamily: fonts.black,
                fontSize: 29,
                letterSpacing: -1,
                color: colors.ink,
              }}
            >
              {needsCode ? 'Join this service' : 'Waiting for the kitchen'}
            </Text>
            {needsCode ? (
              <TextInput
                accessibilityLabel="Rehearsal code"
                autoCapitalize="none"
                secureTextEntry
                value={code}
                onChangeText={setCode}
                placeholder="Rehearsal code"
                style={{
                  padding: 16,
                  backgroundColor: colors.white,
                  borderRadius: 14,
                  fontSize: 17,
                }}
              />
            ) : null}
            <Text
              style={{
                fontFamily: fonts.medium,
                fontSize: 16,
                lineHeight: 23,
                color: colors.muted,
              }}
            >
              {needsCode
                ? message || 'Enter the shared code for this rehearsal.'
                : 'The order server is offline. Start it with bun run api. We’ll reconnect automatically.'}
            </Text>
            <Button
              label={needsCode ? 'Join' : 'Retry now'}
              onPress={() => {
                setConnecting(true);
                setCredentials({ code });
              }}
            />
          </>
        )}
      </View>
    );
  return (
    <Context.Provider value={{ message, state, send, busy: sending || !online }}>
      {!online || message ? (
        <View
          accessibilityRole="alert"
          style={{
            paddingHorizontal: 18,
            paddingTop: role === 'customer' ? top + 10 : 10,
            paddingBottom: 10,
            backgroundColor: colors.ink,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <Text style={{ flex: 1, fontFamily: fonts.medium, color: colors.white }}>
            {online ? message : 'Reconnecting. Orders are paused.'}
          </Text>
          {online ? (
            <Pressable accessibilityLabel="Dismiss" onPress={() => setMessage('')} hitSlop={10}>
              <X size={18} color="white" />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </Context.Provider>
  );
}
