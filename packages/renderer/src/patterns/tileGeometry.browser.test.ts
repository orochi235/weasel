/** `drawTileShapes` on a caller's own canvas, where the current path and the pixels around the tile are the caller's. */
import { describe, expect, it } from 'vitest';
import { drawTileShapes, tileGeometry } from './tileGeometry';

function canvas(side: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = c.height = side;
  return c.getContext('2d', { willReadFrequently: true })!;
}
const alphaAt = (ctx: CanvasRenderingContext2D, x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3];

describe('drawTileShapes on a shared canvas', () => {
  const DOTS = tileGeometry({ kind: 'dots', color: 'red', size: 6, radius: 4 });

  it('paints nothing outside the tile', () => {
    const ctx = canvas(18);
    ctx.translate(6, 6);
    drawTileShapes(ctx, DOTS);
    const { data } = ctx.getImageData(0, 0, 18, 18);
    const outside: number[] = [];
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < 18; x++) {
        const inside = x >= 6 && x < 12 && y >= 6 && y < 12;
        if (!inside && data[(y * 18 + x) * 4 + 3] !== 0) outside.push(x, y);
      }
    }
    expect(outside).toEqual([]);
    expect(alphaAt(ctx, 9, 9)).toBe(255);
  });

  it('leaves the path the caller had begun as the current one', () => {
    const ctx = canvas(30);
    ctx.beginPath();
    ctx.rect(20, 20, 8, 8);
    drawTileShapes(ctx, DOTS);
    ctx.fill();
    expect(alphaAt(ctx, 24, 24)).toBe(255);
  });
});
