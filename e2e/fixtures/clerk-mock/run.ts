import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, mkdir, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { Miniflare, Log, LogLevel, Response, convertV4MiniflareOptions } from 'miniflare';
import { importOpportunity } from '../../../scripts/import-opportunity';
import { assertNormalGraph, assertMockOutput } from './graph';

process.umask(0o077);
assert(JSON.parse(await readFile('package.json', 'utf8')).devDependencies.miniflare, 'Proof requires a direct Miniflare development dependency');
const scratch = await mkdtemp('/tmp/nextmajor-clerk-proof-');
const servers: Miniflare[] = [];
const listeners: ReturnType<typeof Bun.serve>[] = [];
// The package command starts this process without provider credentials or dotenv.
const env = {
  PATH: process.env.PATH!, HOME: join(scratch, 'home'), CI: '1', WRANGLER_SEND_METRICS: 'false',
  PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH!,
};
async function command(args: string[]) {
  const result = Bun.spawn(args, { env, stdout: 'inherit', stderr: 'inherit' });
  assert.equal(await result.exited, 0, `Command failed: ${args.slice(0, 4).join(' ')}`);
}
let attempts = 0;
const deny = () => { attempts++; return new Response('Worker egress denied', { status: 599 }); };
try {
  await mkdir(env.HOME);
  const red = process.argv.includes('--red');
  await command(['node', 'node_modules/typescript/bin/tsc', '--noEmit', '-p', 'e2e/fixtures/clerk-mock/tsconfig.json']);
  await command(['bun', '--no-env-file', 'scripts/prepare-assets.ts']);
  for (const label of red ? ['normal'] : ['normal', 'mock']) {
    await command(['node', '--import', './e2e/fixtures/clerk-mock/no-env-files.mjs', 'node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--config', `e2e/fixtures/clerk-mock/vite.${label}.ts`]);
  }
  await assert.rejects(readFile('.wrangler/deploy/config.json'), { code: 'ENOENT' });
  if (!red) await assert.rejects(readFile('.clerk-mock-proof/mock/server/wrangler.json'), { code: 'ENOENT' });
  for (const name of ['client', 'ssr']) {
    const ids: string[] = JSON.parse(await readFile(`.clerk-mock-proof/normal/${name}-graph.json`, 'utf8'));
    assertNormalGraph(ids);
    assert(ids.some(id => id.includes('@clerk/tanstack-react-start/')), `Normal ${name} must resolve real Clerk`);
    if (!red) {
      const mocked: string[] = JSON.parse(await readFile(`.clerk-mock-proof/mock/${name}-graph.json`, 'utf8'));
      assert(mocked.some(id => id.endsWith('/clerk-mock/client.tsx')), `Mock ${name} must replace client SDK`);
      if (name === 'ssr') assert(mocked.some(id => id.endsWith('/clerk-mock/server.ts')), 'Worker must replace server SDK');
      assert(!mocked.some(id => id.includes('@clerk/')), `Mock ${name} must exclude real Clerk`);
    }
  }
  assert.throws(() => assertNormalGraph(['/own/scratch/e2e/fixtures/clerk-mock/client.tsx']), /Mock in normal graph/);
  assert.throws(() => assertMockOutput('.output'), /Mock output/);
  // Exercise actual workerd outbound dispatch without making an HTTP request.
  const control = new Miniflare(convertV4MiniflareOptions({
    host: '127.0.0.1', port: 0,
    workers: [{ name: 'control', modules: true, script: 'export default { fetch() { return fetch("https://synthetic.invalid/") } }', outboundService: deny }],
    log: new Log(LogLevel.NONE),
  }));
  try {
    assert.equal((await (await control.getWorker('control')).fetch('http://localhost/')).status, 599);
    assert.equal(attempts, 1);
  } finally { await control.dispose(); }
  attempts = 0;
  for (const [label, port] of [[red ? 'normal' : 'mock', 4397], ['normal', 4398]] as const) {
    const directory = resolve(`.clerk-mock-proof/${label}`);
    const workerDirectory = join(directory, 'server');
    const modules = [join(workerDirectory, 'index.js'),
      ...(await Array.fromAsync(new Bun.Glob('**/*.js').scan(workerDirectory))).filter(file => file !== 'index.js').map(file => join(workerDirectory, file)),
    ].map(path => ({ type: 'ESModule' as const, path }));
    const mf = new Miniflare(convertV4MiniflareOptions({
      host: '127.0.0.1', port: 0, d1Persist: join(scratch, `d1-${port}`), log: new Log(LogLevel.NONE),
      workers: [{ name: `proof-${port}`, modulesRoot: workerDirectory, modules,
        compatibilityDate: '2026-12-10', compatibilityFlags: ['nodejs_compat'],
        d1Databases: { DB: `proof-${port}` }, outboundService: deny }],
    }));
    servers.push(mf);
    const db = await mf.getD1Database('DB');
    for (const file of (await readdir('drizzle')).filter(file => file.endsWith('.sql')).sort()) {
      for (const statement of (await readFile(join('drizzle', file), 'utf8')).split('--> statement-breakpoint').filter(value => value.trim())) await db.prepare(statement).run();
    }
    await importOpportunity(db as unknown as D1Database);
    const worker = await mf.getWorker(`proof-${port}`);
    // Serve built static bytes; pass every non-asset HTTP request to the actual Worker.
    listeners.push(Bun.serve({ hostname: '127.0.0.1', port, async fetch(request) {
      const pathname = new URL(request.url).pathname;
      if (pathname.startsWith('/assets/')) {
        const path = resolve(directory, 'client', '.' + pathname);
        if (!path.startsWith(join(directory, 'client') + '/')) return new globalThis.Response(null, { status: 404 });
        const file = Bun.file(path);
        return await file.exists() ? new globalThis.Response(file) : new globalThis.Response(null, { status: 404 });
      }
      return worker.fetch(request.url, {
        method: request.method, headers: Object.fromEntries(request.headers),
        body: ['GET', 'HEAD'].includes(request.method) ? undefined : new Uint8Array(await request.arrayBuffer()),
      }) as unknown as Promise<globalThis.Response>;
    } }));
  }
  await command(['node', 'node_modules/@playwright/test/cli.js', 'test', '--config', 'e2e/fixtures/clerk-mock/playwright.config.ts']);
  console.log('Proof: normal client/Worker graphs use Clerk, exclude mocks; contamination rejected; Worker egress control denied.');
} finally {
  await Promise.all(listeners.map(listener => listener.stop(true)));
  await Promise.all(servers.map(server => server.dispose()));
  await rm('.clerk-mock-proof/results', { recursive: true, force: true });
  await rm(scratch, { recursive: true, force: true });
  console.log('Proof Worker external attempts after control:', attempts);
  console.log('Proof: loopback listeners stopped; disposable D1 and browser artifacts removed.');
  assert.equal(attempts, 0, 'Worker external request attempted');
}
