import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';

// Cloudflare's build plugin otherwise copies .dev.vars into preview output.
const blocked = path => /(?:^|[/\\])(?:\.env(?:\..*)?|\.dev\.vars(?:\..*)?)$/.test(path instanceof URL ? fileURLToPath(path) : String(path));
const denied = () => Object.assign(new Error('Proof excludes secret-file inputs'), { code: 'ENOENT', proofInputBlocked: true });
for (const name of ['readFileSync', 'openSync', 'accessSync', 'statSync', 'lstatSync']) {
  const original = fs[name];
  fs[name] = (path, ...args) => { if (blocked(path)) throw denied(); return original(path, ...args); };
}
const exists = fs.existsSync;
fs.existsSync = path => !blocked(path) && exists(path);
for (const name of ['readFile', 'open', 'access', 'stat', 'lstat']) {
  const original = fs[name], promise = fs.promises[name];
  fs[name] = (path, ...args) => {
    if (!blocked(path)) return original(path, ...args);
    queueMicrotask(() => args.at(-1)(denied()));
  };
  fs.promises[name] = async (path, ...args) => { if (blocked(path)) throw denied(); return promise(path, ...args); };
}
syncBuiltinESMExports();
// The marker distinguishes this guard from a real filesystem ENOENT.
assert.throws(() => fs.readFileSync('/synthetic/.env'), error => error.proofInputBlocked === true);
assert.throws(() => fs.readFileSync('/synthetic/.dev.vars.local'), error => error.proofInputBlocked === true);
await assert.rejects(fs.promises.readFile('/synthetic/.env.local'), error => error.proofInputBlocked === true);
console.log('Proof secret-file input guard: active.');
