import { setMotionCookie } from './fixtures/motion';
import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

for (const lang of ['en'])
  for (const width of [390, 1440])
    test(`shared Guide keyboard focus and next action ${width}-${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/?lang=' + lang);
      const guide = page
        .getByRole('button', { name: 'Guide', exact: true })
        .filter({ visible: true });
      await guide.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Quick guide', exact: true })).toBeFocused();
      await expect(dialog.locator('ol > li')).toHaveCount(4);
      await expect(dialog).toContainText('saved on the server');
      await page.keyboard.press('Escape');
      await expect(guide).toBeFocused();
      await guide.click();
      await dialog.getByRole('button', { name: 'Close dialog', exact: true }).click();
      await expect(guide).toBeFocused();
      await guide.click();
      await dialog.getByRole('link', { name: 'Continue journey', exact: true }).click();
      await expect(page).toHaveURL(/\/profile/);
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });

for (const lang of ['en'])
  for (const width of [390, 1440])
    test(`whole guest Passport keeps its mission stamps and rewards ${width}-${lang}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 2400 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/?lang=' + lang);
      await page.getByRole('button', { name: 'View achievements', exact: true }).click();
      await expect(page.getByRole('dialog')).toContainText('Your next preparation mission');
      await expect(page.getByRole('dialog')).toContainText('50 XP');
      await expect(page.locator('.catalog-modal-body')).toHaveScreenshot([
        'reference',
        'retained',
        `${width}-${lang}-guest-passport.png`,
      ]);
    });

for (const lang of ['id', 'en'])
  test(`English SSR titles and navigation ignore legacy language ${lang}`, async ({
    page,
    request,
  }) => {
    for (const [path, en] of [
      ['/', 'My journey'],
      ['/explore', 'Explore'],
      ['/calendar', 'Calendar'],
      ['/plans', 'My plans'],
      ['/plans/not-owned', 'My plans'],
      ['/profile', 'My account'],
      ['/settings', 'Settings'],
      ['/support', 'Support'],
    ]) {
      const title = `${en} · NextMajor`;
      expect(await (await request.get(`${path}?lang=${lang}`)).text()).toContain(
        `<title>${title}</title>`,
      );
      await page.goto(`${path}?lang=${lang}`);
      await expect(page).toHaveTitle(title);
    }
    await page.getByRole('link', { name: 'My journey', exact: true }).click();
    await expect(page).toHaveTitle(`My journey · NextMajor`);
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    await expect(page.getByRole('link', { name: /Bahasa|Switch to English/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(`My journey · NextMajor`);
  });

for (const lang of ['en'])
  test(`Home stage destinations and country gallery ${lang}`, async ({ page }) => {
    await page.goto('/?lang=' + lang);
    const stages = page.getByRole('link').filter({ hasText: 'Choose opportunities' });
    await expect(stages).toHaveAttribute('href', /\/explore/);
    await expect(
      page.getByRole('link').filter({ hasText: 'Prepare applications' }),
    ).toHaveAttribute('href', /\/plans\?.*status=preparing/);
    await expect(page.getByRole('link').filter({ hasText: 'Record submission' })).toHaveAttribute(
      'href',
      /\/plans\?.*status=preparing/,
    );
    const countries = page.getByRole('button', { name: 'Explore all destinations', exact: true });
    await countries.click();
    await expect(page.getByRole('dialog')).toContainText('One world, many possibilities.');
    await page.keyboard.press('Escape');
    await expect(countries).toBeFocused();
    await countries.click();
    await page.getByRole('dialog').getByRole('button').filter({ hasText: 'Japan' }).click();
    await expect(page).toHaveURL(/\/explore\?.*country=japan/);
  });

for (const lang of ['en'])
  test(`repeated Majo taps replace the visible-message timer and route reentry resets it ${lang}`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?lang=' + lang);
    await page.clock.pauseAt(new Date('2026-07-01T05:00:10Z'));
    const message = page.getByRole('status').filter({ hasText: /Majo|right here|small step/ });
    const greet = page.getByRole('button', { name: 'Say hello to Majo', exact: true });
    const hello = 'You’ve got this. I’m right here.';
    const after = 'Even a small step counts.';
    await greet.click();
    await expect(message).toHaveText(hello);
    await page.clock.runFor(2000);
    await greet.click();
    await page.clock.runFor(1000);
    await expect(message).toHaveText(hello);
    await page.clock.runFor(1800);
    await expect(message).toHaveText(after);
    await greet.click();
    await page.clock.runFor(1000);
    await page.getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Explore opportunities', exact: true }),
    ).toBeVisible();
    await page.clock.runFor(5000);
    await page.getByRole('link', { name: 'My journey', exact: true }).click();
    await expect(message).toHaveText('I’m Majo. Let’s find your next step.');
    await page.clock.runFor(3000);
    await expect(message).not.toHaveText(after);
  });

for (const lang of ['en'])
  for (const reduced of ['none', 'app', 'device'])
    test(`main route-entry reveal follows route-only and motion guards: ${lang}-${reduced}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: reduced === 'device' ? 'reduce' : 'no-preference' });
      await setMotionCookie(page, reduced === 'app' ? 'off' : 'on');
      await page.goto(`/?lang=${lang}`);
      const main = page.getByRole('main');
      if (reduced === 'none') {
        const observed = page.waitForFunction(() => {
          const animation = document.getElementById('main')?.getAnimations()[0];
          if (!animation) return null;
          animation.pause();
          const effect = animation.effect as KeyframeEffect;
          return { frames: effect.getKeyframes(), timing: effect.getTiming() };
        });
        await page.getByRole('link', { name: 'Explore', exact: true }).click();
        const motion = await (await observed).jsonValue();
        expect(motion!.frames[0]).toMatchObject({ opacity: '0.65', transform: 'translateY(4px)' });
        expect(motion!.frames[1]).toMatchObject({ opacity: '1', transform: 'none' });
        expect(motion!.timing).toMatchObject({
          duration: 220,
          easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
        });
        await main.evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
      } else await page.getByRole('link', { name: 'Explore', exact: true }).click();
      await expect(page.getByRole('searchbox')).toBeVisible();
      expect(await main.evaluate((el) => el.getAnimations().length)).toBe(0);
      await page.getByRole('searchbox').fill('MEXT');
      await expect(page.getByRole('article')).toHaveCount(1);
      expect(await main.evaluate((el) => el.getAnimations().length)).toBe(0);
    });
