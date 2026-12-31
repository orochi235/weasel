import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeContours } from '../parsing/closeContours';
import { openTypeParser } from '../parsing/opentypeParser';
import type { Component, Glyph, GlyphReader } from './glyf';
import { readGlyphs } from './glyf';
import { glyphPathData, outlineOf } from './glyphOutline';

const file = readFileSync(resolve(import.meta.dirname, '../../../../../assets/fonts/inter/inter.ttf'));
const sfnt = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);

describe('glyphPathData', () => {
  it('draws every glyph as the outline tier draws its code point, composites included', async () => {
    const face = await openTypeParser(sfnt);
    const { glyphIndexOf, unitsPerEm } = face.embedding!();
    const glyphs = readGlyphs(sfnt)!;
    const kinds = new Set<string>();
    for (let cp = 0x20; cp < 0x250; cp++) {
      const gid = glyphIndexOf(cp);
      if (gid === null) continue;
      kinds.add(glyphs.read(gid)!.kind);
      const [ours, theirs] = [glyphPathData(glyphs, gid, unitsPerEm)!, closeContours(face.glyphD(cp) ?? '')];
      expect(ours.replace(/[^A-Z]/g, ''), `U+${cp.toString(16)}`).toBe(theirs.replace(/[^A-Z]/g, ''));
      const [a, b] = [numbers(ours), numbers(theirs)];
      expect(a).toHaveLength(b.length);
      // Both round to five places, and may round a tie apart.
      expect(Math.max(0, ...a.map((n, i) => Math.abs(n - b[i]!)))).toBeLessThan(1.5e-5);
    }
    expect(kinds).toEqual(new Set(['empty', 'simple', 'composite']));
  });

  it.each<{ matrix: Component['matrix']; x: number; y: number }>([
    { matrix: [0, 16384, -16384, 0], x: 100, y: 50 },
    { matrix: [-16384, 0, 0, 16384], x: 100, y: 50 },
    { matrix: [8192, 0, 0, 24576], x: 50, y: 75 },
    { matrix: [12288, 0, -16384, 16384], x: 125, y: 50 },
  ])('scales the offset by the axis magnitudes of $matrix', ({ matrix, x, y }) => {
    const instructions = new Uint8Array();
    const part: Glyph = {
      kind: 'simple', instructions,
      points: { xs: Float64Array.of(0), ys: Float64Array.of(0), on: Uint8Array.of(1), ends: [0] },
    };
    const composite: Glyph = {
      kind: 'composite', instructions, components: [{ flags: 0x0802, gid: 0, args: [100, 50], matrix }],
    };
    const outline = outlineOf({ glyph: (gid) => gid === 0 ? part : composite }, 1);
    expect([outline?.xs[0], outline?.ys[0]]).toEqual([x, y]);
  });

  it('answers null for a glyph whose record is damaged, or that is a part of itself', () => {
    const self: Glyph = {
      kind: 'composite', instructions: new Uint8Array(), components: [{ flags: 2, gid: 1, args: [0, 0], matrix: [16384, 0, 0, 16384] }],
    };
    const reader = (glyph: Glyph | null): GlyphReader => ({
      count: 2, read: () => glyph, boundsOf: () => ({ xMin: 0, yMin: 0, xMax: 0, yMax: 0 }),
    });
    expect(glyphPathData(reader(null), 1, 1000)).toBeNull();
    expect(glyphPathData(reader(self), 1, 1000)).toBeNull();
    expect(glyphPathData(reader({ kind: 'empty' }), 1, 1000)).toBe('');
  });
});
