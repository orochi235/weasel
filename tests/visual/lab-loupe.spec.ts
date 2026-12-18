/**
 * That the lens actually magnifies, for a drawn trial and a DOM one.
 *
 * No committed baseline: the claims are structural, and structure is portable
 * where a PNG is not. jsdom can assert everything else about a loupe — aim,
 * factor, mode, the lens raised and put away — but not that the picture inside
 * it is bigger than the one outside, which is the whole point.
 */
import { expect, type Page, test } from './fixture';

const DEMO_ID = 'lab-loupe';

// The demo is a lazy chunk pulling in labkit and its stylesheet, and this file
// sorts early enough to be the one that pays the dev server's cold compile —
// which on its own exceeds the 30s default.
test.describe.configure({ timeout: 90_000 });

/** `drawDetail` in the demo rules alternating single-world-pixel bars across
 *  world (80..160, 90..160); the view opens at pan (24, 24), zoom 1. */
const RULES = { x: 24 + 120, y: 24 + 125 };
/** A scanline across the middle of the patch, in stack CSS px. */
const SCAN = { x: 24 + 85, w: 70, y: 24 + 125 };

/** Share of neighbouring pixels along a scanline that are byte-identical. One
 *  world pixel wide, the bars alternate on almost every pair; magnified n×,
 *  each holds flat for n before stepping. */
async function flatness(page: Page, selector: string, scan = SCAN): Promise<number> {
  return page.evaluate(
    async ({ selector, scan }) => {
      const c = document.querySelector<HTMLCanvasElement>(selector);
      if (!c) throw new Error(`no canvas for ${selector}`);
      const ctx = await window.weaselCanvasSnapshot(c);
      const dpr = c.width / c.getBoundingClientRect().width;
      const { data } = ctx.getImageData(
        Math.round(scan.x * dpr),
        Math.round(scan.y * dpr),
        Math.round(scan.w * dpr),
        1,
      );
      const px: string[] = [];
      for (let i = 0; i < data.length; i += 4) px.push(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      let same = 0;
      for (let i = 1; i < px.length; i++) if (px[i] === px[i - 1]) same++;
      return same / (px.length - 1);
    },
    { selector, scan },
  );
}

async function openLab(page: Page): Promise<{ x: number; y: number }> {
  await page.goto(`/#${DEMO_ID}`);
  await page.waitForSelector('.lk-canvas-stack__canvas');
  await page.waitForTimeout(500);
  const box = await page.locator('.lk-canvas-stack').first().boundingBox();
  if (!box) throw new Error('no canvas stack');
  return box;
}

test(`${DEMO_ID} — the canvas lens magnifies what the stack drew`, async ({ page }) => {
  const box = await openLab(page);

  // The same bars, unmagnified, read off the stack's own canvas first: the lens
  // covers the whole patch once it is up.
  const before = await flatness(page, '.lk-canvas-stack__canvas');
  expect(before).toBeLessThan(0.35);

  await page.getByRole('button', { name: 'Loupe' }).first().click();
  await page.mouse.move(box.x + RULES.x, box.y + RULES.y);
  await page.waitForTimeout(400);

  // 4× holds three of every four pairs flat, whatever the rasterizer.
  const after = await flatness(page, '.lk-loupe__canvas', { x: 30, w: 140, y: 100 });
  expect(after).toBeGreaterThan(0.6);
  expect(after).toBeGreaterThan(before * 2);
});

test(`${DEMO_ID} — the wheel zooms the trial under the lens, not the lens`, async ({ page }) => {
  const box = await openLab(page);
  await page.getByRole('button', { name: 'Loupe' }).first().click();
  await page.mouse.move(box.x + RULES.x, box.y + RULES.y);
  const lens = page.locator('.lk-lens-interior');
  const opened = await lens.boundingBox();
  const zoom = page.getByRole('group', { name: 'Zoom' });
  await expect(zoom).toContainText('100%');

  await page.mouse.wheel(0, -400);
  await expect(zoom).not.toContainText('100%');
  expect(await lens.boundingBox()).toEqual(opened);
});

test(`${DEMO_ID} — the lens takes no pointer events`, async ({ page }) => {
  const box = await openLab(page);
  await page.getByRole('button', { name: 'Loupe' }).first().click();
  await page.mouse.move(box.x + RULES.x, box.y + RULES.y);
  await expect(page.locator('.lk-lens-interior')).toBeVisible();

  const under = await page.evaluate(
    (p) => document.elementFromPoint(p.x, p.y)?.className ?? null,
    { x: box.x + RULES.x, y: box.y + RULES.y },
  );
  expect(under).not.toMatch(/lk-(lens|loupe)/);
});

test(`${DEMO_ID} — the DOM lens re-renders the instrument bigger`, async ({ page }) => {
  await openLab(page);

  await page.getByRole('button', { name: 'Add trial' }).click();
  await page.getByRole('menuitem', { name: 'Written detail' }).click();
  const trial = page.locator('.lk-trial').filter({ hasText: 'Written detail' }).first();
  await trial.getByRole('button', { name: 'Loupe' }).click();

  const plain = await trial.locator('.lab-loupe-line').first().boundingBox();
  if (!plain) throw new Error('no line to aim at');
  await page.mouse.move(plain.x + plain.width / 2, plain.y + plain.height * 2);

  // The lab's lens layer lies over every trial, so the copy is not inside the one it shows.
  const magnified = await page.locator('.lk-lens-interior .lab-loupe-line').first().boundingBox();
  if (!magnified) throw new Error('no line in the lens');
  // Laid out once and scaled by the camera the lens hands over: it opens at 4×, and the trial at zoom 1.
  expect(magnified.height / plain.height).toBeCloseTo(4, 1);
});
