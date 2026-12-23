import { test, expect } from 'bun:test';
import type { APIRequestContext } from '@playwright/test';
import { guardApiRequests } from '../tests/fixtures/clerk-mock/network';

function client() {
  const calls: { url: unknown; options: Record<string, unknown> }[] = [];
  const transport = {
    async fetch(url: unknown, options: Record<string, unknown> = {}) { calls.push({ url, options }); return { status: () => 302 }; },
    async get(url: string) { return this.fetch(url); },
    async post(url: string) { return this.fetch(url, { method: 'POST' }); },
  };
  return { transport: transport as unknown as APIRequestContext, calls };
}

test('standalone and context API clients reject unowned origins before transport', async () => {
  for (const kind of ['standalone', 'context']) {
    const { transport, calls } = client(); let denied = 0;
    guardApiRequests(transport, 'http://127.0.0.1:4397', new Set(['http://127.0.0.1:4397']), () => { denied++; });
    await expect(transport.get('https://synthetic.invalid/')).rejects.toThrow('Fixture denies API request origin');
    await expect(transport.post('http://127.0.0.1:4398/')).rejects.toThrow('Fixture denies API request origin');
    expect(calls, kind).toHaveLength(0); expect(denied).toBe(2);
  }
});

test('allowed API transport cannot follow a redirect or retry, even with caller overrides', async () => {
  const { transport, calls } = client();
  guardApiRequests(transport, 'http://127.0.0.1:4397', new Set(['http://127.0.0.1:4397']), () => { throw new Error('Unexpected denial'); });
  expect((await transport.fetch('/redirect', { maxRedirects: 20, maxRetries: 3 })).status()).toBe(302);
  expect(calls).toEqual([{ url: '/redirect', options: { maxRedirects: 0, maxRetries: 0 } }]);
});
