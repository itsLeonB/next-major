import { writeFile, readFile, rm } from 'node:fs/promises';
import assert from 'node:assert/strict';

const path = 'src/routes/import-protection-check.tsx';
const tree = await readFile('src/routeTree.gen.ts', 'utf8');
try {
  for (const [module, name, call] of [
    ['catalog/catalog.server', 'readOpportunity', "readOpportunity('en')"],
    ['calendar/calendar.server', 'readCalendar', "readCalendar('en')"],
    ['auth/session.server', 'readSession', 'readSession()'],
    ['plans/plans.server', 'listPlans', "listPlans('not-a-session')"],
  ]) {
    await writeFile(path, `import { createFileRoute } from '@tanstack/react-router';
import { ${name} } from '../features/${module}';
export const Route = createFileRoute('/import-protection-check')({ component: () => <button onClick={() => void ${call}}>Leak</button> });
`);
    const build = Bun.spawnSync(['bun', 'run', 'build']);
    const output = build.stdout.toString() + build.stderr.toString();
    assert.notEqual(build.exitCode, 0, 'Build must reject a surviving server-only browser import: ' + module);
    assert.match(output, /Import denied in client environment/);
    console.log(output);
    console.log('Production build rejected the server-only browser import: ' + module);
  }
} finally {
  await rm(path, { force: true });
  await writeFile('src/routeTree.gen.ts', tree);
}
