/**
 * Delete-batch undo must restore paint order: open a multi-path SVG, select
 * all, delete, undo, and compare the canvas before and after.
 *
 * Part of `npm run test:e2e:draw`, which ci.yml and `test:fleet:postbuild` run after the build.
 */
import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

/**
 * 24 overlapping rects, each inset from the one below it, so every rect but the top one shows only in a band
 * along its left and top edges (and a thinner one right and bottom). Fills are picked so neighbors differ by
 * more than 160 in some channel and any two by at least 36: pixelmatch's 0.1 threshold forgives far less than
 * the 17-point steps of a gradient ramp, so the oracle below reads each band's color directly instead.
 */
const FILLS: readonly (readonly [number, number, number])[] = [
  [236, 81, 81], [21, 193, 71], [171, 81, 236], [193, 171, 21], [81, 210, 236], [193, 21, 114],
  [119, 236, 81], [29, 21, 193], [236, 132, 81], [21, 193, 129], [223, 81, 236], [157, 193, 21],
  [81, 158, 236], [193, 21, 57], [81, 236, 94], [86, 21, 193], [236, 184, 81], [21, 193, 186],
  [236, 81, 196], [100, 193, 21], [81, 106, 236], [193, 43, 21], [81, 236, 146], [143, 21, 193],
];
const N = FILLS.length;
const W = 600, H = 400;
const rectAt = (i: number) => ({ x: 40 + i * 8, y: 40 + i * 6, w: W - 80 - i * 12, h: H - 80 - i * 10 });
/** A document point only rect `i` shows: the middle of its left band, at a height every rect covers. */
const bandPoint = (i: number) => ({ x: rectAt(i).x + 4, y: 200 });

function makeStackedSvg(): string {
  const hh = (n: number): string => n.toString(16).padStart(2, '0');
  const rects = FILLS.map(([r, g, b], i) => {
    const { x, y, w, h } = rectAt(i);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#${hh(r)}${hh(g)}${hh(b)}"/>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ` +
    `width="${W}" height="${H}">` +
    rects.join('') +
    `</svg>`
  );
}

const TOLERANCE = 12;
const near = (png: PNG, px: number, py: number, [r, g, b]: readonly number[]): boolean => {
  const o = (py * png.width + px) * 4;
  return Math.abs(png.data[o] - r) <= TOLERANCE && Math.abs(png.data[o + 1] - g) <= TOLERANCE && Math.abs(png.data[o + 2] - b) <= TOLERANCE;
};

/**
 * Where the document sits on the canvas, read from the screenshot rather than assumed from a zoom: the box of
 * the bottom rect's color is that rect's bounds, (40, 40) to (560, 360) in the document. Null while it does
 * not show, or shows too small for the 8-unit bands to be sampled.
 */
function placement(png: PNG): ((x: number, y: number) => [number, number]) | null {
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let py = 0; py < png.height; py++) {
    for (let px = 0; px < png.width; px++) {
      if (!near(png, px, py, FILLS[0])) continue;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }
  if (maxX < 0) return null;
  const r0 = rectAt(0);
  const sx = (maxX - minX + 1) / r0.w;
  const sy = (maxY - minY + 1) / r0.h;
  // Under 0.4 an 8-unit band is narrower than about three pixels, and its middle could take an antialiased edge.
  if (sx < 0.4 || sy < 0.4) return null;
  return (x, y) => [Math.floor(minX + (x - r0.x) * sx), Math.floor(minY + (y - r0.y) * sy)];
}

/** For each rect, whether its band shows its own color, given where the document sits. */
function bandsShowing(png: PNG, at: (x: number, y: number) => [number, number]): boolean[] {
  return FILLS.map((fill, i) => {
    const p = bandPoint(i);
    const [px, py] = at(p.x, p.y);
    return near(png, px, py, fill);
  });
}

async function waitForRepaint(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => r())),
  ));
}

test('multi-delete + undo preserves paint order', async ({ page }) => {
  await page.goto('/weasel/draw/');
  await page.waitForSelector('.wd-canvas-host canvas');
  await waitForRepaint(page);
  await page.waitForTimeout(200);

  // Click "Open…" and feed the SVG buffer via the filechooser.
  const [fileChooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Open…' }).click(),
  ]);
  await fileChooser.setFiles({
    name: 'stacked.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(makeStackedSvg(), 'utf8'),
  });

  const canvasHost = page.locator('.wd-canvas-host');
  const canvasEl = canvasHost.locator('canvas').first();
  // Dev HUDs sit over the canvas and change between dispatches, and a
  // Playwright element screenshot is a pixel-clip of the viewport, so it
  // captures them regardless of DOM nesting. Hide every non-canvas sibling
  // inside `.wd-canvas-host`.
  await page.evaluate(() => {
    const host = document.querySelector('.wd-canvas-host');
    if (host) {
      for (const child of Array.from(host.children)) {
        if (child.tagName !== 'CANVAS') (child as HTMLElement).style.display = 'none';
      }
    }
  });
  await waitForRepaint(page);
  // Focus the canvas so keyboard input lands in the kit's keybinding handler.
  await canvasEl.click({ position: { x: 5, y: 5 } });
  // The click selects under the cursor; clear selection so the "before"
  // screenshot has no selection chrome.
  await page.keyboard.press('Escape');
  await waitForRepaint(page);

  // The import is done when every rect's band shows its own color; until then the canvas may hold the
  // previous scene or nothing.
  let bufBefore: Buffer = Buffer.alloc(0);
  const seen: { at: ((x: number, y: number) => [number, number]) | null } = { at: null };
  await expect
    .poll(async () => {
      bufBefore = await canvasEl.screenshot();
      const png = PNG.sync.read(bufBefore);
      seen.at = placement(png);
      return seen.at ? bandsShowing(png, seen.at).filter((shown) => !shown).length : N;
    }, { message: 'every rect of the imported SVG shows in its band', timeout: 15_000 })
    .toBe(0);
  const toScreen = seen.at!;

  await page.keyboard.press('ControlOrMeta+a');
  await waitForRepaint(page);
  await page.keyboard.press('Delete');

  // Every rect is gone, not just the one on top.
  await expect
    .poll(async () => bandsShowing(PNG.sync.read(await canvasEl.screenshot()), toScreen).filter(Boolean).length, {
      message: 'no rect still shows in its band after Delete',
      timeout: 5_000,
    })
    .toBe(0);

  await page.keyboard.press('ControlOrMeta+z');
  await waitForRepaint(page);
  // Undo restores both the items AND the prior selection — clear it so the
  // "after" screenshot has no selection chrome and matches "before".
  await page.keyboard.press('Escape');
  await waitForRepaint(page);

  // Each rect back in its own band is each one back in its place in the paint order.
  await expect
    .poll(
      async () =>
        bandsShowing(PNG.sync.read(await canvasEl.screenshot()), toScreen)
          .map((shown, i) => (shown ? -1 : i))
          .filter((i) => i >= 0),
      { message: 'rects whose band does not show their own color after undo', timeout: 5_000 },
    )
    .toEqual([]);

  const bufAfter = await canvasEl.screenshot();

  const before = PNG.sync.read(bufBefore);
  const after = PNG.sync.read(bufAfter);
  expect(after.width).toBe(before.width);
  expect(after.height).toBe(before.height);
  const diff = new PNG({ width: before.width, height: before.height });
  const mismatched = pixelmatch(
    before.data,
    after.data,
    diff.data,
    before.width,
    before.height,
    { threshold: 0.1 },
  );
  const ratio = mismatched / (before.width * before.height);
  expect(ratio, `mismatched pixels ratio ${ratio}`).toBeLessThan(0.005);
});
