import * as opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { interBytes, withTable } from '../../pbt.fixture';
import { collectionOf, dataFork } from '../fontFiles.fixture';
import { copyTables, writeSfnt } from './writeSfnt';
import { createOpenTypeParser, openTypeModuleOf } from '../parsing/opentypeParser';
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

interface NameEntry { id: number; bytes: number[]; platform?: number; language?: number }

const utf16 = (s: string): number[] => [...s].flatMap((c) => u16(c.charCodeAt(0)));

/** A Windows-platform `name` table holding `names`, by name ID, in US English. */
const nameTable = (names: Record<number, string>): Uint8Array =>
  nameTableOf(Object.entries(names).map(([id, s]) => ({ id: Number(id), bytes: utf16(s) })));

/** A `name` table holding `entries` in order, each a Windows US English one unless it says otherwise. */
function nameTableOf(entries: readonly NameEntry[]): Uint8Array {
  const header = 6 + entries.length * 12;
  let at = 0;
  const records = entries.flatMap((e) => { const r = [...u16(e.platform ?? 3), ...u16(e.platform === 1 ? 0 : 1), ...u16(e.language ?? 0x409), ...u16(e.id), ...u16(e.bytes.length), ...u16(at)]; at += e.bytes.length; return r; });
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

/** How far H moves the pen in the face of `file` that `postScriptName` names, in font units. */
async function advanceIn(file: ArrayBuffer, postScriptName?: string, parsed?: opentype.Font): Promise<number> {
  const face = await createOpenTypeParser(postScriptName, parsed)(file);
  expect(face.glyphD(0x48)).toBeTruthy();
  return face.advanceOf(0x48)! * face.unitsPerEm;
}

/** The weight that face is drawn at, for a font {@link HVAR} widens. */
const weightIn = async (file: ArrayBuffer, postScriptName: string, parsed?: opentype.Font): Promise<number> =>
  400 + Math.round(await advanceIn(file, postScriptName, parsed) - await advanceIn(interBytes())) * 5;

describe('a named instance of a variable font', () => {
  const font = (): ArrayBuffer => withTables(interBytes(), {
    name: nameTable({ 1: 'Inter', 2: 'Regular', 6: 'Inter-Regular', 256: 'Bold', 257: 'Black', 258: 'Inter-Heaviest' }),
    fvar: fvar([[2, 400, 0xffff], [256, 700, 0xffff], [257, 900, 258]]),
    HVAR,
  });

  const weightOf = (postScriptName: string, parsed?: opentype.Font) => weightIn(font(), postScriptName, parsed);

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

  it('is found by its own name before another\'s derived one', async () => {
    const file = withTables(interBytes(), {
      name: nameTable({ 1: 'Inter', 6: 'Inter-Regular', 256: 'Bold', 257: 'Fat', 258: 'Inter-TextBold', 259: 'Inter-Bold' }),
      fvar: fvar([[256, 700, 258], [257, 900, 259]]),
      HVAR,
    });
    expect(await weightIn(file, 'Inter-Bold')).toBe(900);
    expect(await weightIn(file, 'Inter-TextBold')).toBe(700);
  });
});

describe('an instance named by its subfamily, in a font holding several languages', () => {
  const FRENCH = 0x40c;
  const font = (...subfamilies: Omit<NameEntry, 'id'>[]) => withTables(interBytes(), {
    name: nameTableOf([{ id: 1, bytes: utf16('Inter') }, { id: 6, bytes: utf16('Inter-Regular') }, ...subfamilies.map((s) => ({ ...s, id: 256 }))]),
    fvar: fvar([[256, 700, 0xffff]]),
    HVAR,
  });

  it('is found by its English name, whatever locale\'s English that is', async () => {
    const file = font({ language: FRENCH, bytes: utf16('Gras') }, { language: 0x809, bytes: utf16('Bold') });
    expect(await weightIn(file, 'Inter-Bold')).toBe(700);
  });

  it('is found by its US English name before another locale\'s', async () => {
    const file = font({ language: 0x809, bytes: utf16('Heavy') }, { bytes: utf16('Bold') });
    expect(await weightIn(file, 'Inter-Bold')).toBe(700);
  });
});

describe('a name whose UTF-16 record is cut mid-character', () => {
  const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
  const cut = (id: number, s: string): NameEntry[] =>
    [{ id, bytes: utf16(s).slice(0, -1) }, { id, bytes: ascii(s), platform: 1, language: 0 }];

  it('is read from the intact record beside it, for a collection member', async () => {
    const member = withTables(interBytes(), { name: nameTableOf(cut(6, 'Still-Regular')) });
    const file = collectionOf([new Uint8Array(member)]);
    await expect(createOpenTypeParser('Still-Regular')(file)).resolves.toHaveProperty('unitsPerEm');
  });

  it('is read from the intact record beside it, for a variable font\'s instance', async () => {
    const file = withTables(interBytes(), {
      name: nameTableOf([{ id: 1, bytes: utf16('Inter') }, { id: 6, bytes: utf16('Inter-Regular') }, ...cut(256, 'Bold')]),
      fvar: fvar([[256, 700, 0xffff]]),
      HVAR,
    });
    expect(await weightIn(file, 'Inter-Bold')).toBe(700);
  });
});

describe('a named instance of a font in a collection', () => {
  const named = (postScriptName: string) => withTables(interBytes(), { name: nameTable({ 1: 'Still', 6: postScriptName }) });
  /** A variable font of `family` with a Bold at `weight`, named by its subfamily or by `explicit`. */
  const variable = (family: string, weight: number, explicit?: string) => withTables(interBytes(), {
    name: nameTable({ 1: family, 6: `${family}-Regular`, 256: 'Bold', 257: explicit ?? '' }),
    fvar: fvar([[256, weight, explicit ? 257 : 0xffff]]),
    HVAR,
  });
  const ttc = (fonts: readonly ArrayBuffer[]) => collectionOf(fonts.map((f) => new Uint8Array(f)));
  const dfont = (fonts: readonly ArrayBuffer[]) => dataFork(fonts.map((f) => ({ type: 'sfnt', data: new Uint8Array(f) })));

  it.each([['.ttc', ttc], ['.dfont', dfont]])('is drawn from whichever member of a %s holds it', async (_kind, pack) => {
    const file = pack([named('Still-Regular'), variable('Roman', 700), variable('Slanted', 900, 'Slanted-Heaviest')]);
    expect(await weightIn(file, 'Roman-Bold')).toBe(700);
    expect(await weightIn(file, 'Roman-Regular_Bold')).toBe(700);
    expect(await weightIn(file, 'Slanted-Heaviest')).toBe(900);
    expect(await weightIn(file, 'Slanted-Regular')).toBe(400);
    await expect(createOpenTypeParser('Slanted-Thin')(file)).rejects.toThrow(
      'it holds Still-Regular, Roman-Regular, Slanted-Regular, and the instances Roman-Bold, Slanted-Heaviest');
  });

  it('yields to a later member\'s stated name where its own is derived', async () => {
    const [derived, explicit] = [variable('Inter', 700), variable('Other', 900, 'Inter-Bold')];
    expect(await weightIn(ttc([derived, explicit]), 'Inter-Bold')).toBe(900);
    expect(await weightIn(ttc([derived, explicit, named('Inter-Bold')]), 'Inter-Bold')).toBe(400);
  });

  it('is found beside a member that cannot be read', async () => {
    const broken = variable('Broken', 700);
    const at = 12 + 16 * [...Array(new DataView(broken).getUint16(4)).keys()]
      .find((i) => new DataView(broken).getUint32(12 + i * 16) === 0x66766172)!; // fvar
    new DataView(broken).setUint32(at + 12, 0x7fffffff);
    expect(await weightIn(ttc([broken, variable('Inter', 900)]), 'Inter-Bold')).toBe(900);
  });
});
