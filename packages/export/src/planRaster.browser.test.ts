/**
 * A plan drawn in tiles, through a context whose buffer is far smaller than the plan, against the same plan drawn
 * whole: text, a gradient, a dashed stroke and a blurred, faded group all cross the seams, and must land as the
 * whole frame has them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { blur, type DrawCommand } from '@weasel-js/renderer';
import { CANVAS_CONTEXT_ATTRIBUTES, createRasterSession, rasterToPng, type PixelRenderPlan, type RasterSession } from '@weasel-js/core';
import { rasterOfPlan } from './planRaster';

const W = 120, H = 90;
const opened: RasterSession[] = [];

afterEach(() => {
  for (const s of opened.splice(0)) s.dispose();
});

/** A session drawing into a caller-owned `width × height` buffer: the most it can draw at once. */
function sessionOfSize(width: number, height: number): RasterSession {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext('webgl2', CANVAS_CONTEXT_ATTRIBUTES)!;
  const session = createRasterSession({ gl });
  opened.push(session);
  return session;
}

const solid = (color: string) => ({ paint: { kind: 'solid' as const, color } });

// Tiles of 50 × 40 put seams at x = 50 and 100, and at y = 40 and 80.
const COMMANDS: DrawCommand[] = [
  {
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: W, height: H },
    fill: { paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: W, y: H }, stops: [{ offset: 0, color: '#203080' }, { offset: 1, color: '#f0c040' }] } },
  },
  {
    kind: 'path', path: { kind: 'rect', x: 8, y: 22, width: 104, height: 36 },
    stroke: { paint: { kind: 'solid', color: '#ffffff' }, width: 3, dash: [7, 5] },
  },
  {
    kind: 'text', x: 30, y: 26,
    runs: [{
      text: 'Seam Hg', fontFamily: 'sans-serif', fontSize: 24, fontWeight: 400, fontStyle: 'normal',
      fill: solid('#101010'), letterSpacing: 0,
      underline: false, strikethrough: false, overline: false, baselineShift: 0,
    }],
    style: {},
  },
  {
    kind: 'group', alpha: 0.6, effects: blur({ radius: 4 }),
    children: [
      { kind: 'path', path: { kind: 'rect', x: 84, y: 64, width: 30, height: 20 }, fill: solid('#e02020') },
      { kind: 'path', path: { kind: 'rect', x: 96, y: 72, width: 20, height: 14 }, fill: solid('#20c040') },
    ],
  },
];

const PLAN: PixelRenderPlan = { width: W, height: H, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, commands: COMMANDS };

describe('rasterOfPlan in tiles', () => {
  it('reads the limit from the context it draws with', () => {
    expect(sessionOfSize(50, 40).bufferSize(W, H)).toEqual({ width: 50, height: 40 });
  });

  it('draws a plan larger than the buffer as the whole frame draws it, seams and all', () => {
    const whole = sessionOfSize(W, H).renderPlan(PLAN);
    const tiled = rasterOfPlan(sessionOfSize(50, 40), PLAN);
    expect([tiled.width, tiled.height]).toEqual([W, H]);
    let worst = 0, at = 0;
    for (let i = 0; i < whole.data.length; i++) {
      const d = Math.abs(whole.data[i]! - tiled.data[i]!);
      if (d > worst) { worst = d; at = i >> 2; }
    }
    expect(worst, `largest difference at (${at % W}, ${Math.floor(at / W)})`).toBeLessThanOrEqual(2);
    const px = (x: number, y: number) => Array.from(tiled.data.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
    // The faded, blurred red reaches across the seam at x = 100, over the gradient.
    expect(px(101, 66)[0]).toBeGreaterThan(px(101, 66)[2]!);
    expect(px(2, 2)[3]).toBe(255);
  });

  it('rejects a raster past the 2D canvas, naming its size', async () => {
    const width = 40_000;
    await expect(rasterToPng({ width, height: 1, data: new Uint8ClampedArray(width * 4) })).rejects.toThrow(/40000 × 1 image/);
  });
});
