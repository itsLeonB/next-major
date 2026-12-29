import { test, expect } from 'bun:test';
import type { APIRequestContext, BrowserContext, Route } from '@playwright/test';
import { guardApiRequests, installBrowserGuards } from './network';

function client() {
  const calls: { url: unknown; options: Record<string, unknown> }[] = [];
  const transport = {
    async fetch(url: unknown, options: Record<string, unknown> = {}) {
      calls.push({ url, options });
      return { status: () => 302 };
    },
    async get(url: string) {
      return this.fetch(url);
    },
    async post(url: string) {
      return this.fetch(url, { method: 'POST' });
    },
  };
  return { transport: transport as unknown as APIRequestContext, calls };
}

test('standalone and context API clients reject unowned origins before transport', async () => {
  const { transport, calls } = client();
  let denied = 0;
  guardApiRequests(transport, 'http://127.0.0.1:4397', new Set(['http://127.0.0.1:4397']), () => {
    denied++;
  });
  await expect(transport.get('https://synthetic.invalid/')).rejects.toThrow(
    'Fixture denies API request origin',
  );
  await expect(transport.post('http://127.0.0.1:4398/')).rejects.toThrow(
    'Fixture denies API request origin',
  );
  expect(calls).toHaveLength(0);
  expect(denied).toBe(2);
});

test('browser guard intercepts only unowned origins, not already-handled app requests', async () => {
  let pattern: unknown,
    handler!: (route: Route) => Promise<void>,
    denied = 0;
  const context = {
    request: client().transport,
    pages: () => [],
    on() {},
    once() {},
    async routeWebSocket() {},
    async unroute() {},
    async route(match: unknown, handle: typeof handler) {
      pattern = match;
      handler = handle;
    },
  } as unknown as BrowserContext;
  await installBrowserGuards(context, 'http://127.0.0.1:4397', () => {
    denied++;
  });
  expect(typeof pattern).toBe('function');
  const matches = pattern as (url: URL) => boolean;
  expect(matches(new URL('http://127.0.0.1:4397/plans'))).toBe(false);
  expect(matches(new URL('https://synthetic.invalid/'))).toBe(true);
  expect(matches(new URL('http://127.0.0.1:4398/'))).toBe(true);
  let aborted = '';
  await handler({
    abort: async (reason: string) => {
      aborted = reason;
    },
  } as unknown as Route);
  expect(aborted).toBe('blockedbyclient');
  expect(denied).toBe(1);
});

test('allowed API transport cannot follow a redirect or retry, even with caller overrides', async () => {
  const { transport, calls } = client();
  guardApiRequests(transport, 'http://127.0.0.1:4397', new Set(['http://127.0.0.1:4397']), () => {
    throw new Error('Unexpected denial');
  });
  expect((await transport.fetch('/redirect', { maxRedirects: 20, maxRetries: 3 })).status()).toBe(
    302,
  );
  expect(calls).toEqual([{ url: '/redirect', options: { maxRedirects: 0, maxRetries: 0 } }]);
});
