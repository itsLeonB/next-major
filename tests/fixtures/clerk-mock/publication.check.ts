import { test, expect, sql } from './fixtures';

test('publication timeout restores in teardown', async ({ page, managedPublication: publish }) => {
  await publish('update'); await publish('retire');
  await page.setContent('<button>Archive</button><dialog open><button>Restore</button></dialog>');
  await page.locator('[data-never-present]').click();
});
test('publication exception restores and removes its fault trigger', async ({ managedPublication: publish }) => {
  await publish('update'); await publish('retire');
  await sql("CREATE TRIGGER reject_publication BEFORE UPDATE ON catalog_documents WHEN NEW.id='countries' BEGIN SELECT RAISE(ABORT,'late publication write failure'); END");
  throw new Error('deliberate body exception with fault trigger');
});
test('publication restore failure stops further fixture traffic', async ({ managedPublication: publish }) => {
  await publish('update'); await publish('retire');
  await sql("CREATE TRIGGER reject_restore BEFORE UPDATE ON catalog_opportunities WHEN json_extract(NEW.source,'$.name')='MEXT Scholarship' BEGIN SELECT RAISE(ABORT,'deliberate restore failure'); END");
  expect(true).toBe(true);
});
