import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tablesOf, withTable } from '../../pbt.fixture';
import { faceNamed } from '../parsing/namedFace';
import { decodeName, languageTags, type NameRecord, nameRecords } from './nameTable';
import { tableOf } from './sfnt';

const u16 = (n: number): number[] => [(n >> 8) & 255, n & 255];
const utf16 = (s: string): number[] => [...s].flatMap((c) => u16(c.charCodeAt(0)));

interface Rec { id: number; platform?: number; encoding?: number; language?: number; bytes: number[] }

/** A `name` table of `records`, in format 1 with `tags` when given. */
function nameTable(records: readonly Rec[], tags?: readonly string[]): DataView {
  const tagBytes = (tags ?? []).map(utf16);
  const meta = 6 + records.length * 12 + (tags ? 2 + tags.length * 4 : 0);
  const strings: number[] = [];
  const place = (bytes: number[]) => { const at = strings.length; strings.push(...bytes); return at; };
  const recs = records.map((r) => {
    const at = place(r.bytes);
    return [...u16(r.platform ?? 3), ...u16(r.encoding ?? 1), ...u16(r.language ?? 0x409), ...u16(r.id), ...u16(r.bytes.length), ...u16(at)];
  });
  const tagRecs = tagBytes.map((b) => { const at = place(b); return [...u16(b.length), ...u16(at)]; });
  const bytes = [
    ...u16(tags ? 1 : 0), ...u16(records.length), ...u16(meta), ...recs.flat(),
    ...(tags ? [...u16(tags.length), ...tagRecs.flat()] : []), ...strings,
  ];
  return new DataView(new Uint8Array(bytes).buffer);
}

const fixture = (): ArrayBuffer => {
  const buf = readFileSync(resolve(import.meta.dirname, '../__fixtures__', 'variable.ttf'));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
};

/** The variable fixture's fvar instances: their subfamily and PostScript name IDs, and where each record sits. */
function fvarInstances(bytes: ArrayBuffer) {
  const at = tablesOf(bytes).find((t) => t.tag === 'fvar')!.offset;
  const v = new DataView(bytes);
  const first = at + v.getUint16(at + 4) + v.getUint16(at + 8) * v.getUint16(at + 10);
  const size = v.getUint16(at + 14);
  return Array.from({ length: v.getUint16(at + 12) }, (_, i) => {
    const rec = first + i * size;
    return { rec, subfamily: v.getUint16(rec), postScript: v.getUint16(rec + size - 2), size };
  });
}

/** The fixture's own name records, as `Rec`s. */
function fixtureRecords(bytes: ArrayBuffer): Rec[] {
  const table = tableOf(bytes, 'name')!;
  return nameRecords(table).map((r) => ({
    id: r.id, platform: r.platform, encoding: r.encoding, language: r.language,
    bytes: Array.from(new Uint8Array(table.buffer, table.byteOffset + r.at, r.length)),
  }));
}

const asBytes = (view: DataView): Uint8Array => new Uint8Array(view.buffer, view.byteOffset, view.byteLength);

describe('name records', () => {
  it('leave out a string lying over the table\'s records, and keep reading the intact ones after it', () => {
    const table = nameTable([{ id: 6, bytes: utf16('XX') }, { id: 6, bytes: utf16('Probe-Bold') }]);
    // String storage moved to the table's start: the first record's string now reads its own header bytes.
    table.setUint16(4, 0);
    table.setUint16(6 + 12 + 10, 6 + 24 + 4);
    const names = nameRecords(table).map((r) => decodeName(table, r));
    expect(names).toEqual(['Probe-Bold']);
  });

  it('read a format 1 table\'s language tags', () => {
    expect(languageTags(nameTable([{ id: 1, bytes: utf16('x') }], ['fr', 'en-GB']))).toEqual(['fr', 'en-GB']);
    expect(languageTags(nameTable([{ id: 1, bytes: utf16('x') }]))).toEqual([]);
  });

  it('decode a Macintosh string by its encoding', () => {
    const decode = (encoding: number, bytes: number[]) => {
      const table = nameTable([{ id: 2, platform: 1, encoding, language: 11, bytes }]);
      return decodeName(table, nameRecords(table)[0] as NameRecord);
    };
    // 太字 in Shift JIS, and in an encoding nothing here decodes, where only ASCII reads.
    expect(decode(1, [0x91, 0xbe, 0x8e, 0x9a])).toBe('太字');
    expect(decode(0, [0x42, 0x8a])).toBe('Bä');
    expect(decode(4, [0x42, 0xc7])).toBe('');
    expect(decode(4, [0x42, 0x6f])).toBe('Bo');
  });
});

describe('a named instance found by its names', () => {
  it('takes a format 1 table\'s English subfamily over another language\'s', () => {
    const bytes = fixture();
    const instances = fvarInstances(bytes);
    const bold = instances[1]!;
    const view = new DataView(bytes);
    // No instance names its PostScript name, so each answers to its family prefix and subfamily.
    for (const { rec, size } of instances) view.setUint16(rec + size - 2, 0xffff);
    const records = fixtureRecords(bytes).filter((r) => r.id !== bold.subfamily);
    records.push(
      { id: bold.subfamily, language: 0x8000, bytes: utf16('Gras') },
      { id: bold.subfamily, language: 0x8001, bytes: utf16('Bold') },
    );
    const named = withTable(bytes, 'name', asBytes(nameTable(records, ['fr', 'en'])));
    expect(faceNamed(named, 'WeaselFixture-Bold').coordinates).toEqual({ wght: 700, wdth: 100 });
  });

  it('decodes a name every instance shares once, however many ask for it', () => {
    const bytes = fixture();
    const instances = fvarInstances(bytes);
    const view = new DataView(bytes);
    const shared = 300;
    for (const { rec } of instances) view.setUint16(rec, shared);
    const records = [...fixtureRecords(bytes), { id: shared, bytes: utf16('W'.repeat(20000)) }];
    const named = withTable(bytes, 'name', asBytes(nameTable(records)));
    expect(faceNamed(named, 'WeaselFixture-Bold').coordinates).toEqual({ wght: 700, wdth: 100 });
  });
});
