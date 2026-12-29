import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import { readFileSync } from 'node:fs';

for (const width of [390, 1440])
  for (const lang of ['en'])
    test(
      'Support keeps meal animation timing and keyframes: ' + width + '-' + lang,
      async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/support?lang=' + lang);
        const prefix = `${width}-${lang}`;
        const reference = JSON.parse(
          readFileSync(
            new URL(`./reference/support/${prefix}-motion.json`, import.meta.url),
            'utf8',
          ),
        );
        for (const [amount, scene] of [
          [25000, 'coffee'],
          [15000, 'noodles'],
          [50000, 'rendang'],
        ] as const) {
          await page
            .getByRole('group', { name: 'Suggested amounts', exact: true })
            .getByRole('button', { name: new RegExp(amount / 1000 + '.000') })
            .click();
          const image = page.locator('.support-mascot');
          await image.evaluate((el: HTMLImageElement) => el.decode());
          const actual = await image.evaluate((el) => {
            const animation = el.getAnimations()[0];
            animation.pause();
            return {
              timing: animation.effect!.getTiming(),
              keyframes: (animation.effect as KeyframeEffect).getKeyframes(),
              origin: getComputedStyle(el).transformOrigin,
            };
          });
          expect(actual).toEqual(reference[scene]);
        }
      },
    );
