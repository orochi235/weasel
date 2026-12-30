import { mat3 } from '@weasel-js/geom';
import { rendererParts } from '../rendererParts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DrawCommand } from '../DrawCommand';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';
import {
  __setImageLoaderForTests, _resetImageCacheForTests, getImageBitmap, imageStatus, setImageCacheBudget,
} from './imageCache';

const SVG = 'data:image/svg+xml,%3Csvg%3E';
const square = (side: number): ImageBitmap => ({ width: side, height: side, close() {} }) as unknown as ImageBitmap;
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

const open: WeaselRenderer[] = [];
function renderer(): WeaselRenderer {
  const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 800, height: 600, dpr: 1 });
  open.push(r);
  return r;
}

/** Read the SVG at `side` device pixels and draw it there, as an image node under a zoomed view does. */
function draw(on: WeaselRenderer, side: number): void {
  const image = getImageBitmap(SVG, { width: side, height: side })!;
  const drawn: DrawCommand = { kind: 'image', image, x: 0, y: 0, width: 1024, height: 1024 };
  const scale = side / 1024;
  on.render([{ kind: 'group', transform: [scale, 0, 0, 0, scale, 0, 0, 0, 1] as never, children: [drawn] }]);
}

describe('the raster behind a picture on screen', () => {
  beforeEach(() => _resetImageCacheForTests());
  afterEach(() => { for (const r of open.splice(0)) r.dispose(); });

  it('shrinks beside a still thumbnail, which needs no more than the view that animates', async () => {
    const asked: (number | undefined)[] = [];
    __setImageLoaderForTests(async (_src, size) => { asked.push(size?.width); return square(size?.width ?? 512); });
    const read = async (side: number) => { getImageBitmap(SVG, { width: side, height: side }); await flush(); };
    for (const side of [512, 64, 512]) await read(side);
    const still = renderer(), moving = renderer();
    draw(still, 64);
    for (let frame = 0; frame < 200; frame++) draw(moving, 64);
    await flush();
    expect(asked).toEqual([undefined, 64, 512, 64]);
  });

  it.each([[[64], 64], [[512], undefined], [[64, 512], undefined]] as const)(
    'answers to a retained surface showing it at %j as a direct draw there does', async (sides, last) => {
      const asked: (number | undefined)[] = [];
      __setImageLoaderForTests(async (_src, size) => { asked.push(size?.width); return square(size?.width ?? 512); });
      const read = async (side: number) => { getImageBitmap(SVG, { width: side, height: side }); await flush(); };
      for (const side of [512, 64, 512]) await read(side);
      const still = renderer(), moving = renderer();
      const image = getImageBitmap(SVG, { width: 512, height: 512 })!;
      const kept: DrawCommand = {
        kind: 'group', retain: 'g', children: sides.map((side) => ({ kind: 'image', image, x: 0, y: 0, width: side, height: side })),
      };
      still.render([kept]);
      still.render([kept]);
      expect(still.lastFrameStats().retained).toMatchObject({ composited: 1, redrawn: 0 });
      for (let frame = 0; frame < 200; frame++) draw(moving, 64);
      await flush();
      expect(asked[3]).toBe(last);
    });

  it('does not count an entirely offscreen retained pan as drawing the bitmap', () => {
    const view = renderer();
    const image = square(64);
    const children: DrawCommand[] = [{ kind: 'image', image, x: 0, y: 0, width: 64, height: 64 }];
    view.render([{ kind: 'group', retain: 'g', children }]);
    const cache = rendererParts(view).imageCache;
    expect(cache.latestDraw(image)).toBeDefined();
    view.render([{ kind: 'group', retain: 'g', transform: mat3.translated(mat3.identity(), 900, 0), children }]);
    expect(view.lastFrameStats().retained.composited).toBe(1);
    expect(cache.latestDraw(image)).toBeUndefined();
  });

  it('is kept past the budget from when its sharper raster lands until a frame leaves it out', async () => {
    setImageCacheBudget(1);
    __setImageLoaderForTests(async (_src, size) => square(size?.width ?? 512));
    getImageBitmap(SVG);
    await flush();
    const view = renderer();
    draw(view, 1024);
    await flush();
    getImageBitmap('one.png');
    await flush();
    expect(imageStatus(SVG)).toBe('ready');
    view.render([]);
    getImageBitmap('two.png');
    await flush();
    expect(imageStatus(SVG)).toBe('idle');
  });
});
