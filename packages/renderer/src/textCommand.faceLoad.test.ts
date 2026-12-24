/** A command built while its face loads draws as one built after: small capitals, script sizes, and paints. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { registerShaper, type TextShaper, type TextStyle, type StyledRun } from '@weasel-js/text';
import type { TextDrawCommand } from './DrawCommand';
import { textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
import { laidOutText } from './textLayout';

const SFNT = new ArrayBuffer(8);
const shaper: TextShaper = {
  shape: (_face, text) => [...text].map((c, i) => ({ gid: c.codePointAt(0)!, cluster: i, advance: 0.5, dx: 0, dy: 0, rtl: false })),
  glyphD: () => 'M0 0L0.5 0L0.5 -0.5Z',
  hasFeature: (_face, tag) => tag === 'smcp',
};
const grad = {
  kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
  stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }], units: 'bounds' as const,
};

let family = '';
let faces = 0;
let unregister: () => void;
beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  unregister = registerShaper(shaper);
  family = `late-${++faces}`;
  registerFontOutlines(family, { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => 'M0 0L0.5 0L0.5 -0.5Z',
      faceMetrics: { superscript: { size: 0.5, shift: 0.4 } },
      embedding: () => ({ sfnt: SFNT } as unknown as FaceEmbedding),
    }),
  });
});
afterEach(() => unregister());

const build = (runs: StyledRun[], style: TextStyle = {}): TextDrawCommand =>
  textCommandFromRuns(0, 0, runs, { fontFamily: family, fontSize: 20, ...style }, undefined, undefined, undefined, { fill: { paint: grad } });

async function landed(cmd: TextDrawCommand): Promise<void> {
  laidOutText(cmd);
  await new Promise((r) => setTimeout(r, 0));
  laidOutText(cmd);
}

describe('a command built before its face loads', () => {
  it.each<[string, StyledRun[], TextStyle]>([
    ['small capitals the face draws itself', [{ text: 'Title' }], { fontVariantCaps: 'small-caps' }],
    ['the face\'s own script size and shift', [{ text: 'x' }, { text: '2', script: 'super' }], {}],
  ])('takes %s once it has', async (_, runs, style) => {
    const cmd = build(runs, style);
    const early = structuredClone(cmd.runs);
    await landed(cmd);
    expect(cmd.runs).toEqual(build(runs, style).runs);
    expect(cmd.runs).not.toEqual(early);
  });

  it('keeps following its refilled text, not the one before', async () => {
    const cmd = build([{ text: 'Old' }], { fontVariantCaps: 'small-caps' });
    textCommandFromRunsInto(cmd, 0, 0, [{ text: 'plain' }], { fontFamily: family, fontSize: 20 });
    await landed(cmd);
    expect(cmd.runs[0].text).toBe('plain');
  });

  it('leaves runs put in place of its own alone', async () => {
    const cmd = build([{ text: 'Title' }], { fontVariantCaps: 'small-caps' });
    cmd.runs = [{ ...cmd.runs[0], text: 'Mine' }];
    await landed(cmd);
    expect(cmd.runs[0].text).toBe('Mine');
  });
});
