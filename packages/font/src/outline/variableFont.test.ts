import * as opentype from 'opentype.js';
import { describe, expect, it, vi } from 'vitest';
import { interBytes, tablesOf, withTable } from '../pbt.fixture';
import { createOpenTypeParser, openTypeModuleOf } from './opentypeParser';
import { postScriptNameOf } from './sfnt';

/** A `fvar` table naming no axes and no instances: enough to make the font variable. */
const FVAR = new Uint8Array([0, 1, 0, 0, 0, 16, 0, 2, 0, 0, 0, 20, 0, 0, 0, 4]);

const fixed = (n: number): number[] => { const v = Math.round(n * 65536); return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; };
const u16 = (n: number): number[] => [(n >>> 8) & 255, n & 255];

/** A `wght` axis from 100 to 900, default 400, and an instance per `[subfamilyNameID, weight, postScriptNameID]`. */
function fvar(instances: readonly (readonly [number, number, number])[]): Uint8Array {
  const axis = [...'wght'].map((c) => c.charCodeAt(0)).concat(fixed(100), fixed(400), fixed(900), u16(0), u16(256));
  const records = instances.flatMap(([sub, weight, ps]) => [...u16(sub), ...u16(0), ...fixed(weight), ...u16(ps)]);
  return new Uint8Array([...u16(1), ...u16(0), ...u16(16), ...u16(2), ...u16(1), ...u16(20), ...u16(instances.length), ...u16(10), ...axis, ...records]);
}

/** A `gvar` over one axis that varies no glyph, so opentype.js treats the font as one it can draw at any coordinates. */
function gvar(glyphs: number): Uint8Array {
  const data = 20 + 2 * (glyphs + 1);
  return new Uint8Array([...u16(1), ...u16(0), ...u16(1), ...u16(0), 0, 0, ...u16(data), ...u16(glyphs), ...u16(0), 0, 0, ...u16(data), ...new Array(2 * (glyphs + 1)).fill(0)]);
}

/** A Windows-platform `name` table holding `names`, by name ID. */
function nameTable(names: Record<number, string>): Uint8Array {
  const entries = Object.entries(names).map(([id, s]) => ({ id: Number(id), bytes: [...s].flatMap((c) => u16(c.charCodeAt(0))) }));
  const header = 6 + entries.length * 12;
  let at = 0;
  const records = entries.flatMap((e) => { const r = [...u16(3), ...u16(1), ...u16(0x409), ...u16(e.id), ...u16(e.bytes.length), ...u16(at)]; at += e.bytes.length; return r; });
  return new Uint8Array([...u16(0), ...u16(entries.length), ...u16(header), ...records, ...entries.flatMap((e) => e.bytes)]);
}

/** `bytes` with each of `tables` in place of the table of its tag, or added. */
function withTables(bytes: ArrayBuffer, tables: Record<string, Uint8Array>): ArrayBuffer {
  const kept = rebuilt(bytes, tablesOf(bytes).filter((t) => !(t.tag in tables)));
  return Object.entries(tables).reduce((out, [tag, data]) => withTable(out, tag, data), kept);
}

/** A font holding only `tables` of `bytes`, in their order. */
function rebuilt(bytes: ArrayBuffer, tables: readonly { tag: string; offset: number; length: number }[]): ArrayBuffer {
  const pad = (n: number) => (n + 3) & ~3;
  const dir = 12 + tables.length * 16;
  const out = new Uint8Array(dir + tables.reduce((n, t) => n + pad(t.length), 0));
  const v = new DataView(out.buffer);
  out.set(new Uint8Array(bytes, 0, 12));
  v.setUint16(4, tables.length);
  let cursor = dir;
  tables.forEach((t, i) => {
    for (let c = 0; c < 4; c++) out[12 + i * 16 + c] = t.tag.charCodeAt(c);
    v.setUint32(12 + i * 16 + 8, cursor);
    v.setUint32(12 + i * 16 + 12, t.length);
    out.set(new Uint8Array(bytes, t.offset, t.length), cursor);
    cursor += pad(t.length);
  });
  return out.buffer;
}

describe('a variable font', () => {
  const variable = () => withTable(interBytes(), 'fvar', FVAR);

  it('loads as its default instance, named by its nameID 6', async () => {
    const name = postScriptNameOf(variable())!;
    expect(name).toBeTruthy();
    await expect(createOpenTypeParser(name)(variable())).resolves.toHaveProperty('unitsPerEm');
  });

  it('refuses a name that is no instance of it, whose outlines it would draw in the default\'s place', async () => {
    await expect(createOpenTypeParser('Inter-Bold')(variable())).rejects.toThrow(/names no instance of its variable font/);
  });

  it('loads under no PostScript name at all', async () => {
    await expect(createOpenTypeParser()(variable())).resolves.toHaveProperty('unitsPerEm');
  });
});

describe('a named instance of a variable font', () => {
  const glyphs = new DataView(interBytes(), tablesOf(interBytes()).find((t) => t.tag === 'maxp')!.offset).getUint16(4);
  const font = (): ArrayBuffer => withTables(interBytes(), {
    name: nameTable({ 1: 'Inter', 2: 'Regular', 6: 'Inter-Regular', 256: 'Bold', 257: 'Black', 258: 'Inter-Heaviest' }),
    fvar: fvar([[2, 400, 0xffff], [256, 700, 0xffff], [257, 900, 258]]),
    gvar: gvar(glyphs),
  });

  /** The coordinates the face hands opentype.js for each glyph it draws, under `postScriptName`. */
  async function drawnAt(postScriptName: string): Promise<{ coords: unknown[]; embeds: boolean }> {
    const bytes = font();
    const parsed = openTypeModuleOf(opentype).parse(bytes.slice(0));
    const variation = (parsed as unknown as { variation: { getTransform: (...a: unknown[]) => unknown } }).variation;
    const spy = vi.spyOn(variation, 'getTransform');
    const face = await createOpenTypeParser(postScriptName, parsed)(bytes);
    expect(face.glyphD(0x48)).toBeTruthy();
    expect(face.advanceOf(0x48)).toBeGreaterThan(0);
    return { coords: spy.mock.calls.map((c) => c[1]), embeds: face.embedding !== undefined };
  }

  it('is drawn at its own coordinates, by the name Adobe derives from the family and its subfamily', async () => {
    const { coords, embeds } = await drawnAt('Inter-Bold');
    expect(coords.length).toBeGreaterThan(0);
    for (const c of coords) expect(c).toEqual({ wght: 700 });
    expect(embeds).toBe(false);
  });

  it('is found by the name macOS gives it, the default\'s name and its subfamily', async () => {
    expect((await drawnAt('Inter-Regular_Bold')).coords[0]).toEqual({ wght: 700 });
  });

  it('is found by its own postScriptNameID', async () => {
    expect((await drawnAt('Inter-Heaviest')).coords[0]).toEqual({ wght: 900 });
  });

  it('leaves the default instance drawn as it is stored, and embeddable', async () => {
    expect(await drawnAt('Inter-Regular')).toEqual({ coords: [], embeds: true });
  });

  it('names the instances it holds when asked for one it does not', async () => {
    await expect(createOpenTypeParser('Inter-Thin')(font())).rejects.toThrow(/it holds Inter-Regular, Inter-Bold, Inter-Heaviest/);
  });
});
