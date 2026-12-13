"""Run from a fresh isolated worktree: python3 e2e/fixtures/check-managed-publication.py.
The Playwright child must fail; the post-worker Catalog check must pass.
"""
import json
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile

os.umask(0o077)
root = Path(__file__).resolve().parents[2]
state = root / '.wrangler'
assert not state.exists(), 'Refusing to use or remove existing .wrangler state'
assert not (root / '.env').exists(), 'Use an isolated worktree without credentials'
out = Path(tempfile.mkdtemp(prefix='nextmajor-managed-publication-'))


def run(args, name):
    with (out / (name + '.log')).open('w') as log:
        return subprocess.run(args, cwd=root, stdout=log, stderr=subprocess.STDOUT).returncode


def catalog():
    for path in state.rglob('*.sqlite'):
        with sqlite3.connect(f'file:{path}?mode=ro', uri=True) as db:
            if not db.execute("SELECT count(*) FROM sqlite_master WHERE name='catalog_opportunities'").fetchone()[0]:
                continue
            return {
                'mext': db.execute("SELECT active,json_extract(source,'$.name') FROM catalog_opportunities WHERE id='mext'").fetchall(),
                'counts': db.execute('SELECT active,count(*) FROM catalog_opportunities GROUP BY active').fetchall(),
                'triggers': db.execute("SELECT name FROM sqlite_master WHERE type='trigger'").fetchall(),
            }
    raise AssertionError('Owned disposable Catalog not found')


try:
    assert run(['bun', 'run', 'db:setup'], 'setup') == 0
    baseline = catalog()
    assert baseline['mext'] == [(1, 'MEXT Scholarship')]
    assert baseline['counts'] == [(1, 413)]
    config = out / 'playwright.config.ts'
    config.write_text(f"""import {{ defineConfig }} from '{root}/node_modules/@playwright/test';
export default defineConfig({{testDir:{json.dumps(str(out))},testMatch:'probe.spec.ts',workers:1,retries:0,forbidOnly:true,reporter:'list',use:{{trace:'off',screenshot:'off',video:'off'}},outputDir:{json.dumps(str(out / 'output'))}}});
""")
    results = []
    for scenario in ['timeout', 'exception']:
        # Start dirty so setup must restore before exposing the publication fixture.
        assert run(['bun', 'e2e/fixtures/catalog-publication.ts', 'update'], scenario + '-update') == 0
        assert run(['bun', 'e2e/fixtures/catalog-publication.ts', 'retire'], scenario + '-retire') == 0
        assert catalog()['counts'] == [(0, 12), (1, 401)]
        body = """await page.setContent('<button data-plan-filter="archived">Archive</button><dialog><button>Restore</button></dialog>');
await page.locator('dialog').evaluate((dialog: HTMLDialogElement) => dialog.showModal());
await page.locator('[data-plan-filter="archived"]').click();""" if scenario == 'timeout' else """publicationSql(\"CREATE TRIGGER reject_publication BEFORE UPDATE ON catalog_documents WHEN NEW.id='countries' BEGIN SELECT RAISE(ABORT,'late publication write failure'); END\");
throw new Error('deliberate body exception with fault trigger');"""
        (out / 'probe.spec.ts').write_text(f"""import {{ expect }} from '{root}/node_modules/@playwright/test';
import {{ test, publicationSql }} from '{root}/e2e/fixtures/managed-publication';
test('managed publication {scenario}', async ({{page, managedPublication: publish}}) => {{
const before = JSON.parse(publicationSql(\"SELECT active,json_extract(source,'$.name') AS name FROM catalog_opportunities WHERE id='mext'\").toString());
expect(before[0].results).toEqual([{{active:1,name:'MEXT Scholarship'}}]);
publish('update'); publish('retire');
{body}
}});
""")
        command = ['bun', 'run', 'test:e2e', '--config=' + str(config), '--update-snapshots=none']
        code = run(command, scenario)
        log = (out / (scenario + '.log')).read_text()
        if scenario == 'timeout':
            assert 'Test timeout of 30000ms exceeded' in log
            assert '[data-plan-filter="archived"]' in log
        else:
            assert 'deliberate body exception with fault trigger' in log
        after = catalog()
        restored = after == baseline
        results.append({'scenario': scenario, 'command': command, 'playwrightExit': code, 'catalog': after, 'restored': restored})
        (out / 'result.json').write_text(json.dumps(results, indent=2))
        print(json.dumps(results[-1]))
        assert code == 1, 'The deliberate failure must remain a failed Playwright test'
        assert restored, 'Managed teardown did not restore the Catalog or remove its fault trigger'
    (out / 'probe.spec.ts').write_text(f"""import {{ test, publicationSql }} from '{root}/e2e/fixtures/managed-publication';
test('restore failure must fail the test', async ({{managedPublication: publish}}) => {{
publish('update'); publish('retire');
publicationSql(\"CREATE TRIGGER reject_restore BEFORE UPDATE ON catalog_opportunities WHEN json_extract(NEW.source,'$.name')='MEXT Scholarship' BEGIN SELECT RAISE(ABORT,'deliberate restore failure'); END\");
}});
""")
    code = run(command, 'restore-failure')
    assert code == 1
    assert 'deliberate restore failure' in (out / 'restore-failure.log').read_text()
    assert catalog()['mext'] == [(0, 'Reviewed MEXT')]
    assert run(['bunx', 'wrangler', 'd1', 'execute', 'nextmajor-local', '--local', '--command', 'DROP TRIGGER reject_restore'], 'remove-restore-fault') == 0
    assert run(['bun', 'e2e/fixtures/catalog-publication.ts', 'restore'], 'recover-restore-fault') == 0
    assert catalog() == baseline
    results.append({'scenario': 'restore-failure', 'playwrightExit': code, 'surfaced': True, 'independentRecovery': True})
    (out / 'result.json').write_text(json.dumps(results, indent=2))
    print('PASS: timeout/exception cleanup and surfaced restore failure; evidence ' + str(out))
finally:
    shutil.rmtree(state, ignore_errors=True)
