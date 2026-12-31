/**
 * HarfBuzz shapes a variable font's named instance, from the static font the instance embeds, as it does the one
 * fontTools cut at the same coordinates (`packages/font/scripts/gen-variable-fixture.py`).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { loadShaper } from './index';
import { createOpenTypeParser } from '../../font/src/outline/parsing/opentypeParser';

function fixture(name: string): ArrayBuffer {
  const bytes = readFileSync(resolve(import.meta.dirname, '../../font/src/outline/__fixtures__', name));
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

it.each(['Bold', 'ThinNarrow', 'BlackCondensed', 'LightWide'])('shapes and draws the %s instance as the cut font', async (style) => {
  const shaper = await loadShaper();
  const face = await createOpenTypeParser(`WeaselFixture-${style}`)(fixture('variable.ttf'));
  const [ours, cut] = [face.embedding!().sfnt, fixture(`instance-${style}.ttf`)];
  for (const text of ['AVATo. Vo', 'A\u00b4V\u00b4', '\u00c1/\u1d1b']) {
    const glyphs = shaper.shape(ours, text);
    expect(glyphs).toEqual(shaper.shape(cut, text));
    for (const { gid } of glyphs) expect(shaper.glyphD(ours, gid)).toBe(shaper.glyphD(cut, gid));
  }
  // A heavy instance draws its period with the accent, which only the font's required variation feature says; the
  // face takes the glyph HarfBuzz shapes.
  const { glyphIndexOf } = face.embedding!();
  expect(glyphIndexOf(0x2e)).toBe(shaper.shape(ours, '.')[0]!.gid);
  expect(glyphIndexOf(0x2e) === glyphIndexOf(0xb4)).toBe(style === 'Bold' || style === 'BlackCondensed');
});
