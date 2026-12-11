import { test, expect, type Page, type Request } from '@playwright/test';
import { clerkSetup, setupClerkTestingToken } from '@clerk/testing/playwright';
import { execFileSync } from 'node:child_process';

const publishableKey = process.env.VITE_CLERK_PUBLISHABLE_KEY, secretKey = process.env.CLERK_SECRET_KEY;
const studentA = process.env.CLERK_TEST_STUDENT_A, studentB = process.env.CLERK_TEST_STUDENT_B;
const available = Boolean(publishableKey && secretKey && studentA && studentB);
const isWrite = (request: Request) => request.method() === 'POST' && request.url().includes('/_serverFn/') && Boolean(request.postData()?.includes('"eventId"'));
const personal = (page: Page) => page.getByRole('region', { name: /Your personal dates|Jadwal pribadimu/ });
const eventCard = (page: Page, title = 'Education fair') => personal(page).getByRole('article', { name: title, exact: true });
test.use({ trace: 'off' }); // Do not record real session tokens.
test.describe('private Calendar: real Clerk sessions and production local D1', () => {
  test.skip(!available, 'OWNER-DEFERRED: NOT RUN without real development Clerk keys and two controlled email-code Students. No fake sessions.');
  test.beforeAll(async () => {
    expect(publishableKey?.startsWith('pk_test_')).toBe(true); expect(secretKey?.startsWith('sk_test_')).toBe(true);
    expect(/\+clerk_test[^@]*@/.test(studentA!)).toBe(true); expect(/\+clerk_test[^@]*@/.test(studentB!)).toBe(true); expect(studentA).not.toBe(studentB);
    await clerkSetup({ publishableKey, secretKey });
  });
  test.beforeEach(() => execFileSync('bunx',['wrangler','d1','execute','nextmajor-local','--local','--command','DELETE FROM personal_events; DELETE FROM tasks; DELETE FROM plans; DELETE FROM awards'], { stdio: 'pipe' }));
  async function login(page: Page, email: string, lang = 'en', navigate = true) {
    await setupClerkTestingToken({ page });
    if (navigate) await page.goto('/calendar?lang=' + lang + '&year=2026&month=7');
    await page.getByRole('button', { name: lang === 'en' ? 'Get started' : 'Mulai', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    await dialog.getByRole('button', { name: lang === 'en' ? 'Send email code' : 'Kirim kode email', exact: true }).click();
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Verification code' : 'Kode verifikasi', exact: true }).fill('424242');
    await dialog.getByRole('button', { name: lang === 'en' ? 'Verify code' : 'Verifikasi kode', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Personal' : 'Pribadi', exact: true })).toBeVisible();
  }
  async function signOut(page: Page) {
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
  }
  async function savePlan(page: Page, lang = 'en') {
    await page.goto('/explore?lang=' + lang);
    await page.getByRole('button', { name: (lang === 'en' ? 'Save ' : 'Simpan ') + 'MEXT Scholarship', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: lang === 'en' ? 'Saved.' : 'Tersimpan.' })).toBeVisible();
    await page.goto('/plans?lang=' + lang);
    await page.getByRole('link', { name: lang === 'en' ? 'Open plan' : 'Buka rencana', exact: true }).click();
    const plan = page.getByRole('dialog', { name: 'MEXT Scholarship', exact: true });
    const target = plan.getByLabel(lang === 'en' ? 'Personal preparation target' : 'Target persiapan pribadi', { exact: true });
    await target.fill('2026-07-15'); await expect(target).toBeEnabled();
    await page.keyboard.press('Escape');
  }
  async function add(page: Page, title = 'Education fair', { lang = 'en', linked = false, date = '2026-07-14', endDate = '2026-07-16', location = 'Hall & online', notes = 'Bring a CV.', url = 'https://example.org/fair' } = {}) {
    await personal(page).getByRole('button', { name: lang === 'en' ? 'Add event' : 'Tambah acara', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Event title' : 'Nama acara' }).fill(title);
    await dialog.getByLabel(lang === 'en' ? 'Start date' : 'Tanggal mulai', { exact: false }).fill(date);
    await dialog.getByLabel(lang === 'en' ? 'End date · optional' : 'Tanggal selesai · opsional', { exact: true }).fill(endDate);
    if (linked) await dialog.getByRole('combobox').selectOption({ label: 'MEXT Scholarship' });
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Location · optional' : 'Lokasi · opsional', exact: true }).fill(location);
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Notes · optional' : 'Catatan · opsional', exact: true }).fill(notes);
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Event link · optional' : 'Tautan acara · opsional', exact: true }).fill(url);
    await dialog.getByRole('button', { name: lang === 'en' ? 'Save event' : 'Simpan acara', exact: true }).click();
    await expect(dialog).toHaveCount(0); await expect(eventCard(page,title)).toBeVisible();
  }
  for (const lang of ['id','en'] as const) for (const width of [390,1440]) test(`combined target/task/events, CRUD/reload, keyboard and actual legacy content ${width}-${lang}`, async ({ page }) => {
    await page.setViewportSize({ width,height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await login(page,studentA!,lang); await savePlan(page,lang);
    const tasks = page.getByRole('region', { name: /My personal tasks|Tugas pribadiku/ });
    await tasks.getByRole('button', { name: lang === 'en' ? 'Add task' : 'Tambah tugas', exact: true }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Task title' : 'Nama tugas' }).fill('Book my IELTS test');
    await dialog.getByLabel(lang === 'en' ? 'Due date · optional' : 'Tanggal target · opsional', { exact: true }).fill('2026-07-15');
    await dialog.getByRole('combobox').selectOption({ label: 'MEXT Scholarship' });
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Notes · optional' : 'Catatan · opsional', exact: true }).fill('Confirm language requirements.');
    await dialog.getByRole('button', { name: lang === 'en' ? 'Save task' : 'Simpan tugas', exact: true }).click(); await expect(dialog).toHaveCount(0);
    await page.goto('/calendar?lang=' + lang + '&year=2026&month=7');
    await add(page,'Education fair',{ lang,linked: true });
    await expect(personal(page).getByRole('article')).toHaveCount(3);
    await expect(personal(page)).toContainText('MEXT Scholarship'); await expect(personal(page)).toContainText('Book my IELTS test');
    await page.evaluate(() => document.fonts.ready);
    const card = eventCard(page); await card.scrollIntoViewIfNeeded();
    await card.evaluate(element => { const y = element.getBoundingClientRect().y; (element as HTMLElement).style.position = 'relative'; (element as HTMLElement).style.top = `${Math.floor(y)-y}px`; });
    const box = await card.boundingBox(), provenance = await card.locator('.calendar-provenance').boundingBox();
    expect(await page.screenshot({ animations: 'disabled', style: '.topbar{visibility:hidden}', clip: { x: box!.x,y: box!.y,width: box!.width,height: provenance!.y + provenance!.height - box!.y } })).toMatchSnapshot(`personal-calendar/${width}-${lang}-content.png`);
    const edit = card.getByRole('button', { name: lang === 'en' ? 'Edit event' : 'Edit acara',exact: true });
    await edit.click(); dialog = page.getByRole('dialog');
    const popup = await dialog.boundingBox(), note = await dialog.getByLabel(lang === 'en' ? 'Notes · optional' : 'Catatan · opsional',{ exact: true }).boundingBox();
    expect(await page.screenshot({ animations: 'disabled',clip: { x: popup!.x,y: popup!.y,width: popup!.width,height: note!.y-popup!.y } })).toMatchSnapshot(`personal-calendar/${width}-${lang}-edit-fields.png`);
    await page.keyboard.press('Escape'); await expect(edit).toBeFocused();
    await edit.click();
    await dialog.getByRole('textbox',{ name: lang === 'en' ? 'Event title' : 'Nama acara' }).fill('Changed fair');
    await dialog.getByRole('button',{ name: lang === 'en' ? 'Save event' : 'Simpan acara',exact: true }).click(); await expect(dialog).toHaveCount(0);
    await page.reload(); await expect(eventCard(page,'Changed fair')).toContainText('Bring a CV.');
    await eventCard(page,'Changed fair').getByRole('button',{ name: lang === 'en' ? 'Delete event' : 'Hapus acara',exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('button',{ name: lang === 'en' ? 'Cancel' : 'Batal',exact: true })).toBeFocused();
    await page.getByRole('dialog').getByRole('button',{ name: lang === 'en' ? 'Delete' : 'Hapus',exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0); await page.reload(); await expect(eventCard(page,'Changed fair')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
  test('validation retains the draft, supports local overnight times, and selected-day ranges include leap day', async ({ page }) => {
    await login(page,studentA!); await page.goto('/calendar?lang=en&day=2028-02-29');
    await page.getByRole('button',{ name: 'Add event on this date',exact: true }).click();
    const dialog = page.getByRole('dialog'), title = dialog.getByRole('textbox',{ name: 'Event title' });
    await expect(dialog.getByLabel('Start date',{ exact: false })).toHaveValue('2028-02-29');
    await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(title).toBeFocused();
    await title.fill('Overnight study'); await dialog.getByLabel('End date · optional',{ exact: true }).fill('2028-02-28');
    await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(dialog.getByRole('alert')).toContainText('on or after');
    await dialog.getByLabel('End date · optional',{ exact: true }).fill('2028-03-01');
    await dialog.getByLabel('All day',{ exact: true }).uncheck(); await dialog.getByLabel('Start time',{ exact: false }).fill('23:00'); await dialog.getByLabel('End time · optional',{ exact: true }).fill('01:30');
    await dialog.getByLabel('Event link · optional',{ exact: true }).fill('javascript:alert(1)');
    await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(title).toHaveValue('Overnight study'); await expect(dialog.getByRole('alert')).toContainText('http://');
    await dialog.getByLabel('Event link · optional',{ exact: true }).fill('https://example.org'); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click();
    await expect(dialog).toHaveCount(0); await expect(eventCard(page,'Overnight study')).toContainText('23:00 – 01:30');
    await page.goto('/calendar?lang=en&day=2028-03-01'); await expect(eventCard(page,'Overnight study')).toBeVisible();
    await page.goto('/calendar?lang=en&day=2028-03-02'); await expect(eventCard(page,'Overnight study')).toHaveCount(0);
  });
  test('real event RPC duplicate/conflicts, invalid data, foreign records/Plan links and private headers', async ({ page,browser }) => {
    await login(page,studentA!); await savePlan(page); await page.goto('/calendar?lang=en&year=2026&month=7');
    const sent = page.waitForRequest(isWrite), received = page.waitForResponse(response => isWrite(response.request()));
    await add(page,'Private A event',{ linked: true,notes: 'Private A note' });
    const request = await sent, response = await received, original = JSON.parse(request.postData()!);
    expect(response.headers()['cache-control']).toContain('private'); expect(response.headers()['cache-control']).toContain('no-store');
    for (const _ of [1,2]) expect((await page.request.post(request.url(),{ data: request.postData()!,headers: request.headers() })).ok()).toBe(true);
    await page.reload(); await expect(personal(page).getByRole('article',{ name: 'Private A event',exact: true })).toHaveCount(1);
    for (const patch of [{ title: '' },{ date: '2027-02-29' },{ url: 'javascript:alert(1)' },{ allDay: false,time: '24:00' },{ notes: 'a'.repeat(2001) }]) {
      const body = structuredClone(original); Object.assign(body.data.fields,patch);
      const invalid = await page.request.post(request.url(),{ data: JSON.stringify(body),headers: request.headers() }); expect(invalid.ok()).toBe(false); expect(invalid.headers()['cache-control']).toContain('no-store');
    }
    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage(); await login(pageB,studentB!);
      await expect(personal(pageB)).not.toContainText('Private A');
      const bSent = pageB.waitForRequest(isWrite); await add(pageB,'B event'); const bRequest = await bSent;
      for (const patch of [{ eventId: original.data.eventId },{ fields: { ...original.data.fields,title: 'Foreign link' } }]) {
        const body = JSON.parse(bRequest.postData()!); Object.assign(body.data,patch);
        const foreign = await contextB.request.post(bRequest.url(),{ data: JSON.stringify(body),headers: bRequest.headers() }); expect(foreign.status()).toBe(404); expect(await foreign.text()).not.toContain('Private A');
      }
      const html = await contextB.request.get('/calendar?lang=en'); expect(html.headers()['cache-control']).toContain('private'); expect(html.headers()['cache-control']).toContain('no-store'); expect(await html.text()).not.toContain('Private A');
      await pageB.reload(); await expect(eventCard(pageB,'B event')).toBeVisible(); await expect(personal(pageB)).not.toContainText('Private A');
    } finally { await contextB.close(); }
  });
  test('failed saves keep drafts; reversed edits and stale removal cannot replace newer data', async ({ page }) => {
    await login(page,studentA!); await add(page);
    await eventCard(page).getByRole('button',{ name: 'Edit event',exact: true }).click();
    const dialog = page.getByRole('dialog'), notes = dialog.getByLabel('Notes · optional',{ exact: true });
    await notes.fill('Retain failed draft');
    await page.route('**/_serverFn/**',route => isWrite(route.request()) ? route.abort('failed') : route.continue());
    await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(dialog.getByRole('alert')).toContainText('Not saved'); await expect(notes).toHaveValue('Retain failed draft');
    await page.unroute('**/_serverFn/**');
    const sent = page.waitForRequest(isWrite); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); const request = await sent; await expect(dialog).toHaveCount(0);
    const older = JSON.parse(request.postData()!); older.data.fields.notes = 'Older edit';
    const conflict = await page.request.post(request.url(),{ data: JSON.stringify(older),headers: request.headers() }); expect(conflict.ok()).toBe(true); expect(await conflict.text()).toContain('conflict');
    await page.reload(); await eventCard(page).getByRole('button',{ name: 'Edit event',exact: true }).click(); await expect(notes).toHaveValue('Retain failed draft');
  });
  test('late confirmation cannot close a newer editor for the same event', async ({ page }) => {
    await login(page,studentA!); await add(page);
    let release!: () => void, reached!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }), intercepted = new Promise<void>(resolve => { reached = resolve; });
    await page.route('**/_serverFn/**',async route => { if (!isWrite(route.request())) return route.continue(); const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); });
    try {
      const edit = eventCard(page).getByRole('button',{ name: 'Edit event',exact: true }); await edit.click();
      const notes = page.getByRole('dialog').getByLabel('Notes · optional',{ exact: true }); await notes.fill('First confirmed note'); await page.getByRole('button',{ name: 'Save event',exact: true }).click(); await intercepted;
      await page.keyboard.press('Escape'); await edit.click(); await notes.fill('Newer unsaved draft'); await notes.focus();
      const completed = page.waitForResponse(response => isWrite(response.request())); release(); await completed;
      await expect(personal(page).getByRole('article',{ name: 'Education fair',exact: true,includeHidden: true }).getByText('First confirmed note',{ exact: true })).toBeAttached(); await expect(notes).toHaveValue('Newer unsaved draft'); await expect(notes).toBeFocused();
      await expect(page.getByRole('status').filter({ hasText: 'Event saved.' })).toHaveCount(0);
    } finally { release(); }
  });
  for (const phase of ['before-send','after-response']) test(`pending A event never enters B UI/cache or reconnect queue: ${phase}`,async ({ page,context }) => {
    await login(page,studentA!);
    let release!: () => void, reached!: () => void, writes = 0;
    const gate = new Promise<void>(resolve => { release = resolve; }), intercepted = new Promise<void>(resolve => { reached = resolve; });
    await page.route('**/_serverFn/**',async route => { if (!isWrite(route.request())) return route.continue(); writes++; if (phase === 'after-response') { const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); } else { reached(); await gate; await route.continue(); } });
    try {
      await personal(page).getByRole('button',{ name: 'Add event',exact: true }).click(); const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox',{ name: 'Event title' }).fill('A late private event'); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await intercepted;
      await expect(page.getByRole('button',{ name: 'Saving…',exact: true })).toBeVisible(); await page.keyboard.press('Escape');
      await signOut(page); await login(page,studentB!,'en',false);
      const completed = page.waitForResponse(response => isWrite(response.request())); release(); await completed;
      await expect(personal(page)).not.toContainText('A late private event'); await expect(page.getByRole('status').filter({ hasText: 'Event saved.' })).toHaveCount(0);
      await context.setOffline(true); await context.setOffline(false); await page.reload(); await expect(personal(page)).not.toContainText('A late private event'); expect(writes).toBe(1);
      expect(await page.evaluate(() => [...Object.values(localStorage),...Object.values(sessionStorage)].join(''))).not.toContain('A late private event');
    } finally { release(); }
  });
  for (const mode of ['on','app-off','device-off'] as const) test(`personal filter focus, localized announcements and movement: ${mode}`,async ({ page }) => {
    await page.emulateMedia({ reducedMotion: mode === 'device-off' ? 'reduce' : 'no-preference' });
    await login(page,studentA!); await add(page); await add(page,'Study session',{ date: '2026-07-20',endDate: '',location: '',notes: '',url: '' });
    await page.goto('/calendar?lang=en&year=2026&month=7&motion=' + (mode === 'app-off' ? 'off' : 'on'));
    const personalButton = page.getByRole('button',{ name: 'Personal',exact: true }); await personalButton.click(); await expect(personalButton).toBeFocused();
    await page.getByRole('searchbox',{ name: 'Search the calendar',exact: true }).fill('Study session');
    await expect(eventCard(page)).toHaveCount(0); await expect(page.getByRole('status')).toContainText('1 dates and references');
    const timings = await eventCard(page,'Study session').evaluate(element => element.getAnimations().map(animation => ({ duration: animation.effect?.getTiming().duration,easing: animation.effect?.getTiming().easing })));
    if (mode === 'on') expect(timings).toContainEqual({ duration: 220,easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }); else expect(timings).toEqual([]);
  });
});
