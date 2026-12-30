/** Code a build or a layout calls out to that builds, draws, or lays out text of its own. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { registerShaper, type StyledRun, type TextShaper } from '@weasel-js/text';
import type { TextDrawCommand } from './DrawCommand';
import { _resetPatternSpecCacheForTests } from './patterns/resolveSpec';
import { installFakeOffscreenCanvas, uninstallFakeOffscreenCanvas } from './patterns/test-utils/fakeOffscreenCanvas';
import { latestTextRefillIn } from './textBounds';
import { textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
import { laidOutText } from './textLayout';
import { textureRegistry } from './textures/registerTexture';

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

describe('a refill that registers a new tile', () => {
  beforeEach(() => {
    installFakeOffscreenCanvas();
    _resetPatternSpecCacheForTests();
  });
  afterEach(() => uninstallFakeOffscreenCanvas());

  it('shows a subscriber drawing it the whole old text, and the next draw the whole new one', () => {
    const cmd = textCommandFromRuns(0, 0, HEADING, STYLE, undefined, undefined, undefined, INK);
    const { runs } = cmd;
    const look = (of: TextDrawCommand) => structuredClone({
      runs: of.runs, x: of.x, refill: latestTextRefillIn([of]), wide: laidOutText(of).laid.bounds.width,
    });
    const before = look(cmd);
    const seen = vi.fn(() => { expect(look(cmd)).toEqual(before); });
    const stop = textureRegistry.subscribe(seen);
    const args = [7, 0, [{ text: 'Refilled' }], STYLE, undefined, undefined, undefined, { fill: { paint: { kind: 'hatch', color: '#0a7' } } }] as const;
    textCommandFromRunsInto(cmd, ...args);
    stop();
    expect(seen).toHaveBeenCalled();
    expect(cmd.runs).toBe(runs);
    const fresh = textCommandFromRuns(...args);
    expect(cmd).toEqual(fresh);
    expect(cmd.runs[0].fill?.paint).toMatchObject({ kind: 'texture' });
    expect(look(cmd)).toMatchObject({ wide: laidOutText(fresh).laid.bounds.width });
    expect(latestTextRefillIn([cmd])).toBeGreaterThan(before.refill);
  });

  it('refills shorter and longer in turn as a fresh build would', () => {
    const cmd = textCommandFromRuns(0, 0, HEADING, STYLE);
    for (const n of [1, 4, 0, 3, 2]) {
      const runs = Array.from({ length: n }, (_, i) => ({ text: `r${i}`, underline: i % 2 === 0 }));
      expect(textCommandFromRunsInto(cmd, 0, 0, runs, STYLE)).toEqual(textCommandFromRuns(0, 0, runs, STYLE));
    }
  });
});

describe('a text laid out while another shapes', () => {
  it('files neither under the other\'s options', () => {
    const outer = textCommandFromRuns(0, 0, [{ text: 'some words that wrap' }], STYLE, 100);
    const reference = textCommandFromRuns(0, 0, [{ text: 'reference' }], STYLE, 500);
    during = (of) => { if (of === 'shape') laidOutText(reference); };
    const wrapped = laidOutText(outer).laid.lines.length;
    during = undefined;
    expect(wrapped).toBeGreaterThan(1);
    expect(laidOutText({ ...outer, maxWidth: 500 }).laid.lines).toHaveLength(1);
    expect(laidOutText(outer).laid.lines).toHaveLength(wrapped);
  });
});

it.each([{ runs: [{ text: 'New text' }] }, { runs: HEADING }])('draws the refill when shaping writes new runs', ({ runs }) => {
  const cmd = textCommandFromRuns(0, 0, [{ text: 'Old' }], STYLE);
  let refilled = false;
  during = (of) => {
    if (of !== 'shape' || refilled) return;
    refilled = true;
    textCommandFromRunsInto(cmd, 0, 0, runs, STYLE);
  };
  const width = laidOutText(cmd).laid.bounds.width;
  expect(refilled).toBe(true);
  expect(width).toBe(laidOutText(textCommandFromRuns(0, 0, runs, STYLE)).laid.bounds.width);
  expect(laidOutText(cmd).laid.bounds.width).toBe(width);
});
