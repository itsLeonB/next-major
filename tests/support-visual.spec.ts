import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import { readFileSync } from 'node:fs';

for (const width of [390, 1440])
  for (const lang of ['en'])
    test(
      'Support matches unchanged legacy regions and meal motion: ' + width + '-' + lang,
      async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        await page.goto('/support?lang=' + lang);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            Array.from(document.images).map((image) => image.decode().catch(() => {})),
          );
        });
        const prefix = `${width}-${lang}`;
        await expect(
          page.getByRole('region', { name: 'What your support helps with', exact: true }),
        ).toHaveScreenshot(['reference', 'support', `${prefix}-impact.png`]);
        for (const amount of [25000, 15000, 50000]) {
          await page
            .getByRole('group', { name: 'Suggested amounts', exact: true })
            .getByRole('button', { name: new RegExp(amount / 1000 + '.000') })
            .click();
          await page.locator('.support-mascot').evaluate((el: HTMLImageElement) => el.decode());
          await page.mouse.move(0, 0);
          await expect(page.locator('.coffee-layout')).toHaveScreenshot(
            ['reference', 'support', `${prefix}-${amount}.png`],
            { stylePath: 'tests/support-capture.css' },
          );
        }
        await page.evaluate((width) => window.scrollTo(0, width === 390 ? 800 : 0), width);
        await page.getByRole('button', { name: 'About this demo QR', exact: true }).click();
        await expect(page.getByRole('dialog')).toHaveScreenshot([
          'english',
          'support',
          `${prefix}-demo-dialog.png`,
        ]);
        await page.keyboard.press('Escape');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const reference = JSON.parse(
          readFileSync(
            new URL(`./reference/support/${prefix}-motion.json`, import.meta.url),
            'utf8',
          ),
        );
        for (const [amount, scene, times] of [
          [25000, 'coffee', [0, 704, 1408, 2112, 2624, 3200]],
          [15000, 'noodles', [0, 800, 1536, 2240, 2816, 3200]],
          [50000, 'rendang', [0, 640, 1280, 1920, 2560, 3200]],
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
          for (const time of times) {
            await image.evaluate((el, time) => {
              el.getAnimations()[0].currentTime = time;
            }, time);
            await expect(page.locator('.coffee-scene')).toHaveScreenshot(
              ['reference', 'support', `${prefix}-${scene}-${time}ms.png`],
              { animations: 'allow', stylePath: 'tests/support-capture.css' },
            );
          }
        }
      },
    );
