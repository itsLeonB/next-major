import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { disposeD1 } from './dispose-d1';

for (const mode of ['success', 'setup failure', 'dispose failure'])
  test(`D1 cleanup removes only its directory after ${mode}`, async () => {
    const root = await mkdtemp(join(tmpdir(), 'nextmajor-dispose-test-'));
    const owned = join(root, 'owned');
    await mkdir(owned);
    await writeFile(join(root, 'sibling'), 'keep');
    let disposed = false;
    const proxy =
      mode === 'setup failure'
        ? undefined
        : {
            async dispose() {
              expect(await readdir(owned)).toEqual([]);
              disposed = true;
              if (mode === 'dispose failure') throw new Error('dispose failed');
            },
          };
    try {
      const result = disposeD1(proxy, owned);
      if (mode === 'dispose failure') await expect(result).rejects.toThrow('dispose failed');
      else await result;
      expect(disposed).toBe(mode !== 'setup failure');
      expect(await readdir(root)).toEqual(['sibling']);
      await disposeD1(undefined, undefined);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

test('Bun afterAll removes the D1 directory when beforeAll fails', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-dispose-test-'));
  const owned = join(root, 'owned');
  await mkdir(owned);
  const suite = join(root, 'setup-failure.test.ts');
  await writeFile(
    suite,
    `
import { beforeAll, afterAll, test } from 'bun:test';
import { disposeD1 } from ${JSON.stringify(resolve('tests/integration/fixtures/dispose-d1.ts'))};
beforeAll(() => { throw new Error('expected setup failure'); });
afterAll(() => disposeD1(undefined, ${JSON.stringify(owned)}));
test('not reached', () => {});
`,
  );
  try {
    const child = Bun.spawn(['bun', '--no-env-file', 'test', suite], {
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [code, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(code).not.toBe(0);
    expect(stdout + stderr).toContain('expected setup failure');
    expect(await readdir(root)).toEqual(['setup-failure.test.ts']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
