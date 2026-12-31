import { describe, expect, it } from 'vitest';
import { writeSfnt } from '../container/writeSfnt';
import { readGlyphs } from './glyf';

const words = (...ws: number[]): Uint8Array => {
  const out = new Uint8Array(ws.length * 2);
  ws.forEach((w, i) => new DataView(out.buffer).setUint16(i * 2, w & 0xffff));
  return out;
};

/** A face whose glyph 1 is `record`, glyph 0 empty, with long `loca` offsets. */
function faceOf(record: Uint8Array, end = record.byteLength, glyphCount = 2): ArrayBuffer {
  const head = new Uint8Array(54);
  new DataView(head.buffer).setInt16(50, 1);
  const maxp = words(1, 0, glyphCount);
  const glyf = new Uint8Array((record.byteLength + 3) & ~3);
  glyf.set(record);
  const loca = new Uint8Array((glyphCount + 1) * 4);
  new DataView(loca.buffer).setUint32(8, end);
  return writeSfnt(new Map([['glyf', glyf], ['head', head], ['loca', loca], ['maxp', maxp]]));
}

const HEADER = [0, 0, 0, 0];

describe('readGlyphs', () => {
  it('reads one point whose flag stands alone', () => {
    const glyph = readGlyphs(faceOf(words(1, ...HEADER, 0, 0, 0x0701, 0x0100)))!.read(1);
    expect(glyph).toMatchObject({ kind: 'simple', points: { ends: [0] } });
  });

  it('answers null for a flag that repeats past the last point', () => {
    expect(readGlyphs(faceOf(words(1, ...HEADER, 0, 0, 0x0f01, 0x0101)))!.read(1)).toBeNull();
  });

  it('answers null for a composite whose first component flags instructions the record lacks', () => {
    // Components of glyph 0: the first flags MORE_COMPONENTS and WE_HAVE_INSTRUCTIONS, the second neither.
    expect(readGlyphs(faceOf(words(0xffff, ...HEADER, 0x0120, 0, 0, 0, 0, 0)))!.read(1)).toBeNull();
    expect(readGlyphs(faceOf(words(0xffff, ...HEADER, 0x0120, 0, 0, 0, 0, 0, 0)))!.read(1)).toMatchObject({ kind: 'composite' });
  });
});

it('clips only the final loca end offset to glyf', () => {
  const glyph = words(1, 2, 0, 2, 0, 0, 0, 0x0701, 0x0100);
  const interior = readGlyphs(faceOf(glyph, 100, 3))!;
  expect(interior.read(1)).toBeNull();
  expect(interior.boundsOf(1).xMin).toBe(0);
  expect(readGlyphs(faceOf(glyph, 100))!.read(1)).toMatchObject({ kind: 'simple' });
});
