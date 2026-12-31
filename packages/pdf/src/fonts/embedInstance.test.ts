/**
 * Text set in a variable font's named instance is embedded as that instance: the font program in the file is read back
 * and held to the static font fontTools cut at the same coordinates (`packages/font/scripts/gen-variable-fixture.py`).
 */
import { fontEmbedding, loadFontOutlines, outlineFace, registerFontOutlines, unregisterFontOutlines } from '@weasel-js/font';
import type { TextDrawCommand } from '@weasel-js/renderer';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createOpenTypeParser } from '../../../font/src/outline/parsing/opentypeParser';
import { isDict, type Name, readPdf } from '../pdfReader.fixture';
import { writePdf } from '../writePdf';
import { registryFontSource } from './fontSource';

const FIXTURES = resolve(import.meta.dirname, '../../../font/src/outline/__fixtures__');
function fixture(name: string): ArrayBuffer {
  const buf = readFileSync(resolve(FIXTURES, name));
  // Built in this test's realm: the registry's `instanceof ArrayBuffer` rejects Node's.
  const out = new ArrayBuffer(buf.byteLength);
  new Uint8Array(out).set(buf);
  return out;
}

const FAMILY = 'pdf-variable';
const TEXT = 'AVTo\u00c1.';
const code = (c: string) => c.codePointAt(0)!;

function line(fontWeight: number): TextDrawCommand {
  return {
    kind: 'text', x: 10, y: 10, style: { fontFamily: FAMILY, fontSize: 24 },
    runs: [{
      text: TEXT, fontFamily: FAMILY, fontSize: 24, fontWeight, fontStyle: 'normal', fill: { paint: { color: '#000000' } },
      letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0,
    }],
  };
}

/** The font programs of a page of `TEXT` at each of `weights`, and the names they are embedded under. */
async function embedded(weights: readonly number[], subsetFonts: boolean): Promise<{ programs: ArrayBuffer[]; names: string[] }> {
  const { bytes, skipped } = await writePdf([{ width: 300, height: 100, commands: weights.map(line) }], { fonts: registryFontSource, subsetFonts, compress: false });
  expect(skipped).toEqual([]);
  const objects = [...readPdf(bytes).objects.values()];
  const programs = objects.filter((o) => isDict(o.value) && o.value.Length1 !== undefined)
    .map((o) => o.stream!.data.slice().buffer as ArrayBuffer);
  const names = objects.flatMap((o) => (isDict(o.value) && o.value.FontFile2 !== undefined
    ? [(o.value.FontName as Name).value] : []));
  return { programs, names };
}

async function register(weight: number, style: string): Promise<void> {
  registerFontOutlines(FAMILY, { weight }, fixture('variable.ttf'), { parser: createOpenTypeParser(`WeaselFixture-${style}`) });
  await loadFontOutlines(FAMILY, { weight });
}
afterEach(() => { for (const weight of [400, 700]) unregisterFontOutlines(FAMILY, { weight }); });

/** The record of glyph `gid` in a font program with long `loca` offsets. */
function glyphRecord(program: ArrayBuffer, gid: number): number[] {
  const v = new DataView(program);
  const at = (tag: string): number => {
    for (let i = 0; i < v.getUint16(4); i++) {
      if (String.fromCharCode(...new Uint8Array(program, 12 + i * 16, 4)) === tag) return v.getUint32(12 + i * 16 + 8);
    }
    throw new Error(`no ${tag} table`);
  };
  expect(v.getInt16(at('head') + 50)).toBe(1);
  const loca = at('loca') + gid * 4;
  const glyf = at('glyf');
  return [...new Uint8Array(program, glyf + v.getUint32(loca), v.getUint32(loca + 4) - v.getUint32(loca))];
}

describe('a named instance of a variable font in a PDF', () => {
  it('is embedded with its own coordinates, widths and name', async () => {
    await register(700, 'Bold');
    const { programs, names } = await embedded([700], false);
    expect(names).toEqual(['WeaselFixture-Bold']);
    const [program] = await Promise.all(programs.map((p) => createOpenTypeParser()(p)));
    const cut = await createOpenTypeParser()(fixture('instance-Bold.ttf'));
    const standard = await createOpenTypeParser()(fixture('variable.ttf'));
    for (const c of TEXT) {
      expect(program!.glyphD(code(c))).toBe(cut.glyphD(code(c)));
      expect(program!.advanceOf(code(c))).toBe(cut.advanceOf(code(c)));
      expect(program!.glyphD(code(c))).not.toBe(standard.glyphD(code(c)));
    }
  });

  it('is subset from the cut font, beside the default instance of the same file', async () => {
    await register(400, 'Regular');
    await register(700, 'Bold');
    const { programs, names } = await embedded([700, 400], true);
    expect(names.map((n) => n.replace(/^[A-Z]{6}\+/, '')).sort()).toEqual(['WeaselFixture-Bold', 'WeaselFixture-Regular']);
    const whole = (await fontEmbedding(FAMILY, 700, 'normal'))!;
    const gid = whole.glyphIndexOf(code('A'))!;
    const records = programs.map((p) => glyphRecord(p, gid).join());
    expect(records).toContain(glyphRecord(whole.sfnt, gid).join());
    expect(new Set(records).size).toBe(2);
    expect(outlineFace(FAMILY, 700, 'normal')!.advanceOf(code('A'))).toBe(whole.advanceOfGlyph(gid) / whole.unitsPerEm);
  });
});
