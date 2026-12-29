import { setMotionCookie } from './fixtures/motion';
import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

test('public Home has all destinations without a Catalog server request', async ({ page }) => {
  const calls: string[] = [];
  await page.route('**/_serverFn/**', (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await setMotionCookie(page, 'off');
  await page.goto('/settings');
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Journey passport', exact: true })).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Loading more destinations…' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Explore all destinations', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('United Kingdom');
  await expect(
    page.getByRole('dialog').getByRole('button').filter({ hasText: 'United Kingdom' }),
  ).toContainText('19 opportunities to explore');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'View achievements', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Journey passport', exact: true })).toContainText(
    '0 XP',
  );
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Journey passport', exact: true })).toBeVisible();
  expect(calls).toEqual([]);
  await expect(page.getByRole('link', { name: /Japan.*opportunities to explore/ })).toBeVisible();
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Sign in');
});

for (const lang of ['en'])
  for (const width of [390, 1440]) {
    test('legacy public Home and generated poses: ' + width + '-' + lang, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
      await page.goto('/?lang=' + lang);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images).map((image) => image.decode().catch(() => {})),
        );
      });
      await expect(page).toHaveScreenshot(['english', 'home', `${width}-${lang}-fresh-home.png`], {
        fullPage: true,
      });
      await page.getByRole('button', { name: 'View achievements', exact: true }).click();
      await page.getByRole('button', { name: 'Meet Majo’s expressions', exact: true }).click();
      const buttons = page.locator('.pose-button');
      for (const [i, pose] of ['wave', 'search', 'study', 'plan', 'celebrate', 'rest'].entries()) {
        const button = buttons.nth(i);
        await expect(button.locator(':scope > span').first()).toHaveScreenshot([
          'reference',
          'home',
          `${width}-${lang}-pose-${pose}.png`,
        ]);
      }
    });
    test(
      'public profile and settings explain server saves without guest records: ' +
        width +
        '-' +
        lang,
      async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const privateRequests: string[] = [];
        page.on('request', (request) => {
          if (
            request.url().includes('/_serverFn/') &&
            (request.postData()?.includes('initiatingSessionId') ||
              decodeURIComponent(request.url()).includes('initiatingSessionId'))
          )
            privateRequests.push(request.url());
        });
        await page.goto('/profile?lang=' + lang);
        await expect(
          page.getByRole('heading', { name: 'Sign in to save your study goals.', exact: true }),
        ).toBeVisible();
        await expect(page.getByRole('main')).toContainText('not in this browser');
        await page.getByRole('main').getByRole('link', { name: 'Settings', exact: true }).click();
        await expect(page.getByRole('link', { name: /Bahasa|Switch to English/ })).toHaveCount(0);
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await expect(page.getByRole('main')).not.toContainText(
          /JSON|ChatGPT|Delete account|Hapus akun/,
        );
        expect(privateRequests).toEqual([]);
        expect(
          await page.evaluate(() => ({
            local: localStorage.length,
            session: sessionStorage.length,
          })),
        ).toEqual({ local: 0, session: 0 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      },
    );
  }
for (const source of ['device', 'app'])
  test(
    'Home greeting and gallery keep keyboard/status feedback with ' + source + ' reduced motion',
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: source === 'device' ? 'reduce' : 'no-preference' });
      await setMotionCookie(page, source === 'app' ? 'off' : 'on');
      await page.goto('/?lang=en');
      const greet = page.getByRole('button', { name: 'Say hello to Majo', exact: true });
      await greet.focus();
      await page.keyboard.press('Space');
      await expect(greet).toBeFocused();
      await expect(
        page.getByRole('status').filter({ hasText: 'You’ve got this. I’m right here.' }),
      ).toBeVisible();
      expect(
        await greet.evaluate((element) => element.getAnimations({ subtree: true }).length),
      ).toBe(0);
      await page.getByRole('button', { name: 'View achievements', exact: true }).click();
      const gallery = page.getByRole('button', { name: 'Meet Majo’s expressions', exact: true });
      await gallery.click();
      const celebrate = page.getByRole('button', { name: 'Celebrate', exact: true });
      await celebrate.focus();
      await page.keyboard.press('Enter');
      await expect(celebrate).toHaveAttribute('aria-pressed', 'true');
      await expect(
        page.getByRole('status').filter({ hasText: 'Majo changed expression.' }),
      ).toBeVisible();
      expect(
        await celebrate.evaluate((element) => element.getAnimations({ subtree: true }).length),
      ).toBe(0);
      await page.keyboard.press('Escape');
      await expect(gallery).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('button', { name: 'View achievements', exact: true }),
      ).toBeFocused();
    },
  );
for (const lang of ['en'])
  test(
    'generated mascot poses replay their CSS response and keep focus: ' + lang,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/?lang=' + lang);
      await page.getByRole('button', { name: 'View achievements', exact: true }).click();
      await page.getByRole('button', { name: 'Meet Majo’s expressions', exact: true }).click();
      const pose = page.getByRole('button', { name: 'Celebrate', exact: true });
      await pose.focus();
      await page.keyboard.press('Enter');
      await expect(pose).toBeFocused();
      const figure = pose.locator('.majo-figure');
      await expect(figure).toHaveCSS('animation-duration', '0.7s');
      await expect(figure).toHaveCSS('animation-timing-function', 'ease-out');
      await figure.evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
      await page.keyboard.press('Enter');
      expect(
        await figure.evaluate((el) =>
          el.getAnimations().some((animation) => animation.playState === 'running'),
        ),
      ).toBe(true);
      await expect(pose).toBeFocused();
      await expect(
        page.getByRole('status').filter({ hasText: 'Majo changed expression.' }),
      ).toHaveCount(1);
    },
  );
test('Home greeting retains legacy CSS timing without moving keyboard focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?lang=en');
  const greet = page.getByRole('button', { name: 'Say hello to Majo', exact: true });
  await expect(greet.locator('.home-mascot')).toHaveCSS('animation-duration', '3.2s');
  await greet.focus();
  await page.keyboard.press('Space');
  await expect(greet).toBeFocused();
  await expect(greet.locator('.home-mascot')).toHaveCSS('animation-duration', '0.9s');
  await expect(page.locator('.home-bubble')).toHaveCSS('animation-duration', '0.65s');
  await expect(
    page.getByRole('status').filter({ hasText: 'Even a small step counts.' }),
  ).toBeVisible();
});
