import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
import programs from '../assets/programs.json' with { type: 'json' };
import countries from '../assets/countries.json' with { type: 'json' };

for (const lang of ['id', 'en'] as const) {
  test('the full public Catalog paginates real D1 Opportunities: ' + lang, async ({ page }) => {
    await page.goto('/explore?lang=' + lang);
    await expect(page.getByRole('status').first()).toHaveText(lang === 'en' ? `${programs.length} opportunities` : `${programs.length} peluang`);
    const firstPage = programs.slice(0, 12);
    await expect(page.getByRole('article')).toHaveCount(firstPage.length);
    for (const source of firstPage) await expect(page.getByRole('article', { name: source.name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: lang === 'en' ? 'Next' : 'Berikutnya', exact: true }).click();
    for (const source of programs.slice(12, 24)) await expect(page.getByRole('article', { name: source.name, exact: true })).toBeVisible();
  });
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`search, filters, ranking order and reset: ${lang}-${viewport.width}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/explore?lang=' + lang);
      const search = page.getByRole('searchbox');
      await search.fill('  MEXT  ');
      await expect(page.getByRole('article', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
      await expect(search).toBeFocused();
      await search.fill('<script>no-such-opportunity</script>');
      await expect(page.getByRole('article')).toHaveCount(0);
      await expect(page.getByRole('status')).toHaveText(lang === 'en' ? '0 opportunities' : '0 peluang');
      await page.getByRole('button', { name: lang === 'en' ? 'Reset filters' : 'Reset filter', exact: true }).click();
      await expect(search).toHaveValue(''); await expect(search).toBeFocused();
      const filter = page.getByRole('button', { name: lang === 'en' ? 'Filters' : 'Filter', exact: true });
      await filter.click();
      await expect(filter).toHaveAttribute('aria-expanded', 'true');
      await page.getByLabel(lang === 'en' ? 'Destination' : 'Negara tujuan', { exact: true }).selectOption('japan');
      await page.getByLabel(lang === 'en' ? 'Degree level' : 'Jenjang studi', { exact: true }).selectOption('S2');
      await page.getByLabel(lang === 'en' ? 'Sort results' : 'Urutkan hasil', { exact: true }).selectOption('qs');
      await page.getByRole('button', { name: lang === 'en' ? 'Apply filters' : 'Terapkan filter', exact: true }).click();
      const expected = programs.filter(p => p.country === 'japan' && p.levels.some(level => level === 'S2')).sort((a,b) => ((('qsRankNumber' in a ? a.qsRankNumber : Infinity) ?? Infinity) - (('qsRankNumber' in b ? b.qsRankNumber : Infinity) ?? Infinity)) || a.name.localeCompare(b.name, lang === 'en' ? 'en-GB' : 'id-ID'));
      await expect(page.getByRole('status')).toHaveText(lang === 'en' ? `${expected.length} opportunities` : `${expected.length} peluang`);
      await expect(filter).toBeFocused();
      await expect(filter).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByRole('article')).toHaveCount(Math.min(expected.length, 12));
      await expect(page.getByRole('article').first()).toHaveAccessibleName(expected[0]!.name);
      await expect(page.locator('[aria-live=polite]').last()).toContainText(lang === 'en' ? 'Filters applied.' : 'Filter diterapkan.');
      await page.getByRole('button', { name: (lang === 'en' ? 'Remove filter ' : 'Hapus filter ') + (lang === 'en' ? 'Japan' : 'Jepang'), exact: true }).click();
      await expect(filter).toBeFocused();
      await page.getByRole('button', { name: lang === 'en' ? 'Clear all' : 'Hapus semua', exact: true }).click();
      await expect(page.getByRole('status')).toContainText(String(programs.length));
      await expect(search).toBeFocused();
      await filter.click();
      await page.getByLabel(lang === 'en' ? 'Destination' : 'Negara tujuan', { exact: true }).selectOption('uk');
      await page.getByRole('button', { name: lang === 'en' ? 'Reset choices' : 'Reset pilihan', exact: true }).click();
      await expect(page.getByLabel(lang === 'en' ? 'Destination' : 'Negara tujuan', { exact: true })).toHaveValue('');
      await expect(page.getByLabel(lang === 'en' ? 'Destination' : 'Negara tujuan', { exact: true })).toBeFocused();
    });

    test(`public comparisons retain selection across pages and enforce 2–3 choices: ${lang}-${viewport.width}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/explore?lang=' + lang);
      const choices = programs.slice(0, 4);
      const checkbox = (id: string) => page.getByRole('article', { name: programs.find(p => p.id === id)!.name, exact: true }).getByRole('checkbox');
      await checkbox(choices[0]!.id).focus(); await page.keyboard.press('Space');
      const tray = page.getByRole('complementary', { name: lang === 'en' ? 'Comparison selection' : 'Pilihan perbandingan' });
      await expect(tray.getByRole('button', { name: lang === 'en' ? 'Compare' : 'Bandingkan', exact: true })).toBeDisabled();
      await checkbox(choices[1]!.id).check(); await checkbox(choices[2]!.id).check();
      await checkbox(choices[3]!.id).click();
      await expect(checkbox(choices[3]!.id)).not.toBeChecked();
      await expect(page.getByRole('alert')).toHaveText(lang === 'en' ? 'Choose up to 3 opportunities to keep the comparison clear.' : 'Pilih maksimal 3 peluang agar perbandingan tetap jelas.');
      await page.getByRole('button', { name: lang === 'en' ? 'Next' : 'Berikutnya', exact: true }).click();
      await expect(page.getByRole('region', { name: lang === 'en' ? 'Study opportunities' : 'Peluang studi' })).toBeFocused();
      await page.getByRole('button', { name: lang === 'en' ? 'Previous' : 'Sebelumnya', exact: true }).click();
      await expect(checkbox(choices[0]!.id)).toBeChecked();
      const compare = tray.getByRole('button', { name: lang === 'en' ? 'Compare (3)' : 'Bandingkan (3)', exact: true });
      await compare.focus(); await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: lang === 'en' ? 'More informed choices.' : 'Pilihan yang lebih matang.', exact: true })).toBeFocused();
      for (const source of choices.slice(0,3)) {
        await expect(dialog.getByRole('columnheader', { name: source.name })).toBeVisible();
        const content = lang === 'en' ? source.en : source;
        await expect(dialog.getByRole('cell', { name: content.funding, exact: true })).toBeVisible();
        await expect(dialog.getByRole('link', { name: new RegExp(source.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toHaveAttribute('href', source.url);
      }
      await page.keyboard.press('Escape'); await expect(compare).toBeFocused();
      await tray.getByRole('button', { name: lang === 'en' ? 'Clear comparison selection' : 'Bersihkan pilihan perbandingan', exact: true }).click();
      await expect(tray).not.toBeVisible(); await expect(page.getByRole('searchbox')).toBeFocused();
      await expect(checkbox(choices[0]!.id)).not.toBeChecked();
    });

    test(`destinations and every sort remain public: ${lang}-${viewport.width}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const writes: string[] = [];
      page.on('request', request => { if (request.url().includes('/_serverFn/') && request.method() !== 'GET') writes.push(request.url()); });
      await page.goto('/explore?lang=' + lang);
      const destinations = page.getByRole('button', { name: lang === 'en' ? 'Destinations' : 'Negara tujuan', exact: true });
      await destinations.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { level: 3 })).toHaveCount(new Set(programs.map(p => p.country)).size);
      await dialog.getByRole('button').filter({ has: page.getByRole('heading', { name: lang === 'en' ? countries.usa.en : countries.usa.name, exact: true }) }).click();
      const expected = programs.filter(p => p.country === 'usa');
      await expect(page.getByRole('status')).toContainText(String(expected.length));
      await expect(page.getByRole('main')).toBeFocused();
      for (const sort of ['name','the','qs','recommended'] as const) {
        await page.getByRole('button', { name: lang === 'en' ? 'Filters' : 'Filter', exact: true }).click();
        await page.getByLabel(lang === 'en' ? 'Sort results' : 'Urutkan hasil', { exact: true }).selectOption(sort);
        await page.getByRole('button', { name: lang === 'en' ? 'Apply filters' : 'Terapkan filter', exact: true }).click();
        const rank = (p: typeof expected[number]) => sort === 'the' ? ('theRankNumber' in p ? p.theRankNumber : Infinity) ?? Infinity : ('qsRankNumber' in p ? p.qsRankNumber : Infinity) ?? Infinity;
        const ordered = sort === 'recommended' ? expected : [...expected].sort((a,b) => (sort === 'name' ? 0 : rank(a) - rank(b)) || a.name.localeCompare(b.name, lang === 'en' ? 'en-GB' : 'id-ID'));
        await expect(page.getByRole('article').first()).toHaveAccessibleName(ordered[0]!.name);
        for (const source of ordered.slice(0,12)) await expect(page.getByRole('article', { name: source.name, exact: true })).toBeVisible();
      }
      await page.getByRole('article').first().getByRole('button', { name: /^(Simpan|Save) / }).click();
      await expect(page.getByRole('dialog')).toContainText(lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email');
      expect(writes).toEqual([]);
      expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    });

    test(`university rankings, unknown levels, official links and source notes: ${lang}-${viewport.width}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const source = programs.find(p => p.type === 'university' && !p.levels.length && 'theRank' in p && p.theRank)!;
      const text = lang === 'en' ? source.en : source;
      await page.goto('/explore?' + new URLSearchParams({ lang, q: source.name }));
      await catalogReady(page);
      const card = page.getByRole('article', { name: source.name, exact: true });
      await expect(card).toContainText(lang === 'en' ? 'Check study levels with the university' : 'Cek jenjang di situs kampus');
      await card.getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText(text.summary, { exact: true })).toBeVisible();
      for (const requirement of text.requirements) await expect(dialog.getByText(requirement, { exact: true })).toBeVisible();
      if ('note' in text && text.note) await expect(dialog.getByText(text.note, { exact: true })).toBeVisible();
      const link = dialog.getByRole('link', { name: lang === 'en' ? 'Official website' : 'Situs resmi', exact: true });
      await expect(link).toHaveAttribute('href', source.url); await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      if ('qsSource' in source) await expect(dialog.getByRole('link', { name: /QS World University Rankings/ })).toHaveAttribute('href', source.qsSource!);
      if ('theSource' in source) await expect(dialog.getByRole('link', { name: /Times Higher Education World University Rankings/ })).toHaveAttribute('href', source.theSource!);
    });
  }
}

for (const lang of ['id','en']) {
  test('detail and comparison save entries require login without anonymous records: ' + lang, async ({ page }) => {
    const writes: string[] = [];
    page.on('request', request => { if (request.url().includes('/_serverFn/') && request.method() !== 'GET') writes.push(request.url()); });
    await page.goto('/explore?lang=' + lang);
    await catalogReady(page);
    await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
    const save = page.getByRole('button', { name: lang === 'en' ? 'Save & start a plan' : 'Simpan & mulai rencana', exact: true });
    await save.click();
    await expect(page.getByRole('dialog').last()).toContainText(lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email');
    await page.keyboard.press('Escape'); await expect(save).toBeFocused();
    await page.keyboard.press('Escape');
    await page.getByRole('article').nth(0).getByRole('checkbox').check();
    await page.getByRole('article').nth(1).getByRole('checkbox').check();
    await page.getByRole('button', { name: lang === 'en' ? 'Compare (2)' : 'Bandingkan (2)', exact: true }).click();
    const saveChoices = page.getByRole('button', { name: lang === 'en' ? 'Save choices & continue' : 'Simpan pilihan & lanjutkan', exact: true });
    await saveChoices.click();
    await expect(page.getByRole('dialog').last()).toContainText(lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email');
    await page.keyboard.press('Escape'); await expect(saveChoices).toBeFocused();
    expect(writes).toEqual([]);
  });
}

test('route validation handles malformed inputs, unknown countries, page limits and empty search safely', async ({ page }) => {
  await page.goto('/explore?lang=en&type=invalid&sort=invalid&degree=S9&country=../outside&page=-4&q=%3Cscript%3Ebad%3C/script%3E');
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveValue('<script>bad</script>');
  await page.goto('/explore?lang=en&country=not-a-country');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?lang=en&page=100000');
  const last = programs.slice(Math.floor((programs.length - 1) / 12) * 12);
  await expect(page.getByRole('article')).toHaveCount(last.length);
  for (const p of last) await expect(page.getByRole('article', { name: p.name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await page.goto('/explore?lang=en&page=NaN&q=' + 'x'.repeat(251));
  await expect(page.getByRole('status')).toHaveText(`${programs.length} opportunities`);
  await expect(page.getByRole('searchbox')).toHaveValue('');
});
