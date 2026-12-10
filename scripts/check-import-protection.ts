import { writeFile, readFile, rm } from 'node:fs/promises';
import assert from 'node:assert/strict';

const path = 'src/routes/import-protection-check.tsx';
const tree = await readFile('src/routeTree.gen.ts', 'utf8');
try {
  await writeFile(path, `import { createFileRoute } from '@tanstack/react-router';
import { readOpportunity } from '../features/catalog/catalog.server';
export const Route = createFileRoute('/import-protection-check')({ component: () => <button onClick={() => void readOpportunity('en')}>Leak</button> });
`);
  const build = Bun.spawnSync(['bun', 'run', 'build']);
  const output = build.stdout.toString() + build.stderr.toString();
  assert.notEqual(build.exitCode, 0, 'Build must reject a surviving server-only browser import');
  assert.match(output, /Import denied in client environment/);
  console.log(output);
  console.log('Production build rejected the server-only browser import.');
} finally {
  await rm(path, { force: true });
  await writeFile('src/routeTree.gen.ts', tree);
}
