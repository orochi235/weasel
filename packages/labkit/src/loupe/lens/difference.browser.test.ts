import { paintDifference } from '@weasel-js/labkit/testing/lens';
import { expect, test } from 'vitest';
import { requireValue } from '../../testing/require';
import type { LensCapture } from '../sources/lensSource';

// What `paintDifference` puts on a canvas — the crop about the reticle, the
// nearest-neighbor enlargement, and the lit and dimmed pixels — is only
// readable in a browser, which has real bitmaps and a real 2D context.

/** A 2×2 capture of opaque gray, its bottom-right pixel `last`, aimed at its center. */
async function capture(last: readonly [number, number, number], pixel = 3): Promise<LensCapture> {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 2;
  const ctx = requireValue(c.getContext('2d'));
  const data = new Uint8ClampedArray(16);
  for (let i = 0; i < 4; i += 1) data.set([100, 100, 100, 255], i * 4);
  data.set([...last, 255], pixel * 4);
  ctx.putImageData(new ImageData(data, 2, 2), 0, 0);
  return {
    bitmap: await createImageBitmap(c),
    dpr: 1,
    box: { width: 2, height: 2 },
    at: { x: 1, y: 1 },
  };
}

test('lights the pixel that differs and dims the rest, enlarged about the reticle', async () => {
  const base = await capture([100, 100, 100]);
  const compared = await capture([200, 100, 100]);
  const canvas = document.createElement('canvas');
  const changed = paintDifference(canvas, base, compared, {
    size: { width: 40, height: 40 },
    factor: 10,
  });
  expect(changed).toBe(1);
  const ctx = requireValue(canvas.getContext('2d'));
  const sd = canvas.width / 40;
  // The reticle, at the capture's center, lands on the canvas's center; each
  // capture pixel is 10 CSS px wide either side of it.
  const at = (x: number, y: number) => [
    ...ctx.getImageData(Math.round(x * sd), Math.round(y * sd), 1, 1).data,
  ];
  expect(at(25, 25)).toEqual([255, 0, 255, 255]);
  const dimmed = at(15, 15);
  // The canvas keeps colors premultiplied, so a translucent one comes back within a step or two.
  for (const channel of dimmed.slice(0, 3)) expect(Math.abs(channel - 100)).toBeLessThanOrEqual(2);
  expect(dimmed[3]).toBe(64);
  // Outside the capture, nothing is drawn.
  expect(at(2, 2)[3]).toBe(0);
});

test.each([1, 3])('compares a change at pixel %s on a denser vertical grid', async (pixel) => {
  const base = await capture([100, 100, 100]);
  const compared = await capture([200, 100, 100], pixel);
  try {
    const canvas = document.createElement('canvas');
    const box = { width: 2, height: 1 };
    const at = { x: 1, y: 0.5 };
    expect(
      paintDifference(
        canvas,
        { ...base, box, at },
        { ...compared, box, at },
        {
          size: { width: 40, height: 40 },
          factor: 10,
        },
      ),
    ).toBe(1);
  } finally {
    base.bitmap.close();
    compared.bitmap.close();
  }
});

test('draws the base capture at its fractional reticle offset', async () => {
  const base = await capture([100, 100, 100]);
  try {
    const canvas = document.createElement('canvas');
    const shot = { ...base, at: { x: 1.25, y: 1.25 } };
    paintDifference(canvas, shot, shot, { size: { width: 40, height: 40 }, factor: 8, density: 1 });
    const ctx = requireValue(canvas.getContext('2d'));
    expect(ctx.getImageData(9, 9, 1, 1).data[3]).toBe(0);
    expect(ctx.getImageData(10, 10, 1, 1).data[3]).toBe(64);
  } finally {
    base.bitmap.close();
  }
});

test.each([
  [true, false],
  [false, true],
  [true, true],
])('aligns the same patch with reflected=%s and rescaled=%s', async (reflected, rescaled) => {
  const color = [200, 100, 100] as const;
  const base = await capture(color);
  const compared = await capture(color, reflected ? 2 : 3);
  try {
    const canvas = document.createElement('canvas');
    expect(
      paintDifference(
        canvas,
        base,
        {
          ...compared,
          box: rescaled ? { width: 1, height: 2 } : compared.box,
          at: rescaled ? { x: 0.5, y: 1 } : compared.at,
          drawn: rescaled ? { x: 16, y: 8 } : 8,
          mirrored: { x: reflected, y: false },
        },
        { size: { width: 40, height: 40 }, factor: 8 },
      ),
    ).toBe(0);
  } finally {
    base.bitmap.close();
    compared.bitmap.close();
  }
});
