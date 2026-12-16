import { expect } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Command, Role, State } from '../src/domain/model';
import { startServer } from '../server/http';

type Api = ReturnType<typeof startServer>;
const servers = new Set<Api>();
const tempDirs: string[] = [];

export function launch(options: Partial<Parameters<typeof startServer>[0]> = {}) {
  const api = startServer({ filename: ':memory:', ...options });
  servers.add(api);
  return api;
}

export function temporaryDirectory() {
  const dir = mkdtempSync(join(tmpdir(), 'supper-tests-'));
  tempDirs.push(dir);
  return dir;
}

export async function cleanup() {
  for (const server of servers) await server.stop();
  servers.clear();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true });
}

export async function stop(server: Api) {
  await server.stop();
  servers.delete(server);
}

export async function post(server: Api, path: string, input: unknown, token?: string) {
  return fetch(new URL(path, server.url), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(input),
  });
}

export function client(server: Api, token: string) {
  return {
    token,
    raw: (command: unknown) => post(server, 'commands', command, token),
    async send(command: Command): Promise<State> {
      const response = await post(server, 'commands', command, token);
      expect(response.status).toBe(200);
      return response.json();
    },
    async state(): Promise<State> {
      const res = await fetch(new URL('state', server.url), {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.status).toBe(200);
      return res.json();
    },
  };
}

export async function session(api: Api, role: Role) {
  const res = await post(api, 'session', { role });
  expect(res.status).toBe(200);
  const info = await res.json();
  expect(info.role).toBe(role);
  return client(api, info.token);
}

export const place = {
  type: 'place',
  address: '55 Stewart St',
  requestId: 'request-1',
  lines: [
    { itemId: 'pepperoni', quantity: 1 },
    { itemId: 'lemonade', quantity: 2 },
  ],
} satisfies Command;
