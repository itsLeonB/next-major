import { writeFile, readFile, rm } from 'node:fs/promises';
import assert from 'node:assert/strict';

const path = 'src/routes/import-protection-check.tsx';
const tree = await readFile('src/routeTree.gen.ts', 'utf8');
try {
  for (const [module, name, call] of [
    ['db/catalog.server', 'readOpportunity', "readOpportunity('en')"],
    ['db/calendar.server', 'readCalendar', "readCalendar('en')"],
    ['features/auth/session.server', 'readSession', 'readSession()'],
    ['features/plans/plans.server', 'listPlans', "listPlans('not-a-session')"],
    ['db/plans.store.server', 'selectPlans', "selectPlans(null as never, 'not-an-owner')"],
    ['db/lifecycle.store.server', 'changePlanLifecycle', "changePlanLifecycle(null as never, 'not-an-owner', 'plan', { action: 'undo' })"],
    ['db/goals.store.server', 'readGoals', "readGoals(null as never, 'not-an-owner')"],
    ['db/tasks.store.server', 'selectTasks', "selectTasks(null as never, 'not-an-owner')"],
    ['db/personal-events.store.server', 'selectEvents', "selectEvents(null as never, 'not-an-owner')"],
    ['db/private-opportunities.store.server', 'createPrivate', "createPrivate(null as never, 'not-an-owner', null as never)"],
    ['db/catalog-publication.server', 'publishCatalog', 'publishCatalog(null as never, [], {})'],
  ]) {
    await writeFile(path, `import { createFileRoute } from '@tanstack/react-router';
import { ${name} } from '../${module}';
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
