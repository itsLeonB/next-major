import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

// Motion values come from the pre-port majo-nod, nm19-reveal and list-change rules.
test('Calendar mascot and filter motion retain their source poses, timing and sequence', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=7');
  const mascot = page.locator('.calendar-mascot');
  const greeting = await mascot.evaluate((element) => {
    const animation = element.getAnimations()[0]!;
    animation.pause();
    const style = getComputedStyle(element);
    return {
      duration: style.animationDuration,
      easing: style.animationTimingFunction,
      iterations: style.animationIterationCount,
      frames: (animation.effect as KeyframeEffect)
        .getKeyframes()
        .map((frame) => ({ offset: frame.offset, transform: frame.transform })),
    };
  });
  expect(greeting.duration).toBe('3.2s');
  expect(greeting.easing).toBe('ease-in-out');
  expect(greeting.iterations).toBe('1');
  expect(greeting.frames).toEqual([
    { offset: 0, transform: 'none' },
    { offset: 0.22, transform: 'translateY(-6px) rotate(-2deg)' },
    { offset: 0.44, transform: 'translateY(2px) rotate(2deg)' },
    { offset: 0.66, transform: 'translateY(-3px)' },
    { offset: 0.82, transform: 'none' },
    { offset: 1, transform: 'none' },
  ]);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const disclosure = await page
    .getByRole('form', { name: 'Calendar filter choices' })
    .evaluate((element) => {
      const animation = element.getAnimations()[0]!;
      animation.pause();
      const effect = animation.effect as KeyframeEffect;
      return {
        duration: effect.getTiming().duration,
        easing: getComputedStyle(element).animationTimingFunction,
        first: effect.getKeyframes()[0],
      };
    });
  expect(disclosure.duration).toBe(220);
  expect(disclosure.easing).toBe('cubic-bezier(0.2, 0.75, 0.25, 1)');
  expect(disclosure.first).toMatchObject({ opacity: '0.7', transform: 'translateY(-4px)' });
  await page.getByRole('button', { name: 'Official', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Official', exact: true })).toHaveCSS(
    'animation-duration',
    '0.18s',
  );
});

test('Calendar cards move from their live positions when filter disclosure changes layout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=7');
  const card = page.getByRole('article').first();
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

test('empty feedback and returning Calendar rows retain their source entry motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=7');
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.getByRole('searchbox').fill('no-such-calendar-record');
  const empty = page
    .getByRole('heading', {
      name: 'No official dates or references for this selection.',
      exact: true,
    })
    .locator('..');
  const inspect = (element: Element) => {
    const animation = element.getAnimations().find((animation) => !('animationName' in animation))!;
    animation.pause();
    const effect = animation.effect as KeyframeEffect;
    return {
      duration: effect.getTiming().duration,
      easing: effect.getTiming().easing,
      first: effect.getKeyframes()[0],
    };
  };
  const feedback = await empty.evaluate(inspect);
  expect(feedback.duration).toBe(220);
  expect(feedback.easing).toBe('cubic-bezier(0.2, 0.75, 0.25, 1)');
  expect(feedback.first).toMatchObject({ opacity: '0.65', transform: 'translateY(4px)' });
  await page.getByRole('searchbox').fill('');
  const entry = await page.getByRole('article').first().evaluate(inspect);
  expect(entry.duration).toBe(220);
  expect(entry.easing).toBe('cubic-bezier(0.2, 0.75, 0.25, 1)');
  expect(entry.first).toMatchObject({ opacity: '0.65', transform: 'translateY(6px)' });
});

for (const preference of ['device', 'app'] as const) {
  test(
    'Calendar honors ' + preference + ' reduced motion without losing status or source text',
    async ({ page }) => {
      await page.emulateMedia({
        reducedMotion: preference === 'device' ? 'reduce' : 'no-preference',
      });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.goto('/calendar?lang=en&year=2026&month=7');
      if (preference === 'app') {
        await page.getByRole('button', { name: 'Account menu', exact: true }).click();
        await page.getByRole('button', { name: 'Reduce motion', exact: true }).click();
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      }
      await expect(page.locator('.calendar-mascot')).toHaveCSS('animation-name', 'none');
      await expect(page.getByRole('article').first()).toHaveCSS('animation-name', 'none');
      await page.getByRole('button', { name: 'Filters', exact: true }).click();
      await expect(page.getByRole('form', { name: 'Calendar filter choices' })).toHaveCSS(
        'animation-name',
        'none',
      );
      expect(
        await page
          .getByRole('article')
          .first()
          .evaluate(
            (element) =>
              element.getAnimations().filter((animation) => animation.playState === 'running')
                .length,
          ),
      ).toBe(0);
      await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
      await expect(page.getByRole('status')).toContainText('Filters applied.');
      await expect(
        page
          .getByRole('article')
          .first()
          .getByRole('link', { name: 'Check official source (new tab)', exact: true }),
      ).toBeVisible();
    },
  );
}
