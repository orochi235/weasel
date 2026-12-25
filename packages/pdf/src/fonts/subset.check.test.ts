import { readGlyphs } from '@weasel-js/font/sfnt';
import { describe, expect, it } from 'vitest';
import { glyphOf, tinySfnt } from './sfnt.fixture';
import { checkTrueType } from './subset';

const HEADER = [0, 0, 0, 0];
/** One contour of one point, its flag and both coordinates a byte each. */
const dot = glyphOf(1, ...HEADER, 0, 0, 0x0701, 0x0100);
/** A composite of glyph 1 with byte arguments and `flags`, then `tail`. */
const composite = (flags: number, ...tail: number[]) => glyphOf(0xffff, ...HEADER, flags, 1, 0, ...tail);
const WE_HAVE_INSTRUCTIONS = 0x0100;
const MORE_COMPONENTS = 0x0020;
/** One contour ending at point 0, whose one flag repeats once more: a run past its last point. */
const overrun = glyphOf(1, ...HEADER, 0, 0, 0x0f01, 0x0101);
/** Three components of glyph 1, the first flagging instructions, with no instructions after the last. Its 28
 *  bytes need no padding, which would otherwise read as an instruction length. */
const untrailed = glyphOf(0xffff, ...HEADER, MORE_COMPONENTS | WE_HAVE_INSTRUCTIONS, 1, 0, MORE_COMPONENTS, 1, 0, 0, 1, 0);

describe('checkTrueType', () => {
  it('passes whole glyph records', () => {
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), dot, composite(WE_HAVE_INSTRUCTIONS, 0)]))).not.toThrow();
  });

  it('refuses a glyph shorter than its header', () => {
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), glyphOf(1, 0, 0, 0)]))).toThrow('pdf: a TrueType glyph runs past its end');
  });

  it('refuses a simple glyph whose coordinates run past its end', () => {
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), glyphOf(1, ...HEADER, 0, 0, 0)]))).toThrow(/runs past its end/);
  });

  it('refuses a composite whose instructions run past its end', () => {
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), dot, composite(WE_HAVE_INSTRUCTIONS)]))).toThrow(/runs past its end/);
  });

  it('refuses a composite naming a glyph the face lacks', () => {
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), dot, composite(0)]))).not.toThrow();
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), glyphOf(0xffff, ...HEADER, 0, 2, 0)]))).toThrow(
      'composite glyph names glyph 2, past its last glyph 1',
    );
  });

  it('refuses a maxp table that is not a whole version 1.0 profile', () => {
    const glyphs = [new Uint8Array(0), dot];
    const maxp = (version: number, length: number) => {
      const out = new Uint8Array(length);
      new DataView(out.buffer).setUint32(0, version);
      new DataView(out.buffer).setUint16(4, glyphs.length);
      return out;
    };
    expect(() => checkTrueType(tinySfnt(glyphs, glyphs.length, { maxp: maxp(0x00010000, 32) }))).not.toThrow();
    expect(() => checkTrueType(tinySfnt(glyphs, glyphs.length, { maxp: maxp(0x00010000, 6) }))).toThrow('pdf: a TrueType face\'s "maxp" table is too short');
    expect(() => checkTrueType(tinySfnt(glyphs, glyphs.length, { maxp: maxp(0x00005000, 6) }))).toThrow(/^pdf: /);
    expect(() => checkTrueType(tinySfnt(glyphs, glyphs.length, { maxp: maxp(0x00005000, 32) }))).toThrow('"maxp" table is version 0x00005000, not 1.0');
  });

  it('refuses, as the font package\'s reader does, a flag run past the last point', () => {
    const sfnt = tinySfnt([new Uint8Array(0), dot, overrun]);
    expect(readGlyphs(sfnt)!.read(1)).not.toBeNull();
    expect(readGlyphs(sfnt)!.read(2)).toBeNull();
    expect(() => checkTrueType(sfnt)).toThrow('pdf: a TrueType glyph runs past its end or is malformed (glyph 2)');
  });

  it('refuses, as the font package\'s reader does, a composite whose first component flags instructions it lacks', () => {
    const sfnt = tinySfnt([new Uint8Array(0), dot, untrailed]);
    expect(readGlyphs(sfnt)!.read(2)).toBeNull();
    expect(() => checkTrueType(sfnt)).toThrow('pdf: a TrueType glyph runs past its end or is malformed (glyph 2)');
    const trailed = tinySfnt([new Uint8Array(0), dot, glyphOf(0xffff, ...HEADER, MORE_COMPONENTS | WE_HAVE_INSTRUCTIONS, 1, 0, MORE_COMPONENTS, 1, 0, 0, 1, 0, 0)]);
    expect(readGlyphs(trailed)!.read(2)).toMatchObject({ kind: 'composite', components: [{ gid: 1 }, { gid: 1 }, { gid: 1 }] });
    expect(() => checkTrueType(trailed)).not.toThrow();
  });

  it('refuses a face that lists a table it keeps twice', () => {
    // tinySfnt writes a tag's first four characters, so this is a second "loca" record, after the first.
    const sfnt = tinySfnt([new Uint8Array(0), dot], 2, { 'loca\u0000': new Uint8Array(12) });
    expect(() => checkTrueType(sfnt)).toThrow('lists its "loca" table twice');
  });

  it('refuses composites built from themselves, directly or through each other', () => {
    /** A composite of glyph `gid` alone. */
    const of = (gid: number) => glyphOf(0xffff, ...HEADER, 0, gid, 0);
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), of(1)]))).toThrow('pdf: a TrueType face\'s composite glyph 1 is built from itself');
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), of(2), of(1)]))).toThrow(/composite glyph [12] is built from itself/);
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), of(2), of(3), of(1)]))).toThrow(/is built from itself/);
    // Two composites sharing a component, and one built from another, are no cycle.
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), dot, of(1), of(1), of(2)]))).not.toThrow();
  });
});
