import { expect, test } from 'bun:test';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withBuildWorkspace } from './workspace';

test('build workspaces are distinct and remove generated inputs after success or failure', async () => {
  const originalTree = await readFile('src/routeTree.gen.ts', 'utf8');
  const roots: string[] = [];
  const failure = new Error('deliberate build assertion failure');
  const results = await Promise.allSettled(
    [false, true].map((fail) =>
      withBuildWorkspace(async (root) => {
        roots.push(root);
        expect(await readFile(join(root, 'src/routeTree.gen.ts'), 'utf8')).toBe(originalTree);
        await writeFile(join(root, 'src/routes/import-protection-check.tsx'), 'temporary route');
        await writeFile(join(root, 'src/routeTree.gen.ts'), 'temporary generated tree');
        await mkdir(join(root, '.output'));
        await writeFile(join(root, '.output/probe'), 'temporary output');
        if (fail) throw failure;
      }),
    ),
  );
  expect(results[0]!.status).toBe('fulfilled');
  expect(results[1]).toMatchObject({ status: 'rejected', reason: failure });
  expect(new Set(roots).size).toBe(2);
  for (const root of roots) await expect(access(root)).rejects.toThrow();
  await expect(access('src/routes/import-protection-check.tsx')).rejects.toThrow();
  expect(await readFile('src/routeTree.gen.ts', 'utf8')).toBe(originalTree);
});

test('a synchronous runner exit removes only its own build workspace', async () => {
  const result = Bun.spawnSync([
    'bun',
    '--no-env-file',
    '--eval',
    `
    import { writeSync } from 'node:fs';
    import { withBuildWorkspace } from './tests/build/workspace';
    await withBuildWorkspace(async root => { writeSync(1, root); process.exit(143); });
  `,
  ]);
  expect(result.exitCode).toBe(143);
  const root = result.stdout.toString();
  expect(root).toContain('/nextmajor-import-build-');
  await expect(access(root)).rejects.toThrow();
});
