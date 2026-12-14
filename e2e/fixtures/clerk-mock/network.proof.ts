import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { installBrowserGuards, registerOwnedReference } from './network';

test('browser guards deny external HTTP/WebSocket and allow only registered owned reference servers', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  let denied = 0;
  const server = createServer((_request, response) => response.end('<h1>Owned reference</h1>'));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await installBrowserGuards(context, baseURL!, () => { denied++; });
    const page = await context.newPage();
    await page.goto(baseURL! + '/plans?lang=en');
    const httpDenied = await page.evaluate(async () => {
      try { await fetch('https://synthetic.invalid/'); return false; } catch { return true; }
    });
    expect(httpDenied).toBe(true); expect(denied).toBe(1);
    await page.evaluate(() => new Promise<void>(resolve => {
      const socket = new WebSocket('wss://synthetic.invalid/'); socket.onclose = () => resolve();
    }));
    expect(denied).toBe(2);
    registerOwnedReference(context, server);
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing owned port');
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await expect(page.getByRole('heading', { name: 'Owned reference' })).toBeVisible();
    expect(denied).toBe(2);
    expect(() => registerOwnedReference(context, createServer())).toThrow('Reference server must own');
    await context.close();
    expect(() => registerOwnedReference(context, server)).toThrow('Reference context must have');
  } finally {
    await context.close();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
