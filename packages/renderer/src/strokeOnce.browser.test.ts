/** A stroke that runs over itself blends once there, and alike whatever was drawn before it, read off the framebuffer. */
import { describe, expect, it } from 'vitest';
import { countPathAnchors, polylineFromPoints, pathFromD, type Path } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import { WeaselRenderer } from '@weasel-js/renderer';
import type { DrawCommand } from './DrawCommand';

const SIDE = 128;

/** The pixels of `commands`, top row first. */
function paint(commands: DrawCommand[]): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const gl = canvas.getContext('webgl2', { stencil: true, preserveDrawingBuffer: true, antialias: false })!;
  const r = new WeaselRenderer({ gl, width: SIDE, height: SIDE, dpr: 1 });
  try {
    r.render(commands);
    const px = new Uint8Array(SIDE * SIDE * 4);
    gl.readPixels(0, 0, SIDE, SIDE, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const rows = Array.from({ length: SIDE }, (_, y) => px.subarray((SIDE - 1 - y) * SIDE * 4, (SIDE - y) * SIDE * 4));
    return Uint8Array.from(rows.flatMap((row) => [...row]));
  } finally {
    r.dispose();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const alphaAt = (px: Uint8Array, x: number, y: number) => px[(y * SIDE + x) * 4 + 3];

/** A bar along the bottom, clear of every stroke here. */
const bar: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 120, width: SIDE, height: 8 }, fill: { paint: { color: '#0000ff' } } };

/** A figure eight crossing at (64, 56), each of its sides in `steps` pieces. */
const eight = (steps: number): Path => {
  const corners = [[14, 6], [114, 106], [114, 6], [14, 106]];
  return polylineFromPoints(corners.flatMap(([x, y], k) => {
    const [nx, ny] = corners[k + 1] ?? [x, y];
    return Array.from({ length: k < 3 ? steps : 1 }, (_, i) => ({ x: x + ((nx - x) * i) / steps, y: y + ((ny - y) * i) / steps }));
  }));
};

const ramp = (path: Path): number[] => {
  const n = countPathAnchors(path);
  return Array.from({ length: n }, (_, k) => [k / (n - 1), 0.5, 1 - k / (n - 1), 1]).flat();
};

describe('a stroke that crosses itself, in a real context', () => {
  // Few vertices batch from an empty run, some only into an open one, and many never.
  for (const steps of [1, 20, 200]) {
    const path = eight(steps);
    it.each<[string, Partial<CommandStroke>, number]>([
      ['translucent', { paint: { color: '#ff0000', opacity: 0.5 } }, 128],
      ['with vertex colors', { paint: { color: '#ffffff', opacity: 0.5 }, vertexColors: ramp(path) }, 128],
      ['with opaque vertex colors', { paint: { color: '#ffffff' }, vertexColors: ramp(path) }, 255],
    ])(`paints alike alone and after another draw, its sides in ${steps}: %s`, (_name, fields, alpha) => {
      const cmd = { kind: 'path', path, stroke: { width: 8, ...fields } } as DrawCommand;
      const alone = paint([cmd]);
      const after = paint([bar, cmd]);
      const stroke = SIDE * 120 * 4;
      expect(after.subarray(0, stroke)).toEqual(alone.subarray(0, stroke));
      expect(Math.abs(alphaAt(alone, 64, 56) - alpha)).toBeLessThanOrEqual(1);
      expect(Math.abs(alphaAt(alone, 34, 26) - alpha)).toBeLessThanOrEqual(1);
    });
  }

  it.each(['inner', 'outer'] as const)('blends once where an %s stroke crosses itself', (align) => {
    // A bow tie, whose sides cross at (64, 56).
    const path = pathFromD('M 14 6 L 114 106 L 114 6 L 14 106 Z');
    const px = paint([{ kind: 'path', path, stroke: { width: 8, align, paint: { color: '#ff0000', opacity: 0.5 } } }]);
    const alphas = new Set(Array.from({ length: SIDE * SIDE }, (_, i) => px[i * 4 + 3]));
    expect([...alphas].filter((a) => a > 129)).toEqual([]);
    expect(alphas.has(127) || alphas.has(128)).toBe(true);
  });
});
