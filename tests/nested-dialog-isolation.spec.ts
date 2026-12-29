import { setMotionCookie } from './fixtures/motion';
import { expect, type Locator, type Page } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

async function accessibilityNode(page: Page, element: Locator) {
  const session = await page.context().newCDPSession(page);
  try {
    const { root } = await session.send('DOM.getDocument');
    const selector = await element.evaluate((node) =>
      node.id
        ? `[id=${JSON.stringify(node.id)}]`
        : `[id=${JSON.stringify(node.closest('[role="dialog"]')?.id)}] [data-slot="dialog-close"]`,
    );
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { nodes } = await session.send('Accessibility.getPartialAXTree', {
      nodeId,
      fetchRelatives: false,
    });
    return nodes[0];
  } finally {
    await session.detach();
  }
}

for (const lang of ['en'] as const) {
  for (const motion of ['on', 'app', 'device'] as const) {
    test(`nested login Close and outside dismissal leave the parent open: ${lang}-${motion}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: motion === 'device' ? 'reduce' : 'no-preference' });
      await setMotionCookie(page, motion === 'app' ? 'off' : 'on');
      await page.goto(`/explore?lang=${lang}`);
      await catalogReady(page);
      const opener = page
        .getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true })
        .getByRole('button', { name: 'View details', exact: true });
      await opener.click();
      const save = page.getByRole('button', { name: 'Save & start a plan', exact: true });
      for (const dismissal of ['close', 'outside']) {
        await save.click();
        const child = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });
        const close = child.getByRole('button', { name: 'Close', exact: true });
        await expect(close).toBeFocused();
        await child.evaluate(async (element) => {
          await Promise.all(element.getAnimations().map((animation) => animation.finished));
        });
        if (dismissal === 'close') await close.click();
        else {
          const bounds = await child.getByRole('heading').boundingBox();
          expect(bounds).not.toBeNull();
          await page.mouse.move(bounds!.x + 4, bounds!.y + 4);
          await page.mouse.down();
          await page.mouse.move(1, 1);
          await page.mouse.up();
          await expect(child).toHaveCount(1);
          await page.mouse.click(1, 1, { button: 'right' });
          await expect(child).toHaveCount(1);
          await page.mouse.click(1, 1);
        }
        await expect(child).toHaveCount(0);
        await expect(save).toBeFocused();
        await expect(
          page.getByRole('dialog', { name: 'ADB–Japan Scholarship Program', exact: true }),
        ).toBeVisible();
      }
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    });

    test(`early comparison login respects another focus owner: ${lang}-${motion}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: motion === 'device' ? 'reduce' : 'no-preference' });
      await page.clock.install();
      await setMotionCookie(page, motion === 'app' ? 'off' : 'on');
      await page.goto(`/explore?lang=${lang}`);
      await catalogReady(page);
      await page.getByRole('article').nth(0).getByRole('checkbox').check();
      await page.getByRole('article').nth(1).getByRole('checkbox').check();
      const compare = page.getByRole('button', { name: 'Compare (2)', exact: true });
      await compare.click();
      const parent = page.getByRole('dialog');
      const table = page.getByRole('region', {
        name: 'Comparison table, scroll horizontally to see every choice',
        exact: true,
      });
      await expect(table).toBeVisible();
      await parent.evaluate(async (element) => {
        await Promise.all(element.getAnimations().map((animation) => animation.finished));
      });
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
      await page.getByRole('button', { name: 'Save choices & continue', exact: true }).click();
      const child = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });

      await expect(child.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
      await page.keyboard.press('Escape');
      await table.click({ position: { x: 4, y: 4 } });
      await expect(table).toBeFocused();
      await page.clock.resume();
      await expect(child).toHaveCount(0);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      await expect(table).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(compare).toBeFocused();
    });

    for (const direction of ['Shift+Tab', 'Tab'] as const) {
      test(`nested login isolates its parent before the first frame: ${lang}-${motion}-${direction}`, async ({
        page,
      }, info) => {
        await page.emulateMedia({
          reducedMotion: motion === 'device' ? 'reduce' : 'no-preference',
        });
        await page.clock.install();
        await setMotionCookie(page, motion === 'app' ? 'off' : 'on');
        await page.goto(`/explore?lang=${lang}`);
        await catalogReady(page);
        const opener = page
          .getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true })
          .getByRole('button', { name: 'View details', exact: true });
        await opener.click();
        const parent = page.locator('[role="dialog"]:not([data-nested])');
        await parent.evaluate(async (element) => {
          await Promise.all(element.getAnimations().map((animation) => animation.finished));
        });
        const save = page.getByRole('button', { name: 'Save & start a plan', exact: true });
        await expect(save).toBeVisible();
        await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
        await save.click();
        const child = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });
        const close = child.getByRole('button', { name: 'Close', exact: true });

        await expect(child).toHaveAttribute('data-starting-style', '');
        const before = {
          parent: await accessibilityNode(page, parent),
          child: await accessibilityNode(page, child),
          close: await accessibilityNode(page, close),
          childFocused: await close.evaluate((element) => element === document.activeElement),
        };
        expect.soft(before.parent.ignored).toBe(true);
        expect.soft(before.child.ignored).toBe(false);
        expect.soft(before.close.ignored).toBe(false);
        expect.soft(before.childFocused).toBe(true);
        await page.keyboard.press(direction);
        const afterTab = await parent.evaluate((element) => ({
          parentFocused: element.contains(document.activeElement),
          active: document.activeElement?.outerHTML,
        }));
        expect.soft(afterTab.parentFocused).toBe(false);
        await page.keyboard.press('Enter');
        const afterEnter = { parentOpen: await parent.count(), childOpen: await child.count() };
        await info.attach('held-frame-isolation', {
          body: JSON.stringify({ before, afterTab, afterEnter }),
          contentType: 'application/json',
        });
        expect.soft(afterEnter).toEqual({ parentOpen: 1, childOpen: 1 });
        await page.clock.resume();
        await expect(close).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(child).toHaveCount(0);
        await expect(save).toBeFocused();
        await expect(parent).not.toHaveAttribute('inert');
        await expect(parent).toHaveCSS('opacity', '1');
        // Reopen from the returned trigger by keyboard, then close with a guard frame pending.
        await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
        await page.keyboard.press('Enter');
        await expect(close).toBeFocused();
        await page.keyboard.press(direction);
        await page.keyboard.press('Escape');
        await page.clock.resume();
        await expect(child).toHaveCount(0);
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
        await expect(opener).toBeFocused();
      });
    }
  }
}
