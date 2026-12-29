import { expect, type Locator } from '@playwright/test';

// A confirmed mutation can finish rendering before Playwright checks focus and feedback.
export async function watchListMove(rows: Locator) {
  const samples = await Promise.all(
    (await rows.all()).map(async (row) => {
      await expect(row).toBeInViewport();
      return row.evaluateHandle(async (element) => {
        await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
        const before = element.getBoundingClientRect();
        const animations = new Set<Animation>();
        let frame: number;
        function sample() {
          for (const animation of element.getAnimations()) animations.add(animation);
          frame = requestAnimationFrame(sample);
        }
        sample();
        return async () => {
          await new Promise(requestAnimationFrame);
          cancelAnimationFrame(frame);
          await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
          const after = element.getBoundingClientRect();
          return {
            moved: Math.abs(before.x - after.x) + Math.abs(before.y - after.y),
            timings: [...animations].map((animation) => {
              const timing = animation.effect!.getTiming();
              return { duration: timing.duration, easing: timing.easing };
            }),
          };
        };
      });
    }),
  );
  return async (motion: boolean) => {
    expect(samples.length).toBeGreaterThan(0);
    for (const sample of samples) {
      const { moved, timings } = await sample.evaluate((finish) => finish());
      expect(moved).toBeGreaterThan(3);
      if (motion)
        expect(timings).toContainEqual({
          duration: 220,
          easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
        });
      else expect(timings).toEqual([]);
    }
  };
}
