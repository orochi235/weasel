import { describe, expect, it } from 'vitest';
import { boundsOfPath, mat3, pathContainsPoint, type Path, type Rect } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { overPaintMeets, overPaintOf } from './overPaint';

const INK = { paint: { kind: 'solid', color: '#000' } } as const;
const rect = (x: number, y: number, width: number, height = width): Path & Rect => ({ kind: 'rect', x, y, width, height });
const filled = (path: Path): DrawCommand => ({ kind: 'path', path, fill: INK });
const covers = (commands: DrawCommand[], x: number, y: number) => overPaintOf(commands).regions.some((r) => pathContainsPoint(r, x, y));

describe('the regions painted over a container’s children', () => {
  it('are one for each command, not one box round them all', () => {
    expect(overPaintOf([filled(rect(0, 0, 10)), filled(rect(50, 0, 10))]).regions).toHaveLength(2);
  });

  it('hold each sprite that shows and nothing between them', () => {
    const sprites = Float32Array.of(0, 0, 10, 10, 0, 0, 1, 1, 1, /* mirrored */ 40, 0, -10, 10, 0, 0, 1, 1, 1, /* clear */ 80, 0, 10, 10, 0, 0, 1, 1, 0);
    const cmd = [{ kind: 'sprites', image: {} as ImageBitmap, sprites }] as DrawCommand[];
    expect([5, 20, 35, 85].map((x) => covers(cmd, x, 5))).toEqual([true, false, true, false]);
  });

  it('are cut by nested clips', () => {
    const cmd: DrawCommand[] = [{ kind: 'group', clip: rect(0, 0, 20), children: [{ kind: 'group', clip: rect(10, 0, 20), children: [filled(rect(0, 0, 100))] }] }];
    expect([5, 15, 25].map((x) => covers(cmd, x, 5))).toEqual([false, true, false]);
  });

  it('are none for a path with neither fill nor stroke, and for a group squashed flat', () => {
    expect(overPaintOf([{ kind: 'path', path: rect(0, 0, 10) }]).regions).toEqual([]);
    expect(overPaintOf([{ kind: 'group', transform: mat3.fromAffine([0, 0, 0, 1, 0, 0]), children: [filled(rect(0, 0, 10))] }]).regions).toEqual([]);
  });

  it('are sized again when the view changes, for a stroke set in screen pixels', () => {
    const cmd: DrawCommand[] = [{ kind: 'path', path: rect(0, 0, 100), stroke: { width: { px: 4 }, paint: INK.paint } }];
    const at = (k: number) => boundsOfPath(overPaintOf(cmd, { x: 0, y: 0, scale: { x: k, y: k } }).regions[0]!).x;
    expect(at(1)).toBeCloseTo(-2, 1);
    expect(at(0.1)).toBeCloseTo(-20, 0);
  });

  it('lie in a box that says what can reach them', () => {
    const paint = overPaintOf([filled(rect(0, 0, 10))], { x: 30, y: 40, scale: { x: 2, y: 2 } });
    expect(overPaintMeets(paint, { x: 9, y: 9, width: 5, height: 5 })).toBe(true);
    expect(overPaintMeets(paint, { x: 12, y: 0, width: 5, height: 5 })).toBe(false);
  });
});
