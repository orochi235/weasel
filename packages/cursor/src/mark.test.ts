import { describe, expect, it } from 'vitest';
import { bakeCursor } from './bake';
import { markedGlyph, placeCursorPath } from './mark';
import { cursorPaintOps } from './paint';
import { readCursorPath } from './path';
import { GLYPHS } from './glyphs';
import { haloFitsInBox } from './fit';
import { CURSOR_HALO, CURSOR_INK } from './types';
import type { CursorGlyph, CursorMark } from './types';

const BASE: CursorGlyph = {
  box: 24,
  hotspot: [12, 12],
  mark: { x: 18, y: 18, size: 6, shift: [-2, -1] },
  paths: [{ role: 'ink', d: 'M 4 4 L 12 4 L 12 12 Z' }],
};
const DOT: CursorMark = { box: 10, paths: [{ role: 'stroke', d: 'M 5 2 L 5 8', width: 2 }] };

describe('placeCursorPath', () => {
  it('scales and moves lines and arcs, radii by the scale alone', () => {
    expect(placeCursorPath('M 1 2 L 3 4 Z', 2, 10, 20)).toBe('M 12 24 L 16 28 Z');
    expect(placeCursorPath('M 0 0 A 3 3 0 1 0 6 0', 2, 1, 1)).toBe('M 1 1 A 6 6 0 1 0 13 1');
  });

  it('turns an arc half way round for a negative scale, its radii still positive', () => {
    expect(placeCursorPath('M 6 12 A 6 6 0 0 1 18 12', -1, 24, 24)).toBe('M 18 12 A 6 6 0 0 1 6 12');
  });

  it('refuses a command it would misplace', () => {
    expect(() => placeCursorPath('M 0 0 l 1 1', 1, 0, 0)).toThrow(/'l'/);
  });

  it('reads numbers written without a leading digit or with an exponent', () => {
    expect(placeCursorPath('M.5 1.5.5 2L1e1 -2', 2, 0, 0)).toBe('M 1 3 1 4 L 20 -4');
  });

  it('refuses numbers it cannot read as whole points, rather than drop or merge one', () => {
    expect(() => placeCursorPath('M 1 2 3', 1, 0, 0)).toThrow(/3 numbers/);
    expect(() => placeCursorPath('M 0 0 A 5 5 0 0 1 5', 1, 0, 0)).toThrow(/'A'/);
  });

  it.each(['M 2 2 L 4 4 ! L 8 8', '! M 2 2 L 4 4', '5 M 2 2 L 4 4', 'L 2 2 L 4 4', 'M 2 2 L 4 4 Z 5', 'M 2 2 L 4 4,'])(
    'refuses %s, which SVG draws only in part or not at all, in every reader', (d) => {
      const glyph: CursorGlyph = { box: 24, hotspot: [0, 0], paths: [{ role: 'ink', d }] };
      expect(() => placeCursorPath(d, 1, 0, 0)).toThrow(/cursor path/);
      expect(() => haloFitsInBox(glyph)).toThrow(/cursor path/);
      expect(() => bakeCursor(glyph)).toThrow(/cursor path/);
    },
  );

  it("reads an arc's flags as SVG does, each one digit needing no separator", () => {
    expect(placeCursorPath('M 0 0 A 5 5 0 015 5', 1, 0, 0)).toBe('M 0 0 A 5 5 0 0 1 5 5');
  });
});

describe('markedGlyph', () => {
  it('moves the glyph and its hotspot by the shift, and scales the mark into the slot', () => {
    const g = markedGlyph(BASE, DOT);
    expect(g.hotspot).toEqual([10, 11]);
    expect(g.paths[0]!.d).toBe('M 2 3 L 10 3 L 10 11 Z');
    // A 10 box into a slot of 6 centered at (18, 18): (5, 2)..(5, 8) lands at (18, 16.2)..(18, 19.8).
    const mark = g.over![0]![0]!;
    expect(mark).toMatchObject({ role: 'stroke', width: 1.2 });
    const [start, end] = readCursorPath(mark.d).map(({ args }) => args);
    expect([start![0], start![1], end![0], end![1]].map((v) => Number(v!.toFixed(9)))).toEqual([18, 16.2, 18, 19.8]);
    expect(g.mark).toBeUndefined();
  });

  it('keeps an arc that is almost a full circle, whose ends are a hair apart', () => {
    const ring: CursorMark = { box: 10, paths: [{ role: 'stroke', d: 'M 5 1 A 4 4 0 1 1 4.998 1', width: 1 }] };
    const drawn = cursorPaintOps(markedGlyph(GLYPHS.crosshair, ring)).at(-1)!;
    const [move, arc] = readCursorPath(drawn.d);
    expect(arc!.cmd).toBe('A');
    const k = GLYPHS.crosshair.mark.size / ring.box;
    expect(move!.args[0]! - arc!.args[5]!).toBeCloseTo(0.002 * k, 9);
    expect(arc!.args[6]).toBe(move!.args[1]);
  });

  it('draws the mark after the glyph, its halo over the glyph\'s ink', () => {
    const ops = cursorPaintOps(markedGlyph(BASE, DOT));
    expect(ops.map((o) => o.fill ?? o.stroke?.color)).toEqual([CURSOR_HALO, CURSOR_INK, CURSOR_HALO, CURSOR_INK]);
  });

  it("keeps the glyph's own over layer, moved by the slot's shift, under the mark", () => {
    const own = { role: 'ink', d: 'M 18 17 L 21 17 L 21 20 Z' } as const;
    const out = markedGlyph({ ...BASE, over: [[own]] }, DOT);
    expect(out.over).toHaveLength(2);
    expect(out.over![0]).toEqual([{ ...own, d: 'M 16 16 L 19 16 L 19 19 Z' }]);
    expect(cursorPaintOps(out).map((o) => o.fill ?? o.stroke?.color)).toEqual([
      CURSOR_HALO, CURSOR_INK, CURSOR_HALO, CURSOR_INK, CURSOR_HALO, CURSOR_INK,
    ]);
  });
});
