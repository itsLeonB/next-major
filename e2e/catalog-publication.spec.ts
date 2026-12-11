import { test, expect } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';

const publish = (mode: 'update' | 'retire' | 'restore') => execFileSync('bun', ['e2e/fixtures/catalog-publication.ts', mode], { stdio: 'pipe' });
const sql = (command: string) => execFileSync('bunx', ['wrangler', 'd1', 'execute', 'nextmajor-local', '--local', '--command', command], { stdio: 'pipe' });

for (const lang of ['id', 'en']) for (const width of [390, 1440]) {
  test(`actual import updates and retires public discovery/detail/compare/Calendar with focus: ${lang} ${width}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 900 });
    publish('update');
    try {
      await page.goto('/explore?lang=' + lang);
      const card = page.getByRole('article', { name: 'Reviewed MEXT', exact: true });
      await expect(card).toContainText(lang === 'en' ? 'Latest reviewed card' : 'Ringkasan kartu terbaru');
      await expect(card).toContainText(lang === 'en' ? 'Last Japan' : 'Jepang terakhir');
      const details = card.getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true });
      await details.click();
      await expect(page.getByRole('dialog')).toContainText(lang === 'en' ? 'Last reviewed source note' : 'Catatan sumber terakhir');
      await page.keyboard.press('Escape'); await expect(details).toBeFocused();
      await card.getByRole('checkbox').check();
      await page.getByRole('article', { name: 'Australia Awards', exact: true }).getByRole('checkbox').check();
      const compare = page.getByRole('button', { name: lang === 'en' ? 'Compare (2)' : 'Bandingkan (2)', exact: true });
      await compare.click();
      await expect(page.getByRole('dialog').getByRole('cell', { name: lang === 'en' ? 'Last Japan' : 'Jepang terakhir', exact: true })).toBeVisible();
      await page.keyboard.press('Escape'); await expect(compare).toBeFocused();
      publish('retire'); publish('retire');
      await compare.click();
      await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
      await expect(page.getByRole('dialog').getByRole('table')).toHaveCount(0);
      await expect(page.getByRole('dialog').getByRole('button', { name: lang === 'en' ? 'Save choices & continue' : 'Simpan pilihan & lanjutkan', exact: true })).toHaveCount(0);
      await page.keyboard.press('Escape'); await expect(compare).toBeFocused();
      // A fresh detail request must not expose retained rows through an old discovery card.
      await details.click();
      await page.getByRole('dialog').getByRole('button', { name: lang === 'en' ? 'Try again' : 'Coba lagi', exact: true }).click();
      await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
      await expect(page.getByRole('dialog').getByRole('link', { name: lang === 'en' ? 'Official website' : 'Situs resmi', exact: true })).toHaveCount(0);
      await expect(page.getByRole('dialog').getByRole('button', { name: lang === 'en' ? 'Save & start a plan' : 'Simpan & mulai rencana', exact: true })).toHaveCount(0);
      await page.keyboard.press('Escape'); await expect(details).toBeFocused();
      await page.reload();
      await expect(page.getByRole('article', { name: /MEXT/ })).toHaveCount(0);
      await page.goto('/?lang=' + lang);
      await expect(page.getByRole('article', { name: /MEXT/ })).toHaveCount(0);
      await page.goto(`/calendar?lang=${lang}&year=2026&month=5&q=MEXT`);
      await expect(page.getByRole('article')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    } finally { publish('restore'); }
  });
}

for (const lang of ['id', 'en']) {
  test('a real late import failure leaves old public pages usable and a corrected import recovers: ' + lang, async ({ page, request }) => {
    test.setTimeout(120_000);
    // The trigger only fails once earlier Opportunity writes have changed MEXT.
    sql("CREATE TRIGGER reject_publication BEFORE UPDATE ON catalog_documents WHEN NEW.id='countries' AND json_extract((SELECT source FROM catalog_opportunities WHERE id='mext'),'$.name')='Reviewed MEXT' BEGIN SELECT RAISE(ABORT,'late publication write failure'); END");
    try {
      const failed = spawnSync('bun', ['e2e/fixtures/catalog-publication.ts', 'update'], { encoding: 'utf8' });
      expect(failed.status).not.toBe(0); expect(failed.stderr).toContain('late publication write failure');
      const html = await request.get('/explore?lang=' + lang);
      expect(html.ok()).toBe(true); expect(await html.text()).toContain('MEXT Scholarship'); expect(await html.text()).not.toContain('Reviewed MEXT');
      await page.goto('/explore?lang=' + lang);
      const card = page.getByRole('article', { name: 'MEXT Scholarship', exact: true });
      await expect(card).toBeVisible();
      await card.getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
      await expect(page.getByRole('dialog').getByRole('link', { name: lang === 'en' ? 'Official website' : 'Situs resmi', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await page.goto(`/calendar?lang=${lang}&year=2026&month=5&q=MEXT`);
      await expect(page.getByRole('article').filter({ hasText: 'MEXT' }).first()).toBeVisible();
      sql('DROP TRIGGER reject_publication'); publish('update');
      await page.goto('/explore?lang=' + lang);
      await expect(page.getByRole('article', { name: 'Reviewed MEXT', exact: true })).toBeVisible();
    } finally { sql('DROP TRIGGER IF EXISTS reject_publication'); publish('restore'); }
  });
}
