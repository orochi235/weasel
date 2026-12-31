/**
 * A raster capture against real WebGL2 and the real Inter files, with the
 * default family registered lazily the way an app registers it: a text mark
 * captured before anything has drawn text still carries its glyphs.
 */

import { registerFont } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { createMarkStore } from '@weasel-js/labkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import metricsUrl from '../../../../../assets/fonts/inter/inter.json?url';
import atlasUrl from '../../../../../assets/fonts/inter/inter.png?url';
import type { CaptureSource } from '../types';

/** Where the mark's red ink landed on the transparent export: how many pixels, and the middle of them. */
async function ink(blob: Blob): Promise<{ n: number; x: number; y: number; width: number }> {
  const bitmap = await createImageBitmap(blob);
  const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
  if (!ctx) throw new Error('no 2d context on an OffscreenCanvas');
  ctx.drawImage(bitmap, 0, 0);
  const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  let n = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 128 && data[i] > 150 && data[i + 1] < 120) {
      n++;
      sx += (i / 4) % bitmap.width;
      sy += Math.floor(i / 4 / bitmap.width);
    }
  }
  return { n, x: n ? sx / n : Number.NaN, y: n ? sy / n : Number.NaN, width: bitmap.width };
}

const inkPixels = async (blob: Blob): Promise<number> => (await ink(blob)).n;

beforeEach(() => _resetFontRegistryForTests());
afterEach(() => _resetFontRegistryForTests());

describe('a raster capture of a text mark', () => {
  it('draws its glyphs when the font was registered lazily and never fetched', async () => {
    void registerFont('sans-serif', {}, metricsUrl, atlasUrl, { lazy: true });
    const store = createMarkStore({
      targets: () => [{ id: 'bare', content: { width: 120, height: 40 } }],
    });
    store.add({
      target: 'bare',
      kind: 'text',
      title: 'Hello',
      frac: { x: 0.1, y: 0.2, width: 0.5, height: 0.5 },
    });

    const result = await store.capture('bare', { format: 'png', scale: 2 });

    expect(await inkPixels(result.blob)).toBeGreaterThan(40);
  });
});

describe('a raster capture whose base is pending', () => {
  it('draws the marks there when it was asked for, each at its fraction of the box the base measured', async () => {
    let resolve: () => void = () => {};
    const base = () =>
      new Promise<CaptureSource>((r) => {
        resolve = () =>
          r({
            kind: 'canvas',
            canvas: document.createElement('canvas'),
            content: { width: 240, height: 160 },
          });
      });
    const store = createMarkStore({
      targets: () => [{ id: 'slow', content: { width: 120, height: 80 }, base }],
    });
    const box = { width: 0.2, height: 0.2 };
    store.add({ target: 'slow', kind: 'rect', frac: { x: 0.4, y: 0.4, ...box } });
    const exported = store.capture('slow', { format: 'png', scale: 1 });
    store.add({ target: 'slow', kind: 'rect', frac: { x: 0.75, y: 0.05, ...box } });
    resolve();
    const result = await exported;
    expect([result.width, result.height]).toEqual([240, 160]);
    const seen = await ink(result.blob);
    expect(seen.n).toBeGreaterThan(40);
    // One mark, ringing the middle of the 240×160 export: the late one would pull the middle up and right.
    expect(seen.x).toBeCloseTo(120, -1);
    expect(seen.y).toBeCloseTo(80, -1);
  });
});
