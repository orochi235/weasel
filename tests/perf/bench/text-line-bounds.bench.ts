/**
 * `textLineBounds`, the cheap bound a pick reads for every text it boxes: prose
 * in a face that kerns (the bench fixture's pairs) and in one that does not, on
 * one line and wrapped.
 */
import { group } from './group';
import { registerFont } from '@weasel-js/font';
import { textLineBounds, type TextBoundsPose } from '@weasel-js/text';
import { benchFontJson, proseOf } from './fixtures';

const KERNED = benchFontJson() as Record<string, unknown>;
const PLAIN = { ...KERNED, kernings: [] };
const encoder = new TextEncoder();
globalThis.fetch = ((url: string) => {
  if (url.endsWith('.json')) {
    return Promise.resolve({ ok: true, json: () => Promise.resolve(url.includes('plain') ? PLAIN : KERNED) });
  }
  return Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })) });
}) as unknown as typeof fetch;
globalThis.createImageBitmap = (() => Promise.resolve({ width: 512, height: 512, close: () => {} })) as unknown as typeof createImageBitmap;

await registerFont('kerned', {}, '/fonts/kerned.json', '/fonts/kerned.png');
await registerFont('plain', {}, '/fonts/plain.json', '/fonts/plain.png');

const pose = (family: string, text: string, wrap: boolean): TextBoundsPose => ({
  x: 0, y: 0, width: 400, height: 300, text, style: { fontFamily: family, fontSize: 16, wrap },
});

for (const family of ['plain', 'kerned']) {
  for (const n of [50, 500]) {
    const text = proseOf(n);
    const line = pose(family, text, false);
    const wrapped = pose(family, text, true);
    if (textLineBounds(line) === null) throw new Error(`bench: no cheap bound for ${family}`);
    group(`textLineBounds — ${family} face, ${n} characters`, (bench) => {
      bench('one line', () => { textLineBounds(line); });
      bench('wrapped to 400', () => { textLineBounds(wrapped); });
    });
  }
}
