import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

test('the existing Explore mascot keeps its CSS motion timing and poses', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/explore?lang=en');
  const mascot = page
    .locator('span')
    .filter({ has: page.locator('img[src="/assets/majo-v12/explore.webp"]') })
    .last();
  const animation = await mascot.evaluate((element) => {
    const style = getComputedStyle(element);
    const animation = element.getAnimations()[0];
    animation?.pause();
    return {
      name: style.animationName,
      duration: style.animationDuration,
      easing: style.animationTimingFunction,
      iterations: style.animationIterationCount,
      frames: (animation?.effect as KeyframeEffect)
        ?.getKeyframes()
        .map((frame) => ({ offset: frame.offset, transform: frame.transform })),
    };
  });
  expect(animation.name).toBe('explore');
  expect(animation.duration).toBe('3.2s');
  expect(animation.easing).toBe('ease-in-out');
  expect(animation.iterations).toBe('1');
  expect(animation.frames).toContainEqual({
    offset: 0.24,
    transform: 'translate(-4px) rotate(-5deg)',
  });
});

test('filter selection and returning cards keep their existing motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/explore?lang=en');
  await catalogReady(page);
  await page.getByRole('button', { name: 'University', exact: true }).click();
  const scholarship = page.getByRole('button', { name: 'Scholarship', exact: true });
  await scholarship.click();
  await expect(scholarship).toHaveCSS('animation-duration', '0.18s');
  await expect(page.getByRole('article').first()).toHaveCSS('animation-duration', '0.22s');
  await expect(page.getByRole('article').first()).toHaveCSS(
    'animation-timing-function',
    'cubic-bezier(0.2, 0.75, 0.25, 1)',
  );
});

for (const preference of ['device', 'app'] as const) {
  test('reduced motion works through the ' + preference + ' preference', async ({ page }) => {
    await page.emulateMedia({
      reducedMotion: preference === 'device' ? 'reduce' : 'no-preference',
    });
    await page.goto('/explore?lang=en');
    await catalogReady(page);
    if (preference === 'app') {
      await page.getByRole('button', { name: 'Account menu', exact: true }).click();
      await page.getByRole('button', { name: 'Reduce motion', exact: true }).focus();
      await page.keyboard.press('Space');
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
    const mascot = page.locator('img[src="/assets/majo-v12/explore.webp"]').locator('..');
    await expect(mascot).toHaveCSS('animation-name', 'none');
    await expect(page.getByRole('article').first()).toHaveCSS('animation-name', 'none');
    await page
      .getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true })
      .getByRole('button', { name: 'View details', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCSS('animation-name', 'none');
    await expect(page.getByRole('link', { name: 'Official website', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await expect(page.getByRole('form', { name: 'Opportunity filters' })).toHaveCSS(
      'animation-name',
      'none',
    );
    const runningMotion = await page
      .getByRole('article')
      .first()
      .evaluate(
        (element) =>
          element.getAnimations().filter((animation) => animation.playState === 'running').length,
      );
    expect(runningMotion).toBe(0);
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page.locator('[aria-live=polite]').last()).toContainText('Filters applied.');
  });
}

test('existing cards move from their live positions with the pre-port duration and easing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('/explore?lang=en');
  const card = page.getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true });
  await expect(card).toBeVisible();
  await card.evaluate((element) =>
    element.getAnimations().forEach((animation) => animation.finish()),
  );
  const before = await card.boundingBox();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const movement = await card.evaluate((element) => {
    const animation = element.getAnimations().find((animation) => !('animationName' in animation))!;
    const effect = animation.effect as KeyframeEffect;
    animation.pause();
    const first = new DOMMatrixReadOnly(String(effect.getKeyframes()[0]!.transform));
    animation.currentTime = Number(effect.getTiming().duration);
    const final = element.getBoundingClientRect();
    return {
      duration: effect.getTiming().duration,
      easing: effect.getTiming().easing,
      x: first.m41,
      y: first.m42,
      finalX: final.x,
      finalY: final.y,
    };
  });
  expect(movement.duration).toBe(220);
  expect(movement.easing).toBe('cubic-bezier(0.2, 0.75, 0.25, 1)');
  expect(Math.abs(movement.x - (before!.x - movement.finalX))).toBeLessThan(0.01);
  expect(Math.abs(movement.y - (before!.y - movement.finalY))).toBeLessThan(0.01);
});

test('keyboard dismissal restores focus to the detail trigger', async ({ page }) => {
  await page.goto('/explore?lang=en');
  await catalogReady(page);
  const button = page
    .getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true })
    .getByRole('button', { name: 'View details', exact: true });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(button).toBeFocused();
});

test('Reduce motion stays after a reload and never enters the URL', async ({ page }) => {
  await page.goto('/explore');
  await catalogReady(page);
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Reduce motion', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
  expect(await (await page.request.get('/explore')).text()).toContain('data-motion="off"');
  expect(page.url()).not.toContain('motion');
});

test('a motion value in a link does not change the setting', async ({ page }) => {
  await page.goto('/explore?motion=off');
  await catalogReady(page);
  await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
});
