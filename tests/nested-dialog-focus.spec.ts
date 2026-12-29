import { setMotionCookie } from './fixtures/motion';
import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

for (const lang of ['en'] as const) {
  test(`closing login respects a new focus target in its comparison parent: ${lang}`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/explore?lang=' + lang);
    await catalogReady(page);
    await page.getByRole('article').nth(0).getByRole('checkbox').check();
    await page.getByRole('article').nth(1).getByRole('checkbox').check();
    const compare = page.getByRole('button', { name: 'Compare (2)', exact: true });
    await compare.click();
    await page.getByRole('button', { name: 'Save choices & continue', exact: true }).click();
    const login = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });
    await expect(login.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    await page.keyboard.press('Escape');
    const table = page.getByRole('region', {
      name: 'Comparison table, scroll horizontally to see every choice',
      exact: true,
    });
    await table.click({ position: { x: 4, y: 4 } });
    await expect(table).toBeFocused();
    await page.clock.resume();
    await expect(login).toHaveCount(0);
    await expect(table).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(compare).toBeFocused();
  });

  for (const motion of ['on', 'app', 'device'] as const) {
    for (const opening of ['interrupted', 'complete'] as const) {
      test(`nested login returns focus without closing its parent: ${lang}-${motion}-${opening}`, async ({
        page,
      }) => {
        await page.emulateMedia({
          reducedMotion: motion === 'device' ? 'reduce' : 'no-preference',
        });
        await page.clock.install();
        await setMotionCookie(page, motion === 'app' ? 'off' : 'on');
        await page.goto(`/explore?lang=${lang}`);
        await catalogReady(page);
        const detailTrigger = page
          .getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true })
          .getByRole('button', { name: 'View details', exact: true });
        await detailTrigger.click();
        const save = page.getByRole('button', { name: 'Save & start a plan', exact: true });
        await expect(save).toBeVisible();
        if (opening === 'interrupted')
          await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
        await save.click();
        const login = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });
        const close = login.getByRole('button', { name: 'Close', exact: true });
        await expect(login).toBeVisible();
        if (opening === 'interrupted') {
          await expect(login).toHaveAttribute('data-starting-style', '');
        } else {
          await expect(close).toBeFocused();
          await login.evaluate(async (element) => {
            await Promise.all(element.getAnimations().map((animation) => animation.finished));
          });
          await page.keyboard.press('Tab');
          await expect(close).toBeFocused();
        }
        await page.keyboard.press('Escape');
        if (opening === 'interrupted') await page.clock.resume();
        await expect(login).toHaveCount(0);
        await expect(save).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        const back = page.getByRole('button', { name: 'Back', exact: true });
        await expect(back).toBeFocused();
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        await expect(back).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(detailTrigger).toBeFocused();
        await expect(page.getByRole('dialog')).toHaveCount(0);
      });
    }
  }
}
