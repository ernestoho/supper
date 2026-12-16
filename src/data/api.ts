import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { Role, State, Command } from '../domain/model';

function defaultOrigin() {
  if (Platform.OS === 'web' && !__DEV__) return window.location.origin;
  return Platform.OS === 'android' ? 'http://10.0.2.2:8787' : 'http://127.0.0.1:8787';
}
export const origin = process.env.EXPO_PUBLIC_SUPPER_API || defaultOrigin();

export class ServerError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, token?: string, payload?: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(origin + path, {
      signal: controller.signal,
      method: payload ? 'POST' : 'GET',
      headers: {
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(payload ? { 'Content-Type': 'application/json' } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const data = await response.json();
    if (!response.ok) throw new ServerError(response.status, data.error);
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export function snapshot(token: string, command?: Command) {
  return request<State>(command ? '/commands' : '/state', token, command);
}

export async function connect(role: Role, code: string) {
  const seat =
    Platform.OS === 'web' && /^supper-seat-[0-4]$/.test(window.name) ? window.name + '.' : '';
  const key = seat + 'supper.' + role + '.' + origin.replace(/[^\w.-]/g, '_');
  const saved =
    Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  if (saved) {
    try {
      return { token: saved, state: await snapshot(saved) };
    } catch (e) {
      if (!(e instanceof ServerError && e.status === 401)) throw e;
    }
  }
  const { token } = await request<{ token: string }>('/session', undefined, { role, code });
  if (Platform.OS === 'web') localStorage.setItem(key, token);
  else await SecureStore.setItemAsync(key, token);
  return { token, state: await snapshot(token) };
}
