import { expect, test } from 'bun:test';

const config = new URL('../playwright.config.ts', import.meta.url).href;

for (const code of [undefined, 'ENOENT', 'EACCES']) {
  test('Playwright environment loading: ' + (code ?? 'loaded'), () => {
    const result = Bun.spawnSync(['node', '--input-type=module', '--eval', `
      import assert from 'node:assert/strict';
      import process from 'node:process';
      import { syncBuiltinESMExports } from 'node:module';
      const code = ${JSON.stringify(code)};
      const failure = Object.assign(new Error('environment loader test'), { code });
      let calls = 0;
      process.loadEnvFile = () => {
        calls++;
        if (code) throw failure;
      };
      syncBuiltinESMExports();
      let observed;
      try { await import(${JSON.stringify(config)}); }
      catch (error) { observed = error; }
      assert.equal(calls, 1);
      assert.equal(observed, code === 'EACCES' ? failure : undefined);
    `]);
    expect(result.exitCode, new TextDecoder().decode(result.stderr)).toBe(0);
  });
}
