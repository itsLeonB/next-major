import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, mkdir, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createServer } from 'node:http';
import { publicationData } from '../catalog-publication';
import { parseArgs } from './arguments';
import { Miniflare, Log, LogLevel, Response, convertV4MiniflareOptions } from 'miniflare';
import { importOpportunity } from '../../../scripts/import-opportunity';
import { assertNormalGraph, assertMockOutput } from './graph';
import { runLifecycle } from './lifecycle';

process.umask(0o077);
assert(JSON.parse(await readFile('package.json', 'utf8')).devDependencies.miniflare, 'Proof requires a direct Miniflare development dependency');
const options = parseArgs(process.argv.slice(2));
const scratch = await mkdtemp('/tmp/nextmajor-clerk-proof-');
const lifecycle = runLifecycle();
const servers: Miniflare[] = [];
const databases = new Map<string, Awaited<ReturnType<Miniflare['getD1Database']>>>();
let controlServer: ReturnType<typeof createServer> | undefined;
let restoreFailed = false;
let verifyRestored: (() => Promise<void>) | undefined;
const listeners: ReturnType<typeof Bun.serve>[] = [];
// The package command starts this process without provider credentials or dotenv.
const env = {
  PATH: process.env.PATH!, HOME: join(scratch, 'home'), CI: '1', WRANGLER_SEND_METRICS: 'false',
  PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH!,
  NEXTMAJOR_FIXTURE_SOCKET: join(scratch, 'control.sock'),
  NEXTMAJOR_FIXTURE_PORT: String(options.port), NEXTMAJOR_NORMAL_PORT: String(options.port + 1),
};
async function command(args: string[]) {
  lifecycle.check();
  const result = Bun.spawn(args, { env, stdout: 'inherit', stderr: 'inherit' });
  lifecycle.track(result);
  try { assert.equal(await result.exited, 0, `Command failed: ${args.slice(0, 4).join(' ')}`); lifecycle.check(); }
  finally { lifecycle.track(undefined); }
}
let failure: unknown;
let attempts = 0;
const deny = () => { attempts++; return new Response('Worker egress denied', { status: 599 }); };
try {
  await mkdir(env.HOME);
  const red = options.red;
  await command(['node', 'node_modules/typescript/bin/tsc', '--noEmit', '-p', 'tests/fixtures/clerk-mock/tsconfig.json']);
  await command(['bun', '--no-env-file', 'scripts/prepare-assets.ts']);
  for (const label of red ? ['normal'] : ['normal', 'mock']) {
    await command(['node', '--import', './tests/fixtures/clerk-mock/no-env-files.mjs', 'node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--config', `tests/fixtures/clerk-mock/vite.${label}.ts`]);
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
  assert.throws(() => assertNormalGraph(['/own/scratch/tests/fixtures/clerk-mock/client.tsx']), /Mock in normal graph/);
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
  for (const [label, port] of [[red ? 'normal' : 'mock', options.port], ['normal', options.port + 1]] as const) {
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
    databases.set(port === options.port ? 'features' : 'public', db);
    for (const file of (await readdir('drizzle')).filter(file => file.endsWith('.sql')).sort()) {
      for (const statement of (await readFile(join('drizzle', file), 'utf8')).split('--> statement-breakpoint').filter(value => value.trim())) await db.prepare(statement).run();
    }
    await importOpportunity(db as unknown as D1Database);
    if (port === options.port) {
      verifyRestored = async () => {
        assert.deepEqual((await db.prepare("SELECT active,json_extract(source,'$.name') AS name FROM catalog_opportunities WHERE id='mext'").all()).results, [{ active: 1, name: 'MEXT Scholarship' }]);
        assert.deepEqual((await db.prepare('SELECT active,count(*) AS count FROM catalog_opportunities GROUP BY active').all()).results, [{ active: 1, count: 413 }]);
        assert.deepEqual((await db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()).results, []);
      };
      controlServer = createServer(async (request, response) => {
        try {
          lifecycle.check();
          assert(!restoreFailed, 'Catalog restore failed; stop the run');
          assert.equal(request.method, 'POST');
          let body = '';
          for await (const chunk of request) { body += chunk; assert(body.length < 100_000, 'IPC command too large'); }
          const { operation, value, target } = JSON.parse(body);
          assert.equal(typeof value, 'string');
          assert(target === 'features' || target === 'public', 'Unknown fixture database');
          const db = databases.get(target);
          assert(db, 'Fixture database not ready');
          let result: unknown;
          if (operation === 'sql') {
            try { result = [await db.prepare(value).all()]; }
            catch (error) { if (/^\s*DROP\s+TRIGGER/i.test(value)) restoreFailed = true; throw error; }
          }
          else {
            assert.equal(operation, 'publish');
            assert(['update', 'retire', 'restore'].includes(value));
            try { await importOpportunity(db as unknown as D1Database, publicationData(value)); }
            catch (error) { if (value === 'restore') restoreFailed = true; throw error; }
            result = [];
          }
          response.writeHead(200, { 'content-type': 'application/json' }); response.end(JSON.stringify(result));
        } catch (error) {
          response.writeHead(500, { 'content-type': 'application/json' });
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Fixture control failed' }));
        }
      });
      await new Promise<void>((resolve, reject) => { controlServer!.once('error', reject); controlServer!.listen(env.NEXTMAJOR_FIXTURE_SOCKET, resolve); });
    }
    const worker = await mf.getWorker(`proof-${port}`);
    // Serve built static bytes; pass every non-asset HTTP request to the actual Worker.
    listeners.push(Bun.serve({ hostname: '127.0.0.1', port, async fetch(request) {
      if (lifecycle.stopped || restoreFailed || attempts > 0) return new globalThis.Response('Fixture stopped', { status: 503 });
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
  if (options.publicationCheck) {
    for (const [scenario, message] of [['exception', 'deliberate body exception'], ['timeout', 'Test timeout of 30000ms exceeded'], ['restore failure', 'deliberate restore failure']]) {
      lifecycle.check();
      const child = Bun.spawn(['node', 'node_modules/@playwright/test/cli.js', 'test', '--config', 'tests/fixtures/clerk-mock/publication.config.ts', '--grep', scenario!], { env, stdout: 'pipe', stderr: 'pipe' });
      lifecycle.track(child);
      const [stdout, stderr, code] = await Promise.all([new globalThis.Response(child.stdout).text(), new globalThis.Response(child.stderr).text(), child.exited]);
      lifecycle.track(undefined); lifecycle.check();
      assert.equal(code, 1, `Expected failed ${scenario} probe`);
      assert((stdout + stderr).includes(message!), `Missing ${scenario} failure evidence`);
      if (scenario === 'restore failure') assert(restoreFailed, 'Restore failure must stop the host');
      else { assert(!restoreFailed); await verifyRestored!(); }
      console.log(`Publication ${scenario}: expected exit 1; ${scenario === 'restore failure' ? 'host stopped' : 'Catalog and triggers restored'}`);
    }
  } else {
    await command(['node', 'node_modules/@playwright/test/cli.js', 'test', '--config', options.suite === 'proof' ? 'tests/fixtures/clerk-mock/playwright.config.ts' : 'playwright.config.ts', ...(options.suite === 'public' ? ['--project=public'] : options.suite === 'features' ? ['--project=features-mocked'] : []), ...options.playwright]);
    assert(!restoreFailed, 'Catalog restore failed');
  }
  console.log('Proof: normal client/Worker graphs use Clerk, exclude mocks; contamination rejected; Worker egress control denied.');
} catch (error) { failure = error; }
finally {
  await lifecycle.finish([
    async () => {
      if (!controlServer?.listening) return;
      controlServer.closeAllConnections();
      await new Promise<void>((resolve, reject) => controlServer!.close(error => error ? reject(error) : resolve()));
    },
    ...listeners.map(listener => () => listener.stop(true)),
    ...servers.map(server => () => server.dispose()),
    () => rm('.clerk-mock-proof/results', { recursive: true, force: true }),
    () => rm(scratch, { recursive: true, force: true }),
    () => { console.log('Proof Worker external attempts after control:', attempts); assert.equal(attempts, 0, 'Worker external request attempted'); },
  ], failure);
  console.log('Proof: loopback listeners stopped; disposable D1 and browser artifacts removed.');
}
