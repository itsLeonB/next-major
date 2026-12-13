import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const directory = await mkdtemp(join(tmpdir(), 'tasks-focus-'));
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch();
  const entry = join(directory, 'probe.js');
  await writeFile(entry, `
    import { act, createElement as h } from ${JSON.stringify(require.resolve('react'))};
    import { createRoot } from ${JSON.stringify(require.resolve('react-dom/client'))};
    import { useTaskCompletionFocus } from ${JSON.stringify(new URL('../src/features/tasks/use-task-completion-focus.ts', import.meta.url).pathname)};
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    window.result = (async () => {
      const account = { current: 'original' };
      const root = createRoot(document.getElementById('root'));
      let controls;
      function Probe({ completed = false, all = false, done = false, linked = false, removed = false, failed = false, pending = false }) {
        const tasks = removed ? [] : [{ id: 'task', completed }];
        controls = useTaskCompletionFocus(account, tasks, failed);
        return h('div', null,
          !linked && h('button', { ref: controls.activeFilter, id: 'filter' }, done ? 'Completed' : 'To do'),
          h('button', { ref: controls.fallback, id: 'add' }, 'Add task'),
          h('input', { id: 'other', 'aria-label': 'Other control' }),
          !removed && (all || linked || (done ? completed : !completed)) && h('input', { id: 'task', type: 'checkbox', checked: completed, disabled: pending, readOnly: true }));
      }
      const render = async (props = {}) => { await act(async () => root.render(h(Probe, props))); };
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const focused = id => document.activeElement === document.getElementById(id);
      const arm = (completed = true) => {
        const element = document.getElementById('task');
        element.focus();
        controls.completionFocus.current = { sessionId: 'original', taskId: 'task', completed, element };
        return element;
      };
      const passed = [];
      try {
        await render();
        const old = arm();
        await render({ pending: true });
        await render(); // The async callback finished, but the old list is still committed.
        check(old.isConnected && controls.completionFocus.current !== null, 'cleared before list commit');
        await render({ completed: true });
        check(!old.isConnected && focused('filter'), 'removed checkbox did not return focus to filter');
        check(controls.completionFocus.current === null, 'removed operation not cleared');
        await render({ completed: true, done: true });
        const reopened = arm(false);
        await render({ done: true });
        check(!reopened.isConnected && focused('filter'), 'reopened task did not return focus to Completed');
        passed.push('post-commit removal');

        await render({ all: true });
        arm();
        await render({ completed: true, all: true });
        check(focused('task') && controls.completionFocus.current === null, 'retained checkbox lost focus or operation stayed stale');
        document.getElementById('task').blur();
        await render({ completed: true });
        check(document.activeElement === document.body, 'stale retained operation stole focus');
        passed.push('retained checkbox and stale ref');

        await render();
        arm();
        document.getElementById('other').focus();
        await render({ completed: true });
        check(focused('other'), 'completion stole user-selected focus');
        passed.push('no steal');

        await render({ linked: true });
        arm();
        await render({ linked: true, removed: true });
        check(focused('add'), 'missing filter did not use Add task');
        passed.push('linked fallback');

        for (const next of ['different', null]) {
          await render();
          arm();
          account.current = next;
          await render({ completed: true });
          check(document.activeElement === document.body && controls.completionFocus.current === null, 'old account moved focus');
          account.current = 'original';
        }
        passed.push('account switch and sign-out');

        await render();
        arm();
        await render({ failed: true });
        check(controls.completionFocus.current === null, 'failed refresh retained operation');
        document.getElementById('task').blur();
        await render({ completed: true });
        check(document.activeElement === document.body, 'failed operation stole later focus');
        passed.push('refresh failure');
        return passed;
      } finally { await act(async () => root.unmount()); }
    })();
  `);
  const bundle = await Bun.build({ entrypoints: [entry], target: 'browser', define: { 'process.env.NODE_ENV': JSON.stringify('development') } });
  assert.equal(bundle.success, true, bundle.logs.join('\n'));
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: await bundle.outputs[0].text() });
  const passed = await page.evaluate(() => (window as unknown as { result: Promise<string[]> }).result);
  assert.deepEqual(passed, ['post-commit removal', 'retained checkbox and stale ref', 'no steal', 'linked fallback', 'account switch and sign-out', 'refresh failure']);
  console.log('PASS: ' + passed.join(', '));
} finally {
  await browser?.close();
  await rm(directory, { recursive: true });
}
