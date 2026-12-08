/**
 * `dilate` against real WebGL2: how far a drawn pixel grows, and the ring a
 * dilated drawing leaves once the drawing itself is cut back out of it.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { WeaselRenderer, dilate } from '@weasel-js/renderer';
import type { DrawCommand } from '../DrawCommand';

const SIZE = 16;

let renderer: WeaselRenderer | undefined;

afterEach(() => {
  renderer?.dispose();
  renderer = undefined;
});

/** Render `commands` and return a reader for one pixel's alpha, top-left origin. */
function paint(commands: DrawCommand[]): (x: number, y: number) => number {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const gl = canvas.getContext('webgl2', { stencil: true })!;
  renderer = new WeaselRenderer({ gl, width: SIZE, height: SIZE, dpr: 1 });
  renderer.render(commands);
  const px = new Uint8Array(SIZE * SIZE * 4);
  gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return (x, y) => px[((SIZE - 1 - y) * SIZE + x) * 4 + 3]!;
}

const square = (x: number, y: number, size: number): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y, width: size, height: size },
  fill: { paint: { color: '#ff0000' } },
});

describe('dilate', () => {
  it('grows a pixel into a disk of the radius, its rim antialiased', () => {
    const at = paint([{ kind: 'group', effects: dilate({ radius: 3 }), children: [square(8, 8, 1)] }]);
    expect(at(8, 8)).toBe(255);
    expect(at(11, 8)).toBe(255);
    expect(at(10, 10)).toBe(255);
    expect(at(12, 8)).toBe(0);
    // √(3² + 2²) ≈ 3.6, so its rim covers four tenths of the pixel.
    expect(at(11, 10)).toBeGreaterThan(80);
    expect(at(11, 10)).toBeLessThan(125);
    // √(3² + 3²) ≈ 4.24 lies past the rim, so the disk is round, not a square.
    expect(at(11, 11)).toBe(0);
  });

  it('leaves a ring the width of the radius when the drawing is cut back out', () => {
    const at = paint([{
      kind: 'group',
      isolate: true,
      children: [
        { kind: 'group', effects: dilate({ radius: 2 }), children: [square(6, 6, 4)] },
        { kind: 'group', composite: 'destination-out', children: [square(6, 6, 4)] },
      ],
    }]);
    expect(at(7, 7)).toBe(0);
    expect(at(5, 7)).toBe(255);
    expect(at(4, 7)).toBe(255);
    expect(at(3, 7)).toBe(0);
  });

  it('draws a radius that is not finite as a copy', () => {
    const at = paint([{ kind: 'group', effects: dilate({ radius: Number.NaN }), children: [square(8, 8, 1)] }]);
    expect(at(8, 8)).toBe(255);
    expect(at(9, 8)).toBe(0);
  });
});
