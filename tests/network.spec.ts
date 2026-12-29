import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import {
  guardApiRequests,
  installBrowserGuards,
  registerOwnedReference,
} from './fixtures/public/network';

test('browser guards deny external HTTP/WebSocket and allow only registered owned reference servers', async ({
  browser,
  request,
  baseURL,
}) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  let denied = 0;
  let unownedHits = 0;
  const unowned = createServer((_request, response) => {
    unownedHits++;
    response.end('Not allowed');
  });
  await new Promise<void>((resolve) => unowned.listen(0, '127.0.0.1', resolve));
  const unownedAddress = unowned.address();
  if (!unownedAddress || typeof unownedAddress === 'string')
    throw new Error('Missing control port');
  const unownedOrigin = `http://127.0.0.1:${unownedAddress.port}`;
  const server = createServer((request, response) => {
    if (request.url === '/redirect') {
      response.writeHead(302, { location: unownedOrigin });
      response.end();
    } else response.end('<h1>Owned reference</h1>');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await installBrowserGuards(context, baseURL!, () => {
      denied++;
    });
    const page = await context.newPage();
    await page.goto(baseURL! + '/plans?lang=en');
    const httpDenied = await page.evaluate(async () => {
      try {
        await fetch('https://synthetic.invalid/');
        return false;
      } catch {
        return true;
      }
    });
    expect(httpDenied).toBe(true);
    expect(denied).toBe(1);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const socket = new WebSocket('wss://synthetic.invalid/');
          socket.onclose = () => resolve();
        }),
    );
    expect(denied).toBe(2);
    guardApiRequests(request, baseURL!, new Set([baseURL!]), () => {
      denied++;
    });
    await expect(request.get(unownedOrigin)).rejects.toThrow('Fixture denies API request origin');
    await expect(context.request.get(unownedOrigin)).rejects.toThrow(
      'Fixture denies API request origin',
    );
    let intercepts = 0;
    // Hydration can still send owned RPCs; count only the denied origin.
    await page.route(unownedOrigin + '/**', (route) => {
      intercepts++;
      return route.continue();
    });
    expect(
      await page.evaluate(async (url) => {
        try {
          await fetch(url);
          return false;
        } catch {
          return true;
        }
      }, unownedOrigin),
    ).toBe(true);
    expect(intercepts).toBe(0);
    expect(denied).toBe(5);
    expect(unownedHits).toBe(0);
    await page.unroute(unownedOrigin + '/**');
    await page.route('**/guard-probe', async (route) => {
      await expect(route.fetch({ url: unownedOrigin })).rejects.toThrow(
        'Fixture denies intercepted request origin',
      );
      await route.abort('blockedbyclient');
    });
    await page.evaluate(async () => {
      try {
        await fetch('/guard-probe');
      } catch {}
    });
    expect(denied).toBe(6);
    expect(unownedHits).toBe(0);
    await page.unroute('**/guard-probe');
    registerOwnedReference(context, server);
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing owned port');
    const referenceOrigin = `http://127.0.0.1:${address.port}`;
    expect(
      (await context.request.get(referenceOrigin + '/redirect', { maxRedirects: 20 })).status(),
    ).toBe(302);
    expect(unownedHits).toBe(0);
    await page.goto(referenceOrigin);
    await expect(page.getByRole('heading', { name: 'Owned reference' })).toBeVisible();
    expect(denied).toBe(6);
    expect(() => registerOwnedReference(context, createServer())).toThrow(
      'Reference server must own',
    );
    await context.close();
    expect(() => registerOwnedReference(context, server)).toThrow('Reference context must have');
  } finally {
    await context.close();
    await Promise.all(
      [server, unowned].map(
        (server) =>
          new Promise<void>((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve())),
          ),
      ),
    );
  }
});
