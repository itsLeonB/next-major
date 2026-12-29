import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { APIRequestContext, BrowserContext, Page, Route } from '@playwright/test';

const ownedOrigins = new WeakMap<BrowserContext, Set<string>>();
export function registerOwnedReference(context: BrowserContext, server: Server) {
  const address = server.address();
  assert(
    server.listening &&
      address &&
      typeof address !== 'string' &&
      address.address === '127.0.0.1' &&
      address.port > 0,
    'Reference server must own a listening HTTP loopback port',
  );
  const origins = ownedOrigins.get(context);
  assert(origins, 'Reference context must have fixture network guards');
  const origin = `http://127.0.0.1:${address.port}`;
  origins.add(origin);
  server.once('close', () => origins.delete(origin));
}
export function guardApiRequests(
  client: APIRequestContext,
  origin: string,
  allowed: Set<string>,
  denied: () => void,
) {
  const fetch = client.fetch.bind(client);
  client.fetch = async (url, options) => {
    const target = new URL(typeof url === 'string' ? url : url.url(), origin);
    if (!allowed.has(target.origin)) {
      denied();
      throw new Error('Fixture denies API request origin');
    }
    return fetch(url, { ...options, maxRedirects: 0, maxRetries: 0 });
  };
}

function guardRouting(
  target: Pick<Page, 'route' | 'unroute'>,
  allowed: Set<string>,
  denied: () => void,
) {
  const register = target.route.bind(target),
    unregister = target.unroute.bind(target);
  type Handler = Parameters<Page['route']>[1];
  const handlers = new Map<Handler, Set<Handler>>();
  const routes = new WeakSet<Route>();
  target.route = (pattern, handler, options) => {
    const wrapped: Handler = async (route, request) => {
      const check = (url: string) => {
        if (!allowed.has(new URL(url, request.url()).origin)) {
          denied();
          throw new Error('Fixture denies intercepted request origin');
        }
      };
      if (!allowed.has(new URL(request.url()).origin)) {
        denied();
        await route.abort('blockedbyclient');
        return;
      }
      if (!routes.has(route)) {
        routes.add(route);
        for (const method of ['continue', 'fallback'] as const) {
          const send = route[method].bind(route);
          route[method] = async (options) => {
            check(options?.url ?? request.url());
            return send(options);
          };
        }
        const fetch = route.fetch.bind(route),
          fulfill = route.fulfill.bind(route);
        route.fetch = async (options) => {
          check(options?.url ?? request.url());
          return fetch({ ...options, maxRedirects: 0, maxRetries: 0 });
        };
        route.fulfill = async (options) => {
          const headers = options?.headers ?? options?.response?.headers();
          const location = Object.entries(headers ?? {}).find(
            ([name]) => name.toLowerCase() === 'location',
          )?.[1];
          if (location) check(location);
          return fulfill(options);
        };
      }
      await handler(route, request);
    };
    const registered = handlers.get(handler) ?? new Set<Handler>();
    registered.add(wrapped);
    handlers.set(handler, registered);
    return register(pattern, wrapped, options);
  };
  target.unroute = async (pattern, handler) => {
    if (!handler) return unregister(pattern);
    for (const wrapped of handlers.get(handler) ?? [handler]) await unregister(pattern, wrapped);
  };
}

export async function installBrowserGuards(
  context: BrowserContext,
  origin: string,
  denied: () => void,
) {
  const allowed = new Set([origin]);
  ownedOrigins.set(context, allowed);
  guardApiRequests(context.request, origin, allowed, denied);
  context.on('page', (page) => guardRouting(page, allowed, denied));
  for (const page of context.pages()) guardRouting(page, allowed, denied);
  context.once('close', () => {
    allowed.clear();
    ownedOrigins.delete(context);
  });
  await context.routeWebSocket('**/*', (socket) => {
    denied();
    socket.close({ code: 1008, reason: 'Fixture denies WebSocket egress' });
  });
  // shortcut: native browser redirects can bypass routes; use a transport proxy if tests add redirecting app endpoints.
  await context.route(
    (url) => !allowed.has(url.origin),
    (route) => {
      denied();
      return route.abort('blockedbyclient');
    },
  );
  guardRouting(context, allowed, denied);
}
