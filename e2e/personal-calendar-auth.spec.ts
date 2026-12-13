import { test, expect, type Page, type Request } from '@playwright/test';
import { clerkSetup } from '@clerk/testing/playwright';
import { signInStudent, studentA, studentB } from './fixtures/clerk-login';
import { execFileSync } from 'node:child_process';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const publishableKey = process.env.VITE_CLERK_PUBLISHABLE_KEY, secretKey = process.env.CLERK_SECRET_KEY;
const available = Boolean(publishableKey && secretKey);
const isWrite = (request: Request) => request.method() === 'POST' && request.url().includes('/_serverFn/') && Boolean(request.postData()?.includes('"eventId"'));
const personal = (page: Page) => page.getByRole('region', { name: /Your personal dates|Jadwal pribadimu/ });
const eventCard = (page: Page, title = 'Education fair') => personal(page).getByRole('article', { name: title, exact: true });
test.use({ trace: 'off' }); // Do not record real session tokens.
test.describe('private Calendar: real Clerk sessions and production local D1', () => {
  test.skip(!available, 'NOT RUN: development Clerk publishable and secret keys are required. No fake sessions.');
  test.beforeAll(async () => {
    expect(publishableKey?.startsWith('pk_test_')).toBe(true); expect(secretKey?.startsWith('sk_test_')).toBe(true);
    expect(/\+clerk_test[^@]*@/.test(studentA!)).toBe(true); expect(/\+clerk_test[^@]*@/.test(studentB!)).toBe(true); expect(studentA).not.toBe(studentB);
    await clerkSetup({ publishableKey, secretKey });
  });
  test.beforeEach(() => execFileSync('bunx',['wrangler','d1','execute','nextmajor-local','--local','--command','DELETE FROM student_preferences; DELETE FROM personal_events; DELETE FROM tasks; DELETE FROM plans; DELETE FROM awards'], { stdio: 'pipe' }));
  async function login(page: Page, email: string, lang = 'en', navigate = true) {
    await signInStudent(page, email, lang, navigate ? '/calendar?lang=' + lang + '&year=2026&month=7' : undefined);
    if (!navigate) await page.getByRole('link', { name: lang === 'en' ? 'Calendar' : 'Kalender', exact: true }).click();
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
    const target = plan.getByLabel(lang === 'en' ? 'Personal preparation target' : 'Target persiapan pribadi', { exact: true }).and(plan.locator('input'));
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
    await page.getByRole('button',{ name: lang === 'en' ? 'Show full month' : 'Lihat sebulan',exact: true }).click();
    await expect(personal(page).getByRole('article')).toHaveCount(3);
    await expect(personal(page)).toContainText('MEXT Scholarship'); await expect(personal(page)).toContainText('Book my IELTS test');
    await page.evaluate(() => document.fonts.ready);
    const card = eventCard(page); await card.scrollIntoViewIfNeeded();
    await card.evaluate(element => { const y = element.getBoundingClientRect().y; (element as HTMLElement).style.position = 'relative'; (element as HTMLElement).style.top = `${Math.floor(y)-y}px`; });
    const box = await card.boundingBox(), provenance = await card.locator('.calendar-provenance').boundingBox();
    expect(await page.screenshot({ animations: 'disabled', style: '.topbar{visibility:hidden}', clip: { x: box!.x,y: box!.y,width: box!.width,height: provenance!.y + provenance!.height - box!.y } })).toMatchSnapshot(['personal-calendar', `${width}-${lang}-content.png`]);
    const edit = card.getByRole('button', { name: lang === 'en' ? 'Edit event' : 'Edit acara',exact: true });
    await edit.click(); dialog = page.getByRole('dialog');
    const popup = await dialog.boundingBox(), note = await dialog.getByLabel(lang === 'en' ? 'Notes · optional' : 'Catatan · opsional',{ exact: true }).boundingBox();
    expect(await page.screenshot({ animations: 'disabled',clip: { x: popup!.x,y: popup!.y,width: popup!.width,height: note!.y-popup!.y } })).toMatchSnapshot(['personal-calendar', `${width}-${lang}-edit-fields.png`]);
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
  test('private Opportunity targets/events and their destination filter stay out of the public Catalog',async ({ page }) => {
    await login(page,studentA!); await page.goto('/explore?lang=en');
    await page.getByRole('button',{ name: 'Add it to My plans',exact: true }).click();
    const form = page.getByRole('form',{ name: 'Private opportunity',exact: true });
    await form.locator('[name="name"]').fill('Private Indonesia grant'); await form.locator('[name="country"]').selectOption('indonesia'); await form.locator('[name="targetDate"]').fill('2026-07-15');
    await page.getByRole('button',{ name: 'Save plan',exact: true }).click(); await expect(page).toHaveURL(/\/plans\//);
    await page.goto('/calendar?lang=en&year=2026&month=7'); await expect(eventCard(page,'Private Indonesia grant')).toBeVisible();
    await personal(page).getByRole('button',{ name: 'Add event',exact: true }).click();
    const dialog = page.getByRole('dialog'); await dialog.getByRole('textbox',{ name: 'Event title' }).fill('Private linked session'); await dialog.getByRole('combobox').selectOption({ label: 'Private Indonesia grant' }); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(dialog).toHaveCount(0);
    await page.getByRole('button',{ name: 'Show full month',exact: true }).click();
    await page.getByRole('button',{ name: 'Filters',exact: false }).click(); await page.getByLabel('Destination',{ exact: true }).selectOption('indonesia'); await page.getByRole('button',{ name: 'Apply filters',exact: true }).click();
    await expect(eventCard(page,'Private linked session')).toBeVisible(); await expect(eventCard(page,'Private Indonesia grant')).toBeVisible();
    await page.goto('/explore?lang=en'); await page.getByRole('searchbox').fill('Private Indonesia grant'); await expect(page.getByRole('article')).toHaveCount(0);
  });
  for (const mode of ['event','dated-task','undated-task','completed-task'] as const) test(`confirmed Calendar save selects its date and clears filters only for visible dated items: ${mode}`,async ({ page }) => {
    await login(page,studentA!); await savePlan(page);
    const isTask = mode !== 'event';
    if (isTask) {
      await page.getByRole('region',{ name: /^My personal tasks\b/ }).getByRole('button',{ name: 'Add task',exact: true }).click();
      const dialog = page.getByRole('dialog'); await dialog.getByRole('textbox',{ name: 'Task title' }).fill('Education fair'); await dialog.getByLabel('Due date · optional',{ exact: true }).fill('2026-07-14'); await dialog.getByRole('combobox').selectOption({ label: 'MEXT Scholarship' }); await dialog.getByRole('button',{ name: 'Save task',exact: true }).click(); await expect(dialog).toHaveCount(0);
    } else { await page.goto('/calendar?lang=en&year=2026&month=7'); await add(page,'Education fair',{ linked: true }); }
    await page.goto('/calendar?lang=en&motion=off&year=2026&month=7&day=2026-07-14&kind=personal&country=japan&saved=true&opportunity=mext');
    const originalURL = page.url();
    await eventCard(page).getByRole('button',{ name: isTask ? 'Edit task' : 'Edit event',exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(isTask ? 'Due date · optional' : 'Start date',{ exact: isTask }).fill(mode === 'undated-task' ? '' : '2026-08-02');
    if (!isTask) await dialog.getByLabel('End date · optional',{ exact: true }).fill('2026-08-04');
    if (mode === 'completed-task') await dialog.getByRole('checkbox',{ name: 'This task is complete',exact: true }).check();
    let release!: () => void,reached!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }),intercepted = new Promise<void>(resolve => { reached = resolve; });
    const write = (request: Request) => isTask ? request.method() === 'POST' && Boolean(request.postData()?.includes('"taskId"')) : isWrite(request);
    await page.route('**/_serverFn/**',async route => { if (!write(route.request())) return route.continue(); const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); });
    try {
      await dialog.getByRole('button',{ name: isTask ? 'Save task' : 'Save event',exact: true }).click(); await intercepted;
      await expect(page).toHaveURL(originalURL); await expect(dialog).toBeVisible();
      release(); await expect(dialog).toHaveCount(0);
      if (mode === 'event' || mode === 'dated-task') {
        await expect(page.getByLabel('Month',{ exact: true })).toHaveValue('8');
        await expect(page.getByRole('button',{ name: /^2 Aug 2026,/ })).toHaveAttribute('aria-pressed','true');
        await expect(page.getByRole('button',{ name: 'All',exact: true })).toHaveAttribute('aria-pressed','true');
        await expect(page.getByRole('searchbox',{ name: 'Search the calendar',exact: true })).toHaveValue('');
        expect(new URL(page.url()).searchParams.get('opportunity') || '').toBe('');
        await expect(eventCard(page)).toBeVisible(); await expect(personal(page).getByRole('button',{ name: 'Add event',exact: true })).toBeFocused();
        await page.getByRole('button',{ name: 'Filters',exact: false }).click();
        await expect(page.getByLabel('Destination',{ exact: true })).toHaveValue(''); await expect(page.getByLabel('Saved opportunities only',{ exact: true })).not.toBeChecked();
        await page.getByRole('button',{ name: 'Apply filters',exact: true }).click(); await expect(eventCard(page)).toBeVisible();
        await page.reload(); await expect(eventCard(page)).toBeVisible();
      } else { await expect(page).toHaveURL(originalURL); await expect(eventCard(page)).toHaveCount(0); }
    } finally { release(); }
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
    const request = await sent, response = await received, original = decodeServerFnRequest<{ eventId: string; fields: Record<string, unknown> }>(request.postData()!);
    expect(response.headers()['cache-control']).toContain('private'); expect(response.headers()['cache-control']).toContain('no-store');
    for (const _ of [1,2]) expect((await page.request.post(request.url(),{ data: request.postData()!,headers: request.headers() })).ok()).toBe(true);
    await page.reload(); await expect(personal(page).getByRole('article',{ name: 'Private A event',exact: true })).toHaveCount(1);
    for (const patch of [{ title: '' },{ date: '2027-02-29' },{ url: 'javascript:alert(1)' },{ allDay: false,time: '24:00' },{ notes: 'a'.repeat(2001) }]) {
      const body = structuredClone(original); Object.assign(body.data.fields,patch);
      const invalid = await page.request.post(request.url(),{ data: await encodeServerFnRequest(body),headers: request.headers() });
      const error = await readServerFnError(invalid);
      expect(error.message.includes('"path"') && Object.keys(patch).some(field => error.message.includes('"' + field + '"'))).toBe(true);
      expect(invalid.headers()['cache-control']).toContain('private'); expect(invalid.headers()['cache-control']).toContain('no-store');
    }
    await page.reload(); await expect(eventCard(page,'Private A event')).toHaveCount(1);
    await eventCard(page,'Private A event').getByRole('button',{ name: 'Edit event',exact: true }).click();
    const retained = page.getByRole('dialog');
    await expect(retained.getByRole('textbox',{ name: 'Event title' })).toHaveValue('Private A event');
    await expect(retained.getByLabel('Start date',{ exact: false })).toHaveValue('2026-07-14');
    await expect(retained.getByLabel('End date · optional',{ exact: true })).toHaveValue('2026-07-16');
    await expect(retained.getByLabel('Notes · optional',{ exact: true })).toHaveValue('Private A note');
    await expect(retained.getByLabel('Event link · optional',{ exact: true })).toHaveValue('https://example.org/fair');
    await expect(retained.getByLabel('All day',{ exact: true })).toBeChecked();
    await expect(retained.getByRole('combobox').locator('option:checked')).toHaveText('MEXT Scholarship');
    await page.keyboard.press('Escape');
    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage(); await login(pageB,studentB!);
      await expect(personal(pageB)).not.toContainText('Private A');
      const bSent = pageB.waitForRequest(isWrite); await add(pageB,'B event'); const bRequest = await bSent;
      for (const patch of [{ eventId: original.data.eventId },{ fields: { ...original.data.fields,title: 'Foreign link' } }]) {
        const body = decodeServerFnRequest<{ eventId: string; fields: Record<string, unknown> }>(bRequest.postData()!); Object.assign(body.data,patch);
        const foreign = await contextB.request.post(bRequest.url(),{ data: await encodeServerFnRequest(body),headers: bRequest.headers() }); expect(foreign.status()).toBe(404); expect(await foreign.text()).not.toContain('Private A');
      }
      const html = await contextB.request.get('/calendar?lang=en'); expect(html.headers()['cache-control']).toContain('private'); expect(html.headers()['cache-control']).toContain('no-store'); expect(await html.text()).not.toContain('Private A');
      await pageB.reload(); await expect(eventCard(pageB,'B event')).toBeVisible(); await expect(personal(pageB)).not.toContainText('Private A');
    } finally { await contextB.close(); }
  });
  test('failed saves keep drafts; reversed edits and stale removal cannot replace newer data', async ({ page }) => {
    await login(page,studentA!); await add(page);
    await eventCard(page).getByRole('button',{ name: 'Edit event',exact: true }).click();
    const dialog = page.getByRole('dialog'), notes = dialog.getByLabel('Notes · optional',{ exact: true });
    const originalURL = page.url();
    await notes.fill('Retain failed draft'); await dialog.getByLabel('Start date',{ exact: false }).fill('2026-08-02'); await dialog.getByLabel('End date · optional',{ exact: true }).fill('2026-08-04');
    await page.route('**/_serverFn/**',route => isWrite(route.request()) ? route.abort('failed') : route.continue());
    await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(dialog.getByRole('alert')).toContainText('Not saved'); await expect(notes).toHaveValue('Retain failed draft'); await expect(page).toHaveURL(originalURL);
    await page.unroute('**/_serverFn/**');
    const sent = page.waitForRequest(isWrite); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); const request = await sent; await expect(dialog).toHaveCount(0);
    const older = decodeServerFnRequest<{ eventId: string; fields: Record<string, unknown> }>(request.postData()!); older.data.fields.notes = 'Older edit';
    const conflict = await page.request.post(request.url(),{ data: await encodeServerFnRequest(older),headers: request.headers() }); expect(conflict.ok()).toBe(true); expect(await conflict.text()).toContain('conflict');
    await page.reload(); await eventCard(page).getByRole('button',{ name: 'Edit event',exact: true }).click(); await expect(notes).toHaveValue('Retain failed draft');
  });
  test('late confirmation cannot close a newer editor for the same event', async ({ page }) => {
    await login(page,studentA!); await add(page);
    let release!: () => void, reached!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }), intercepted = new Promise<void>(resolve => { reached = resolve; });
    await page.route('**/_serverFn/**',async route => { if (!isWrite(route.request())) return route.continue(); const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); });
    try {
      const edit = eventCard(page).getByRole('button',{ name: 'Edit event',exact: true }); await edit.click();
      const dialog = page.getByRole('dialog');
      const notes = dialog.getByLabel('Notes · optional',{ exact: true }); await notes.fill('First confirmed note'); await dialog.getByLabel('Start date',{ exact: false }).fill('2026-08-02'); await dialog.getByLabel('End date · optional',{ exact: true }).fill('2026-08-04'); await page.getByRole('button',{ name: 'Save event',exact: true }).click(); await intercepted;
      await page.keyboard.press('Escape'); await page.getByRole('button',{ name: /^15 Jul 2026,/ }).click(); await expect(page).toHaveURL(url => url.searchParams.get('day') === '2026-07-15'); const originalURL = page.url();
      await edit.click(); await notes.fill('Newer unsaved draft'); await notes.focus();
      const completed = page.waitForResponse(response => isWrite(response.request())); release(); await completed;
      await expect(personal(page).getByRole('article',{ name: 'Education fair',exact: true,includeHidden: true })).toHaveCount(0); await expect(page).toHaveURL(originalURL); await expect(notes).toHaveValue('Newer unsaved draft'); await expect(notes).toBeFocused();
      await expect(page.getByRole('status').filter({ hasText: 'Event saved.' })).toHaveCount(0);
    } finally { release(); }
  });
  test('late deletion confirmation cannot close a newly opened confirmation for the same event',async ({ page }) => {
    await login(page,studentA!); await add(page);
    let release!: () => void,reached!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }),intercepted = new Promise<void>(resolve => { reached = resolve; });
    await page.route('**/_serverFn/**',async route => { if (!isWrite(route.request())) return route.continue(); const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); });
    try {
      const remove = eventCard(page).getByRole('button',{ name: 'Delete event',exact: true }); await remove.click();
      const dialog = page.getByRole('dialog',{ name: 'Delete this event?',exact: true }); await dialog.getByRole('button',{ name: 'Delete',exact: true }).click(); await intercepted;
      await page.keyboard.press('Escape'); await remove.click();
      const completed = page.waitForResponse(response => isWrite(response.request())); release(); await completed;
      await expect(personal(page).getByRole('article',{ name: 'Education fair',exact: true,includeHidden: true })).toHaveCount(0);
      await expect(dialog).toBeVisible(); await expect(dialog.getByRole('button',{ name: 'Cancel',exact: true })).toBeFocused(); await expect(page.getByRole('status').filter({ hasText: 'Event removed.' })).toHaveCount(0);
    } finally { release(); }
  });
  test('late Calendar task save cannot close a newer editor or erase its draft',async ({ page }) => {
    await login(page,studentA!); await page.goto('/plans?lang=en');
    const tasks = page.getByRole('region',{ name: /^My personal tasks\b/ }); await tasks.getByRole('button',{ name: 'Add task',exact: true }).click();
    const dialog = page.getByRole('dialog'); await dialog.getByRole('textbox',{ name: 'Task title' }).fill('Calendar task'); await dialog.getByLabel('Due date · optional',{ exact: true }).fill('2026-07-15'); await dialog.getByRole('button',{ name: 'Save task',exact: true }).click(); await expect(dialog).toHaveCount(0);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    const isTaskWrite = (request: Request) => request.method() === 'POST' && Boolean(request.postData()?.includes('"taskId"'));
    let release!: () => void,reached!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }),intercepted = new Promise<void>(resolve => { reached = resolve; });
    await page.route('**/_serverFn/**',async route => { if (!isTaskWrite(route.request())) return route.continue(); const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); });
    try {
      const edit = eventCard(page,'Calendar task').getByRole('button',{ name: 'Edit task',exact: true }); await edit.click(); const notes = dialog.getByLabel('Notes · optional',{ exact: true }); await notes.fill('First confirmed task note'); await dialog.getByLabel('Due date · optional',{ exact: true }).fill('2026-08-04'); await dialog.getByRole('button',{ name: 'Save task',exact: true }).click(); await intercepted;
      await page.keyboard.press('Escape'); await page.getByRole('button',{ name: /^15 Jul 2026,/ }).click(); await expect(page).toHaveURL(url => url.searchParams.get('day') === '2026-07-15'); const originalURL = page.url();
      await edit.click(); await notes.fill('Newer task draft'); await notes.focus();
      const completed = page.waitForResponse(response => isTaskWrite(response.request())); release(); await completed;
      await expect(personal(page).getByRole('article',{ name: 'Calendar task',exact: true,includeHidden: true })).toHaveCount(0); await expect(page).toHaveURL(originalURL);
      await expect(notes).toHaveValue('Newer task draft'); await expect(notes).toBeFocused(); await expect(page.getByRole('status').filter({ hasText: 'Task saved.' })).toHaveCount(0);
    } finally { release(); }
  });
  for (const phase of ['before-send','after-response']) test(`pending A event never enters B UI/cache or reconnect queue: ${phase}`,async ({ page,context }) => {
    await login(page,studentA!);
    const documentOrigin = await page.evaluate(() => performance.timeOrigin);
    let release!: () => void, reached!: () => void, writes = 0;
    const gate = new Promise<void>(resolve => { release = resolve; }), intercepted = new Promise<void>(resolve => { reached = resolve; });
    await page.route('**/_serverFn/**',async route => { if (!isWrite(route.request())) return route.continue(); writes++; if (phase === 'after-response') { const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); } else { reached(); await gate; await route.continue(); } });
    try {
      await personal(page).getByRole('button',{ name: 'Add event',exact: true }).click(); const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox',{ name: 'Event title' }).fill('A late private event'); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await intercepted;
      await expect(page.getByRole('button',{ name: 'Saving…',exact: true })).toBeVisible(); await page.keyboard.press('Escape');
      await signOut(page); await login(page,studentB!,'en',false);
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
      await page.getByRole('searchbox',{ name: 'Search the calendar',exact: true }).fill('B chosen filter'); await expect(page).toHaveURL(url => url.searchParams.get('q') === 'B chosen filter'); const bURL = page.url();
      const completed = page.waitForResponse(response => isWrite(response.request())); release(); await completed;
      await expect(personal(page)).not.toContainText('A late private event'); await expect(page).toHaveURL(bURL); await expect(page.getByRole('searchbox',{ name: 'Search the calendar',exact: true })).toHaveValue('B chosen filter'); await expect(page.getByRole('status').filter({ hasText: 'Event saved.' })).toHaveCount(0);
      await context.setOffline(true); await context.setOffline(false); await page.reload(); await expect(personal(page)).not.toContainText('A late private event'); expect(writes).toBe(1);
      expect(await page.evaluate(() => [...Object.values(localStorage),...Object.values(sessionStorage)].join(''))).not.toContain('A late private event');
    } finally { release(); }
  });
  test('completed tasks and submitted/archived targets hide, while linked events keep their Plan label and saved filter',async ({ page }) => {
    await login(page,studentA!); await savePlan(page); await page.goto('/calendar?lang=en&year=2026&month=7'); await add(page,'Linked event',{ linked: true });
    const target = personal(page).getByRole('article',{ name: 'MEXT Scholarship',exact: true });
    await page.getByRole('button',{ name: 'Show full month',exact: true }).click();
    await expect(target).toBeVisible(); await target.getByRole('link',{ name: 'Open plan',exact: true }).click();
    const plan = page.getByRole('dialog',{ name: 'MEXT Scholarship',exact: true });
    await plan.getByRole('button',{ name: 'Record submission',exact: true }).click();
    const submission = page.getByRole('dialog',{ name: 'Record your big step.',exact: true });
    await submission.getByLabel('Date you submitted the application',{ exact: true }).fill('2020-01-01'); await submission.getByRole('checkbox').check(); await submission.getByRole('button',{ name: 'Save submission',exact: true }).click(); await expect(submission).toHaveCount(0);
    await page.goto('/calendar?lang=en&year=2026&month=7'); await expect(target).toHaveCount(0); await expect(eventCard(page,'Linked event')).toContainText('MEXT Scholarship');
    await eventCard(page,'Linked event').getByRole('link',{ name: 'MEXT Scholarship',exact: true }).click();
    await plan.getByRole('button',{ name: 'Archive',exact: true }).click();
    await page.getByRole('dialog',{ name: 'Save this for later?',exact: true }).getByRole('button',{ name: 'Archive plan',exact: true }).click();
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await expect(eventCard(page,'Linked event')).toContainText('MEXT Scholarship'); await expect(eventCard(page,'Linked event').getByRole('link',{ name: 'MEXT Scholarship',exact: true })).toHaveCount(0);
    await page.getByRole('button',{ name: 'Filters',exact: false }).click(); await page.getByLabel('Saved opportunities only',{ exact: true }).check(); await page.getByRole('button',{ name: 'Apply filters',exact: true }).click(); await expect(eventCard(page,'Linked event')).toHaveCount(0);
    await page.getByRole('button',{ name: 'Remove saved opportunities filter',exact: true }).click(); await expect(eventCard(page,'Linked event')).toBeVisible();
    await page.goto('/plans?lang=en'); const tasks = page.getByRole('region',{ name: /^My personal tasks\b/ }); await tasks.getByRole('button',{ name: 'Add task',exact: true }).click();
    const task = page.getByRole('dialog'); await task.getByRole('textbox',{ name: 'Task title' }).fill('Complete from Calendar'); await task.getByLabel('Due date · optional',{ exact: true }).fill('2026-07-15'); await task.getByRole('button',{ name: 'Save task',exact: true }).click(); await expect(task).toHaveCount(0);
    await page.goto('/calendar?lang=en&year=2026&month=7'); const taskCard = eventCard(page,'Complete from Calendar'); await taskCard.getByRole('button',{ name: 'Edit task',exact: true }).click(); await task.getByRole('checkbox',{ name: 'This task is complete',exact: true }).check(); await task.getByRole('button',{ name: 'Save task',exact: true }).click(); await expect(task).toHaveCount(0); await expect(taskCard).toHaveCount(0);
  });
  for (const timezoneId of ['Pacific/Honolulu','Pacific/Kiritimati']) test(`event default and reload follow the real browser local date: ${timezoneId}`,async ({ browser }) => {
    const context = await browser.newContext({ timezoneId });
    try {
      const page = await context.newPage(); await login(page,studentA!);
      await page.goto('/calendar?lang=en');
      expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe(timezoneId);
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: timezoneId, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      await personal(page).getByRole('button',{ name: 'Add event',exact: true }).click();
      const dialog = page.getByRole('dialog'); await expect(dialog.getByLabel('Start date',{ exact: false })).toHaveValue(day);
      await dialog.getByRole('textbox',{ name: 'Event title' }).fill('Local midnight event'); await dialog.getByRole('button',{ name: 'Save event',exact: true }).click(); await expect(dialog).toHaveCount(0);
      await page.reload(); await eventCard(page,'Local midnight event').getByRole('button',{ name: 'Edit event',exact: true }).click(); await expect(dialog.getByLabel('Start date',{ exact: false })).toHaveValue(day);
    } finally { await context.close(); }
  });
  for (const mode of ['on','app-off','device-off'] as const) test(`personal filter focus, localized announcements and movement: ${mode}`,async ({ page }) => {
    await page.emulateMedia({ reducedMotion: mode === 'device-off' ? 'reduce' : 'no-preference' });
    await login(page,studentA!); await add(page); await add(page,'Study session',{ date: '2026-07-20',endDate: '',location: '',notes: '',url: '' });
    await page.goto('/calendar?lang=en&year=2026&month=7&motion=' + (mode === 'app-off' ? 'off' : 'on'));
    const personalButton = page.getByRole('button',{ name: 'Personal',exact: true }); await personalButton.click(); await expect(personalButton).toBeFocused();
    await page.getByRole('searchbox',{ name: 'Search the calendar',exact: true }).fill('Study session');
    await expect(eventCard(page)).toHaveCount(0); await expect(page.getByRole('status').filter({ hasText: /\b\d+ dates and references\b/ })).toHaveText('1 dates and references');
    const timings = await eventCard(page,'Study session').evaluate(element => element.getAnimations().map(animation => ({ duration: animation.effect?.getTiming().duration,easing: animation.effect?.getTiming().easing })));
    if (mode === 'on') expect(timings).toContainEqual({ duration: 220,easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }); else expect(timings).toEqual([]);
  });
});
