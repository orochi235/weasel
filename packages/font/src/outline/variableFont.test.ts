import * as opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { interBytes, withTable } from '../pbt.fixture';
import { copyTables, writeSfnt } from './writeSfnt';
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

/** An `HVAR` over one axis that widens every glyph by 100 units at the axis's far end, so an advance tells the weight. */
const HVAR = new Uint8Array([
  ...u16(1), ...u16(0), ...u16(0), ...u16(20), ...u16(0), ...u16(52), ...new Array(8).fill(0),
  // The store: its header, one region rising from 0 to 1, and one delta set of 100.
  ...u16(1), ...u16(0), ...u16(12), ...u16(1), ...u16(0), ...u16(22),
  ...u16(1), ...u16(1), ...u16(0), ...u16(0x4000), ...u16(0x4000),
  ...u16(1), ...u16(1), ...u16(1), ...u16(0), ...u16(100),
  // Every glyph maps to that set.
  0, 0, ...u16(1), 0,
]);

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
  const entries = copyTables(bytes, []);
  for (const [tag, data] of Object.entries(tables)) entries.set(tag, data);
  return writeSfnt(entries, new DataView(bytes).getUint32(0));
}

describe('a variable font', () => {
  const variable = () => withTable(interBytes(), 'fvar', FVAR);

  it('writes a consistent sfnt directory and checksum', () => {
    const bytes = variable();
    const view = new DataView(bytes);
    const count = view.getUint16(4);
    const selector = Math.floor(Math.log2(count));
    expect(view.getUint16(6)).toBe(16 * 2 ** selector);
    expect(view.getUint16(8)).toBe(selector);
    expect(view.getUint16(10)).toBe(16 * (count - 2 ** selector));
    for (let table = 0; table < count; table++) {
      const record = 12 + table * 16;
      const head = view.getUint32(record) === 0x68656164;
      const offset = view.getUint32(record + 8);
      const length = view.getUint32(record + 12);
      let checksum = 0;
      for (let word = 0; word < length; word += 4) {
        if (head && word === 8) continue;
        checksum = (checksum + view.getUint32(offset + word)) >>> 0;
      }
      expect(view.getUint32(record + 4)).toBe(checksum);
    }
    let sum = 0;
    for (let offset = 0; offset < bytes.byteLength; offset += 4) sum = (sum + view.getUint32(offset)) >>> 0;
    expect(sum).toBe(0xb1b0afba);
  });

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
  const font = (): ArrayBuffer => withTables(interBytes(), {
    name: nameTable({ 1: 'Inter', 2: 'Regular', 6: 'Inter-Regular', 256: 'Bold', 257: 'Black', 258: 'Inter-Heaviest' }),
    fvar: fvar([[2, 400, 0xffff], [256, 700, 0xffff], [257, 900, 258]]),
    HVAR,
  });

  /** The weight the face is drawn at under `postScriptName`, told by how far H moves the pen. */
  async function weightOf(postScriptName: string, parsed?: opentype.Font): Promise<number> {
    const advance = async (bytes: ArrayBuffer, name?: string) => {
      const face = await createOpenTypeParser(name, name === undefined ? undefined : parsed)(bytes);
      expect(face.glyphD(0x48)).toBeTruthy();
      return face.advanceOf(0x48)! * face.unitsPerEm;
    };
    return 400 + Math.round(await advance(font(), postScriptName) - await advance(interBytes())) * 5;
  }

  it('is drawn at its own coordinates, by the name Adobe derives from the family and its subfamily', async () => {
    expect(await weightOf('Inter-Bold')).toBe(700);
  });

  it('is drawn at its own coordinates from a font already parsed, which other instances share', async () => {
    const parsed = openTypeModuleOf(opentype).parse(font());
    expect(await weightOf('Inter-Bold', parsed)).toBe(700);
    expect(await weightOf('Inter-Heaviest', parsed)).toBe(900);
    expect(await weightOf('Inter-Regular', parsed)).toBe(400);
  });

  it('is found by the name macOS gives it, the default\'s name and its subfamily', async () => {
    expect(await weightOf('Inter-Regular_Bold')).toBe(700);
  });

  it('is found by its own postScriptNameID', async () => {
    expect(await weightOf('Inter-Heaviest')).toBe(900);
  });

  it('leaves the default instance drawn as it is stored, and embeddable', async () => {
    expect(await weightOf('Inter-Regular')).toBe(400);
    expect((await createOpenTypeParser('Inter-Regular')(font())).embedding).toBeDefined();
  });

  it('names the instances it holds when asked for one it does not', async () => {
    await expect(createOpenTypeParser('Inter-Thin')(font())).rejects.toThrow(/it holds Inter-Regular, Inter-Bold, Inter-Heaviest/);
  });
});
