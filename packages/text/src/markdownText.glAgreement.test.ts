/**
 * `layoutCanvasRuns` against `layoutRuns`, the GL tier, with the same advances: line heights.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerFont, FIXTURE_FONT } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { layoutCanvasRuns, type CanvasMeasureFn } from './markdownText';
import { layoutRuns } from './layout/layoutRuns';
import type { ResolvedRun } from './runs/resolveRuns';

/** Every glyph of the atlas advances 10 at its size, 32. */
const ATLAS_SIZE = 32;
const GLYPHS = [32, ...Array.from({ length: 26 }, (_, i) => 0x61 + i), ...Array.from({ length: 27 }, (_, i) => 0x5d0 + i)];
const FONT = {
  ...FIXTURE_FONT,
  chars: GLYPHS.map((id) => ({ id, x: 0, y: 0, width: 10, height: 28, xoffset: 0, yoffset: 4, xadvance: 10, page: 0 })),
};
const measure: CanvasMeasureFn = (text, font) => [...text].length * 10 * font.fontSize / ATLAS_SIZE;

beforeEach(async () => {
  _resetFontRegistryForTests();
  vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
    ? Promise.resolve({ ok: true, json: () => Promise.resolve(FONT) })
    : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) }))));
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() }));
  await registerFont('inter', {}, '/fonts/inter/inter.json', '/fonts/inter/inter.png');
});
afterEach(() => { vi.unstubAllGlobals(); });

const RUN = (text: string, fontSize = ATLAS_SIZE): ResolvedRun => ({
  text, fontFamily: 'inter', fontSize, fontWeight: 400, fontStyle: 'normal',
  fill: { paint: { kind: 'solid', color: '#000' } }, letterSpacing: 0,
  underline: false, strikethrough: false, overline: false, baselineShift: 0,
});

describe('line heights', () => {
  it('holds a line above a larger hard break at its own size', () => {
    const md = layoutCanvasRuns([{ text: 'First' }, { text: '\n', fontSize: 48 }, { text: 'Second' }], Infinity, 16, measure);
    expect(md.lines.map((l) => l.height)).toEqual([16 * 1.3, 16 * 1.3]);
  });

  for (const [name, runs] of [
    ['a nonempty line closed by a larger break', [['First', 16], ['\n', 48], ['Second', 16]]],
    ['a blank line closed by a larger break', [['A\n', 16], ['\n', 40], ['B', 16]]],
    ['a line hanging larger white space', [['Hi', 16], [' ', 40], ['\nB', 16]]],
  ] as [string, [string, number][]][]) {
    it(`agrees with layoutRuns on ${name}`, () => {
      const gl = layoutRuns(runs.map(([t, s]) => RUN(t, s)), { maxWidth: Infinity, lineHeight: 1.3, align: 'left' });
      const md = layoutCanvasRuns(runs.map(([text, fontSize]) => ({ text, fontSize })), Infinity, 16, measure);
      expect(md.lines).toHaveLength(gl.lines.length);
      md.lines.forEach((l, i) => expect(l.height).toBeCloseTo(gl.lines[i].y1 - gl.lines[i].y0, 9));
    });
  }
});
