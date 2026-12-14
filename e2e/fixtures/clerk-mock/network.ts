import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { BrowserContext } from '@playwright/test';

const ownedOrigins = new WeakMap<BrowserContext, Set<string>>();
export function registerOwnedReference(context: BrowserContext, server: Server) {
  const address = server.address();
  assert(server.listening && address && typeof address !== 'string' && address.address === '127.0.0.1' && address.port > 0, 'Reference server must own a listening HTTP loopback port');
  const origins = ownedOrigins.get(context);
  assert(origins, 'Reference context must have fixture network guards');
  const origin = `http://127.0.0.1:${address.port}`;
  origins.add(origin);
  server.once('close', () => origins.delete(origin));
}
export async function installBrowserGuards(context: BrowserContext, origin: string, denied: () => void) {
  const allowed = new Set([origin]);
  ownedOrigins.set(context, allowed);
  context.once('close', () => { allowed.clear(); ownedOrigins.delete(context); });
  await context.routeWebSocket('**/*', socket => { denied(); socket.close({ code: 1008, reason: 'Fixture denies WebSocket egress' }); });
  await context.route('**/*', route => {
    if (allowed.has(new URL(route.request().url()).origin)) return route.continue();
    denied(); return route.abort('blockedbyclient');
  });
}
