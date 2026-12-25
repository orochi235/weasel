import { describe, expect, it } from 'vitest';
import { glyphOf, tinySfnt } from './sfnt.fixture';
import { checkTrueType } from './subset';

const HEADER = [0, 0, 0, 0];
/** One contour of one point, its flag and both coordinates a byte each. */
const dot = glyphOf(1, ...HEADER, 0, 0, 0x0701, 0x0100);
/** A composite of glyph 1 with byte arguments and `flags`, then `tail`. */
const composite = (flags: number, ...tail: number[]) => glyphOf(0xffff, ...HEADER, flags, 1, 0, ...tail);
const WE_HAVE_INSTRUCTIONS = 0x0100;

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
    expect(() => checkTrueType(tinySfnt([new Uint8Array(0), composite(0)]))).not.toThrow();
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
});
