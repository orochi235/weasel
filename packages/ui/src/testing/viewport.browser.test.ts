/** The browser project's `page.viewport` (`scripts/vitest-viewport.setup.ts`) resolves once the window has resized. */
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';

it('resolves after the resize event, so none is left to land in what a test does next', async () => {
  // From a size of its own, so the first change below is one.
  await page.viewport(800, 600);
  for (const [width, height] of [[640, 480], [900, 500], [640, 480]] as const) {
    let resizes = 0;
    const count = () => { resizes++; };
    window.addEventListener('resize', count);
    await page.viewport(width, height);
    expect([window.innerWidth, window.innerHeight]).toEqual([width, height]);
    expect(resizes).toBeGreaterThan(0);
    const heard = resizes;
    await new Promise((resolve) => { setTimeout(resolve, 700); });
    window.removeEventListener('resize', count);
    expect(resizes).toBe(heard);
  }
});

it('resolves for the size the window already has, which sends no event', async () => {
  await page.viewport(640, 480);
  const from = performance.now();
  await page.viewport(640, 480);
  expect(performance.now() - from).toBeLessThan(2000);
});
