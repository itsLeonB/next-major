import { test, expect } from '@playwright/test';

test('the existing Explore mascot keeps its CSS motion timing and poses', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/explore?lang=en');
  const mascot = page.locator('span').filter({ has: page.locator('img[src="/assets/majo-v12/explore.webp"]') }).last();
  const animation = await mascot.evaluate(element => {
    const style = getComputedStyle(element);
    const animation = element.getAnimations()[0];
    animation?.pause();
    return { name: style.animationName, duration: style.animationDuration, easing: style.animationTimingFunction, iterations: style.animationIterationCount, frames: (animation?.effect as KeyframeEffect)?.getKeyframes().map(frame => ({ offset: frame.offset, transform: frame.transform })) };
  });
  expect(animation.name).toBe('explore');
  expect(animation.duration).toBe('3.2s');
  expect(animation.easing).toBe('ease-in-out');
  expect(animation.iterations).toBe('1');
  expect(animation.frames).toContainEqual({ offset: 0.24, transform: 'translate(-4px) rotate(-5deg)' });
});

test('filter selection and returning cards keep their existing motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/explore?lang=en');
  await page.getByRole('button', { name: 'University', exact: true }).click();
  const scholarship = page.getByRole('button', { name: 'Scholarship', exact: true });
  await scholarship.click();
  await expect(scholarship).toHaveCSS('animation-duration', '0.18s');
  await expect(page.getByRole('article')).toHaveCSS('animation-duration', '0.22s');
  await expect(page.getByRole('article')).toHaveCSS('animation-timing-function', 'cubic-bezier(0.2, 0.75, 0.25, 1)');
});

for (const preference of ['device', 'app'] as const) {
  test('reduced motion works through the ' + preference + ' preference', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: preference === 'device' ? 'reduce' : 'no-preference' });
    await page.goto('/explore?lang=en&motion=on');
    if (preference === 'app') {
      await page.getByRole('button', { name: 'Account menu', exact: true }).click();
      await page.getByRole('button', { name: 'Reduce motion', exact: true }).focus();
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
    const mascot = page.locator('img[src="/assets/majo-v12/explore.webp"]').locator('..');
    await expect(mascot).toHaveCSS('animation-name', 'none');
    await expect(page.getByRole('article')).toHaveCSS('animation-name', 'none');
    await page.getByRole('button', { name: 'View details', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCSS('animation-name', 'none');
    await expect(page.getByRole('link', { name: 'Official website', exact: true })).toBeVisible();
  });
}

test('keyboard dismissal restores focus to the detail trigger', async ({ page }) => {
  await page.goto('/explore?lang=en');
  const button = page.getByRole('button', { name: 'View details', exact: true });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(button).toBeFocused();
});
