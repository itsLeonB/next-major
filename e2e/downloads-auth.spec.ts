import { test, expect, type Page, type Download, type Request } from '@playwright/test';
import { clerkSetup, setupClerkTestingToken } from '@clerk/testing/playwright';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const publishableKey = process.env.VITE_CLERK_PUBLISHABLE_KEY, secretKey = process.env.CLERK_SECRET_KEY;
const studentA = process.env.CLERK_TEST_STUDENT_A, studentB = process.env.CLERK_TEST_STUDENT_B;
const available = Boolean(publishableKey && secretKey && studentA && studentB);
const isPrivateRead = (request: Request) => request.method() === 'GET' && request.url().includes('/_serverFn/') && decodeURIComponent(request.url()).includes('initiatingSessionId');
const personal = (page: Page) => page.getByRole('region',{ name: /Your personal dates|Jadwal pribadimu/ });
async function text(file: Download) { expect(await file.failure()).toBeNull(); return readFile((await file.path())!,'utf8'); }
async function download(page: Page, action: () => Promise<unknown>) { const pending = page.waitForEvent('download'); await action(); return pending; }
test.use({ trace: 'off' }); // Never record real session tokens.
test.describe('private downloads: real Clerk email-code sessions and local D1', () => {
  test.skip(!available,'OWNER-DEFERRED: NOT RUN without real development Clerk keys and two controlled Students. No fake sessions.');
  test.beforeAll(async () => {
    expect(publishableKey?.startsWith('pk_test_')).toBe(true); expect(secretKey?.startsWith('sk_test_')).toBe(true);
    expect(/\+clerk_test[^@]*@/.test(studentA!)).toBe(true); expect(/\+clerk_test[^@]*@/.test(studentB!)).toBe(true); expect(studentA).not.toBe(studentB);
    await clerkSetup({ publishableKey,secretKey });
  });
  test.beforeEach(() => execFileSync('bunx',['wrangler','d1','execute','nextmajor-local','--local','--command','DELETE FROM personal_events; DELETE FROM tasks; DELETE FROM plans; DELETE FROM awards'],{ stdio: 'pipe' }));
  async function login(page: Page, email: string, lang = 'en') {
    await setupClerkTestingToken({ page }); await page.goto('/plans?lang=' + lang);
    await page.getByRole('button',{ name: lang === 'en' ? 'Get started' : 'Mulai',exact: true }).click();
    const dialog = page.getByRole('dialog'); await dialog.getByRole('textbox',{ name: 'Email',exact: true }).fill(email);
    await dialog.getByRole('button',{ name: lang === 'en' ? 'Send email code' : 'Kirim kode email',exact: true }).click();
    await dialog.getByRole('textbox',{ name: lang === 'en' ? 'Verification code' : 'Kode verifikasi',exact: true }).fill('424242');
    await dialog.getByRole('button',{ name: lang === 'en' ? 'Verify code' : 'Verifikasi kode',exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  async function prepare(page: Page, lang = 'en') {
    await page.goto('/explore?lang=' + lang);
    await page.getByRole('button',{ name: (lang === 'en' ? 'Save ' : 'Simpan ') + 'MEXT Scholarship',exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: lang === 'en' ? 'Saved.' : 'Tersimpan.' })).toBeVisible();
    await page.goto('/plans?lang=' + lang); await page.getByRole('link',{ name: lang === 'en' ? 'Open plan' : 'Buka rencana',exact: true }).click();
    const plan = page.getByRole('dialog',{ name: 'MEXT Scholarship',exact: true });
    await plan.getByRole('checkbox',{ name: lang === 'en' ? 'Review official requirements' : 'Pelajari syarat resmi',exact: true }).check();
    await expect(plan.getByRole('checkbox').first()).toBeEnabled();
    const target = plan.getByLabel(lang === 'en' ? 'Personal preparation target' : 'Target persiapan pribadi',{ exact: true });
    await target.fill('2026-07-15'); await expect(target).toBeEnabled();
    await plan.getByRole('textbox',{ name: lang === 'en' ? 'Notes to yourself' : 'Catatan untuk dirimu',exact: true }).fill('日本語, notes; path\\file\nSecond line.');
    await plan.getByRole('button',{ name: lang === 'en' ? 'Save notes' : 'Simpan catatan',exact: true }).click();
    await expect(plan.getByRole('status').filter({ hasText: lang === 'en' ? 'Notes saved to your account.' : 'Catatan tersimpan di akunmu.' })).toBeVisible();
    await plan.getByRole('button',{ name: lang === 'en' ? 'Add task' : 'Tambah tugas',exact: true }).click();
    let dialog = page.getByRole('dialog').last();
    await dialog.getByRole('textbox',{ name: lang === 'en' ? 'Task title' : 'Nama tugas' }).fill('Ask for a reference');
    await dialog.getByLabel(lang === 'en' ? 'Due date · optional' : 'Tanggal target · opsional',{ exact: true }).fill('2026-07-14');
    await dialog.getByRole('button',{ name: lang === 'en' ? 'Save task' : 'Simpan tugas',exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(1); return plan;
  }
  async function addEvent(page: Page, title = 'Private A interview', timed = false) {
    await personal(page).getByRole('button',{ name: 'Add event',exact: true }).click();
    const dialog = page.getByRole('dialog'); await dialog.getByRole('textbox',{ name: 'Event title' }).fill(title);
    await dialog.getByLabel('Start date',{ exact: false }).fill('2026-07-14'); await dialog.getByLabel('End date · optional',{ exact: true }).fill('2026-07-15');
    await dialog.getByRole('textbox',{ name: 'Notes · optional',exact: true }).fill(title + ': notes, 日本語; path\\file\nNext line.');
    await dialog.getByRole('textbox',{ name: 'Location · optional',exact: true }).fill('Hall & online');
    await dialog.getByRole('textbox',{ name: 'Event link · optional',exact: true }).fill('https://example.org/fair');
    if (timed) { await dialog.getByRole('checkbox',{ name: 'All day',exact: true }).uncheck(); await dialog.getByLabel('Start time',{ exact: true }).fill('23:30'); await dialog.getByLabel('End time · optional',{ exact: true }).fill('00:15'); }
    await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(dialog).toHaveCount(0);
  }
  for (const lang of ['id','en'] as const) for (const width of [390,1440]) test(`actual summary/template bytes, legacy appearance, nested focus and both entry points: ${width}-${lang}`,async ({ page }) => {
    await page.setViewportSize({ width,height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await login(page,studentA!,lang); const plan = await prepare(page,lang);
    const response = page.waitForResponse(response => isPrivateRead(response.request()));
    let file = await download(page,() => plan.getByRole('button',{ name: lang === 'en' ? 'Download plan summary' : 'Unduh ringkasan rencana',exact: true }).click());
    expect(file.suggestedFilename()).toBe(lang === 'en' ? 'NextMajor_Plan_mext.txt' : 'NextMajor_Rencana_mext.txt');
    expect(await text(file)).toBe(await readFile(`e2e/reference/downloads/${file.suggestedFilename()}`,'utf8'));
    const privateResponse = await response; expect(privateResponse.headers()['cache-control']).toContain('private'); expect(privateResponse.headers()['cache-control']).toContain('no-store');
    const trigger = plan.getByRole('button',{ name: lang === 'en' ? 'Need help with your essay?' : 'Butuh bantuan menulis esai?',exact: true });
    await trigger.click(); const outline = page.getByRole('dialog',{ name: lang === 'en' ? 'Start with a real story.' : 'Mulai dari cerita yang nyata.',exact: true });
    await expect(outline.getByRole('heading',{ name: lang === 'en' ? 'Start with a real story.' : 'Mulai dari cerita yang nyata.',exact: true })).toBeFocused();
    await page.evaluate(() => document.fonts.ready);
    await expect(outline.locator('.whitespace-pre-wrap')).toHaveScreenshot(['downloads',`${width}-${lang}-template.png`]);
    await expect(page.locator('[role="dialog"][inert]')).toHaveCount(1);
    file = await download(page,() => outline.getByRole('button',{ name: lang === 'en' ? 'Download outline' : 'Unduh kerangka',exact: true }).click());
    expect(file.suggestedFilename()).toBe(lang === 'en' ? 'NextMajor_Essay_Outline.txt' : 'NextMajor_Kerangka_Esai.txt');
    expect(await text(file)).toBe(await readFile(`e2e/reference/downloads/${file.suggestedFilename()}`,'utf8'));
    await expect(outline.getByRole('status')).not.toBeEmpty(); await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
    await page.keyboard.press('Escape');
    const entry = page.getByRole('button',{ name: lang === 'en' ? 'Open essay outline' : 'Buka kerangka esai',exact: true });
    await expect(entry.locator('..')).toHaveScreenshot(['downloads',`${width}-${lang}-tip.png`]);
    await entry.click(); await outline.getByRole('button',{ name: lang === 'en' ? 'Back' : 'Kembali',exact: true }).click(); await expect(entry).toBeFocused();
    await entry.click(); await page.mouse.click(2,2); await expect(outline).toHaveCount(0); await expect(entry).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
  for (const [motion,reducedMotion] of [['off','no-preference'],['on','reduce']] as const) test(`template dialog respects app/OS motion and keeps download feedback: ${motion}-${reducedMotion}`,async ({ page }) => {
    await page.emulateMedia({ reducedMotion }); await login(page,studentA!); await prepare(page);
    await page.goto('/plans?lang=en&motion=' + motion); await page.getByRole('button',{ name: 'Open essay outline',exact: true }).click();
    const dialog = page.getByRole('dialog');
    expect(await dialog.evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    const file = await download(page,() => dialog.getByRole('button',{ name: 'Download outline',exact: true }).click());
    expect(await text(file)).toContain('STUDY ESSAY OUTLINE'); await expect(dialog.getByRole('status')).toContainText('ready to download');
  });
  test('calendar month, individual event and Settings files contain confirmed owner data, all-day ends, timed local semantics and localized names',async ({ page }) => {
    await login(page,studentA!); await prepare(page); await page.goto('/calendar?lang=en&year=2026&month=7'); await addEvent(page);
    await page.getByRole('button',{ name: 'Show full month',exact: true }).click();
    let file = await download(page,() => page.getByRole('button',{ name: 'Download this month’s dates (.ics)',exact: true }).click());
    let content = (await text(file)).replace(/\r\n[ \t]/g,'');
    expect(content).toContain('SUMMARY:Personal target: MEXT Scholarship'); expect(content).toContain('SUMMARY:Personal task: Ask for a reference'); expect(content).toContain('SUMMARY:Personal event: Private A interview');
    expect(content).toContain('DTSTART;VALUE=DATE:20260714\r\nDTEND;VALUE=DATE:20260716'); expect(content).toContain('LOCATION:Hall & online'); expect(content).toContain('URL:https://example.org/fair');
    await page.goto('/calendar?lang=en&year=2026&month=7'); await addEvent(page,'Overnight interview',true);
    const card = personal(page).getByRole('article',{ name: 'Overnight interview',exact: true });
    file = await download(page,() => card.getByRole('button',{ name: 'Download .ics',exact: true }).click()); content = (await text(file)).replace(/\r\n[ \t]/g,'');
    expect(content.match(/BEGIN:VEVENT\r\n/g)).toHaveLength(1); expect(content).toContain('DTSTART:20260714T233000\r\nDTEND:20260715T001500'); expect(content).not.toContain('233000Z');
    await page.goto('/settings?lang=id'); file = await download(page,() => page.getByRole('button',{ name: 'Unduh .ics',exact: true }).click());
    expect(file.suggestedFilename()).toBe('NextMajor_Kalender_Pribadi.ics'); content = (await text(file)).replace(/\r\n[ \t]/g,'');
    expect(content).toContain('SUMMARY:Acara pribadi: Overnight interview'); expect(content).not.toContain('SUMMARY:Jadwal resmi');
    await page.goto('/settings?lang=en'); file = await download(page,() => page.getByRole('button',{ name: 'Download .ics',exact: true }).click()); expect(file.suggestedFilename()).toBe('NextMajor_Personal_Calendar.ics');
  });
  test('failed note saves retain the draft but only confirmed D1 notes reach summaries; failed reads do not download or replay',async ({ page,context }) => {
    await login(page,studentA!); const plan = await prepare(page);
    const notes = plan.getByRole('textbox',{ name: 'Notes to yourself',exact: true }); await notes.fill('UNCONFIRMED secret draft');
    let writes = 0; await page.route('**/_serverFn/**',route => { if (route.request().method() === 'POST' && route.request().postData()?.includes('"notes"')) { writes++; return route.abort('failed'); } return route.continue(); });
    await plan.getByRole('button',{ name: 'Save notes',exact: true }).click(); await expect(plan.getByRole('alert')).toContainText('Your draft is still here');
    const file = await download(page,() => plan.getByRole('button',{ name: 'Download plan summary',exact: true }).click());
    const content = await text(file); expect(content).toContain('日本語, notes; path\\file\nSecond line.'); expect(content).not.toContain('UNCONFIRMED'); await expect(notes).toHaveValue('UNCONFIRMED secret draft');
    await page.unroute('**/_serverFn/**'); const downloads: Download[] = []; page.on('download',file => downloads.push(file));
    await page.route('**/_serverFn/**',route => isPrivateRead(route.request()) ? route.abort('failed') : route.continue());
    await plan.getByRole('button',{ name: 'Download plan summary',exact: true }).click(); await expect(plan.getByRole('alert').filter({ hasText: 'Could not download' })).toBeVisible();
    await context.setOffline(true); await context.setOffline(false); await expect(notes).toHaveValue('UNCONFIRMED secret draft'); expect(writes).toBe(1); expect(downloads).toHaveLength(0);
  });
  for (const kind of ['summary','calendar'] as const) for (const phase of ['before-send','after-response'] as const) test(`late A ${kind} read cannot download after sign-out/B login: ${phase}`,async ({ page,context }) => {
    await login(page,studentA!); await prepare(page);
    if (kind === 'calendar') { await page.goto('/calendar?lang=en&year=2026&month=7'); await addEvent(page); await page.goto('/settings?lang=en'); }
    const downloads: Download[] = []; page.on('download',file => downloads.push(file));
    let release!: () => void, reached!: () => void, finished!: () => void, held = false;
    const gate = new Promise<void>(resolve => { release = resolve; }), intercepted = new Promise<void>(resolve => { reached = resolve; }), completed = new Promise<void>(resolve => { finished = resolve; });
    await page.route('**/_serverFn/**',async route => {
      if (held || !isPrivateRead(route.request())) return route.continue(); held = true;
      try {
        if (phase === 'before-send') { reached(); await gate; await route.continue(); }
        else { const response = await route.fetch(); expect(response.headers()['cache-control']).toContain('no-store'); reached(); await gate; await route.fulfill({ response }); }
      } finally { finished(); }
    });
    const switcher = await context.newPage();
    try {
      await page.getByRole('button',{ name: kind === 'summary' ? 'Download plan summary' : 'Download .ics',exact: true }).click(); await intercepted;
      await switcher.goto('/plans?lang=en'); await switcher.getByRole('button',{ name: 'Account menu',exact: true }).click(); await switcher.getByRole('button',{ name: 'Sign out',exact: true }).click();
      await expect(switcher.getByRole('button',{ name: 'Get started',exact: true })).toBeVisible(); await login(switcher,studentB!);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      if (kind === 'calendar') await expect(page.getByRole('button',{ name: 'Download .ics',exact: true })).toBeEnabled();
      release(); await completed; await page.unroute('**/_serverFn/**');
      await page.goto('/calendar?lang=en&year=2026&month=7'); await expect(personal(page)).not.toContainText('Private A interview'); await expect(personal(page)).not.toContainText('MEXT Scholarship');
      await addEvent(page,'Student B event'); await page.goto('/settings?lang=en');
      const file = await download(page,() => page.getByRole('button',{ name: 'Download .ics',exact: true }).click());
      const content = (await text(file)).replace(/\r\n[ \t]/g,''); expect(content).toContain('Student B event'); expect(content).not.toContain('Private A interview'); expect(content).not.toContain('MEXT Scholarship');
      expect(downloads).toHaveLength(1);
    } finally { release(); await switcher.close(); }
  });
});
