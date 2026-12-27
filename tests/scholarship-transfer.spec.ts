import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import { publish } from './fixtures/public/control';

test.beforeAll(async () => { await publish('catalog'); });
test.afterAll(async () => { await publish('restore'); });

test('application location cannot prove permanent residence for Invest Your Talent', async ({ page }) => {
  const search = '/explore?type=scholarship&q=Invest&country=italy&applyFrom=indonesia&noPriorTies=true&likely=true';
  await page.goto(search);
  await expect(page.getByRole('article', { name: 'Invest Your Talent in Italy', exact: true })).toHaveCount(0);
  await page.goto(search + '&detail=invest-your-talent-italy');
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Residence rules: unknown');
  await expect(detail).toContainText('Indonesian applicants must be permanently resident in Indonesia.');
  await expect(detail).not.toContainText('No legal residence required:');
  await expect(detail.getByRole('link', { name: 'investyourtalentapplication.esteri.it · checked 2026-11-07' }).first()).toHaveAttribute('href', /CALL_IYT_ENGLISH_2026.pdf$/);
});

for (const [program, name, subject] of [
  ['eth-zurich-msc-cyber-security', 'ETH Excellence Scholarship & Opportunity Programme', 'Cybersecurity'],
  ['keio-international-graduate-program-advanced-science-and-technology-masters', 'Keio Design the Future Award', 'Informatics'],
  ['peking-university-computer-science-and-technology-masters-beijing', 'Beijing Government Scholarship at Peking University', 'Computer Science'],
] as const) {
  test('a supported named course keeps its subject and Technology match: ' + program, async ({ page }) => {
    const search = '/explore?type=scholarship&likely=true&degree=S2&degreeProgramId=' + program;
    for (const field of ['', '&subject=Technology', '&subject=' + encodeURIComponent(subject)]) {
      await page.goto(search + field);
      await expect(page.getByRole('article', { name, exact: true })).toContainText('Likely Match');
    }
  });
}

test('ADB–JSP remains available to browse but fails the departure filter', async ({ page }) => {
  const search = '/explore?type=scholarship&q=ADB';
  await page.goto(search);
  const award = page.getByRole('article', { name: 'ADB–Japan Scholarship Program' });
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('dialog')).toContainText('return home and work there for at least two years');
  await page.goto(search + '&noDeparture=true&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('disputed Indonesian access excludes DAAD even with Likely Matches enabled', async ({ page }) => {
  await page.goto('/explore?type=scholarship&q=All+Academic+Disciplines&likely=true&detail=daad-all-disciplines');
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Indonesian citizenship: conflicting');
  await expect(detail).toContainText('ISIC includes Indonesia');
  await expect(detail.getByRole('link', { name: 'jadibeasiswa.id · checked 2026-12-15' })).toHaveAttribute('href', 'https://jadibeasiswa.id/beasiswa-daad/');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('the 2026 embassy route supports only a Likely Match for KAIST Data Science', async ({ page }) => {
  const search = '/explore?type=scholarship&country=korea&degree=S2&studyMode=research&subject=Technology'
    + '&teachingLanguage=English&degreeProgramId=kaist-msc-data-science&noPriorTies=true&fullFunding=true&noDeparture=true';
  await page.goto(search);
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Include Likely Matches' }).check();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  const gks = page.getByRole('article', { name: 'Global Korea Scholarship' });
  await expect(gks).toContainText('Likely Match · 2026 terms');
  await expect(page.getByRole('article')).toHaveCount(1);
  await gks.getByRole('button', { name: 'View details' }).click();
  const detail = page.getByRole('region', { name: 'Likely Match' });
  await expect(detail).toContainText('Master of Science in Data Science');
  await expect(detail).toContainText('2026 graduate call · Indonesia embassy track');
  await expect(detail).toContainText('2026 terms · No new application confirmed');
  await expect(detail).toContainText('Full Funding: supported estimate');
  await expect(detail).toContainText('Stipend: 8,280,000');
  await expect(detail).toContainText('Housing: 700,000');
  await expect(detail).toContainText('Living costs excluding housing: 4,650,000');
  await expect(detail).toContainText('Residence rules: confirmed');
  await expect(detail).toContainText('The embassy has not confirmed the interview location');
  await expect(detail.getByRole('link', { name: 'mo.kaist.ac.kr · checked 2026-11-16' })).toHaveAttribute('href', /2026-Fall.pdf$/);
});
