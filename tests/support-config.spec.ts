import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import config from '../assets/support.json' with { type: 'json' };

// The same browser contract runs against the real default and local configured builds.
for (const lang of ['en'])
  for (const width of [390, 1440])
    test(
      'Support reflects only its Git-managed QR configuration: ' + width + '-' + lang,
      async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const requests: string[] = [];
        page.on('request', (request) => {
          if (request.method() !== 'GET' || request.url().includes('/_serverFn/'))
            requests.push(request.url());
        });
        await page.goto('/support?lang=' + lang);
        const ticket = page.getByRole('main').getByRole('complementary');
        const imageType = /^data:image\/(png|jpeg|webp);base64,/.exec(config.qrisImage)?.[1];
        if (imageType && config.recipientName) {
          await expect(
            page.getByRole('heading', { name: 'QRIS NextMajor', exact: true }),
          ).toBeVisible();
          const image = page.getByRole('img', {
            name: 'QRIS · ' + config.recipientName,
            exact: true,
          });
          await expect(image).toHaveAttribute('src', '/assets/support-qris.' + imageType);
          expect(
            await image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
          ).toBe(true);
          await expect(ticket).toContainText(config.recipientName);
          if (config.providerName) await expect(ticket).toContainText(config.providerName);
          const download = page.getByRole('link', { name: 'Save QRIS image', exact: true });
          await expect(download).toHaveAttribute('download', 'NextMajor_QRIS.png');
          const response = await page.request.get((await download.getAttribute('href'))!);
          expect(response.ok()).toBe(true);
          expect(await response.body()).toEqual(
            Buffer.from(config.qrisImage.split(',')[1]!, 'base64'),
          );
          if (process.env.SUPPORT_CONFIG_VISUAL === '1') {
            await page.evaluate(async () => {
              await document.fonts.ready;
              await Promise.all(
                Array.from(document.images).map((image) => image.decode().catch(() => {})),
              );
            });
            await expect(page.locator('.coffee-layout')).toHaveScreenshot(
              ['reference', 'support', `${width}-${lang}-configured.png`],
              { stylePath: 'tests/support-capture.css' },
            );
          }
          const event = page.waitForEvent('download');
          await download.click();
          expect((await event).suggestedFilename()).toBe('NextMajor_QRIS.png');
          await expect(ticket).toContainText('NextMajor does not automatically confirm payments.');
          await expect(
            page.getByRole('button', { name: /About this demo QR|Tentang QR demo ini/ }),
          ).toHaveCount(0);
        } else {
          await expect(
            page.getByRole('heading', { name: 'QRIS preview', exact: true }),
          ).toBeVisible();
          const image = page.getByRole('img', {
            name: 'NextMajor QRIS example. DEMO, not a payment code.',
            exact: true,
          });
          await expect(image).toHaveAttribute('src', '/assets/qris-demo.svg');
          expect(
            await image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
          ).toBe(true);
          await expect(
            page.getByText('Design preview. Not for payment.', { exact: true }),
          ).toBeVisible();
          await expect(
            page.getByRole('link', { name: /Save QRIS|Simpan gambar QRIS/ }),
          ).toHaveCount(0);
        }
        await page
          .getByRole('group', { name: 'Suggested amounts', exact: true })
          .getByRole('button', { name: /50.000/ })
          .click();
        await expect(ticket).toContainText('50.000');
        await expect(page.getByRole('main')).toContainText(
          'Every feature and XP reward stays the same',
        );
        await expect(
          page.getByRole('button', {
            name: /payment verified|payment successful|Aku Sudah Traktir|Share|Bagikan/i,
          }),
        ).toHaveCount(0);
        expect(requests).toEqual([]);
      },
    );
