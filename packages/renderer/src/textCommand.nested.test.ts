/** Code a build or a layout calls out to that builds, draws, or lays out text of its own. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { registerShaper, type StyledRun, type TextShaper } from '@weasel-js/text';
import { textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
import { laidOutText } from './textLayout';

let during: ((of: 'feature' | 'shape') => void) | undefined;
/** Run what a test does inside a callback once, not for the text that itself builds. */
function calling(of: 'feature' | 'shape'): void {
  const run = during;
  during = undefined;
  try { run?.(of); } finally { during ??= run; }
}
const shaper: TextShaper = {
  shape: (_face, text) => {
    calling('shape');
    return [...text].map((c, i) => ({ gid: c.codePointAt(0)!, cluster: i, advance: 0.5, dx: 0, dy: 0, rtl: false }));
  },
  glyphD: () => 'M0 0L0.5 0L0.5 -0.5Z',
  hasFeature: () => { calling('feature'); return true; },
};

let unregister: () => void;
beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  unregister = registerShaper(shaper);
  registerFontOutlines('nest', { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
    parser: () => ({
      unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => 'M0 0L0.5 0L0.5 -0.5Z',
      embedding: () => ({ sfnt: new ArrayBuffer(8) } as unknown as FaceEmbedding),
    }),
  });
  laidOutText(textCommandFromRuns(0, 0, [{ text: 'warm' }], STYLE));
  await new Promise((r) => setTimeout(r, 0));
});
afterEach(() => {
  during = undefined;
  unregister();
});

const STYLE = { fontFamily: 'nest', fontSize: 20 };
const INK = { fill: { paint: { color: '#111' } } };
const HEADING: StyledRun[] = [{ text: 'One' }, { text: 'Two' }];

describe('a command built while another resolves its runs', () => {
  const caps = { ...STYLE, fontVariantCaps: 'small-caps' as const, align: 'right' as const, direction: 'rtl' as const };
  const heading = () => textCommandFromRuns(0, 0, HEADING, caps, 100, 20, undefined, INK);
  const refilled = () => textCommandFromRunsInto(
    textCommandFromRuns(0, 0, [{ text: 'Old' }], STYLE), 0, 0, HEADING, caps, 100, 20, undefined, INK);
  const diagnostic = () => textCommandFromRuns(0, 0, [{ text: 'why' }], { fontSize: 5, align: 'center', direction: 'ltr' },
    undefined, undefined, undefined, { fill: { paint: { color: '#f00' } } });

  it.each([['built', heading], ['refilled', refilled]])('leaves a %s one its own style', (_, build) => {
    const alone = build();
    during = diagnostic;
    const nested = build();
    expect(nested).toEqual(alone);
    expect(nested).toMatchObject({ align: 'right', direction: 'rtl' });
  });

  it('leaves the next build right after one whose callback threw', () => {
    const alone = heading();
    during = () => { throw new Error('no'); };
    expect(heading).toThrow('no');
    during = diagnostic;
    expect(heading()).toEqual(alone);
  });
});
