/** A command built while its face loads draws as one built after: small capitals, script sizes, and paints. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerFontOutlines, type FaceEmbedding } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { registerShaper, type TextPose, type TextShaper, type TextStyle, type StyledRun } from '@weasel-js/text';
import type { TextDrawCommand } from './DrawCommand';
import { textCommandFromPose, textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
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

/** A pose in the face that loads late, 20 units a size: the face sets a glyph 10 wide, where jsdom's stand-in
 *  measures 6 before it has loaded. */
const posed = (extra: Partial<TextPose>, style: TextStyle = {}): TextPose => ({
  x: 0, y: 0, width: 200, height: 100, text: 'Hello',
  style: { fontFamily: family, fontSize: 20, ...style }, fill: { paint: grad }, ...extra,
});

describe('a pose command built before its face loads', () => {
  it.each<[string, () => TextPose]>([
    ['small capitals the face draws itself', () => posed({ text: 'Title' }, { fontVariantCaps: 'small-caps' })],
    ['the face\'s own script size and shift', () => posed({ text: 'x2', runs: [{ text: 'x' }, { text: '2', script: 'super' }] })],
    ['a shrink-to-fit scale measured with the face', () => posed({ width: 20, fit: 'shrink' })],
  ])('takes %s once it has', async (_, pose) => {
    const cmd = textCommandFromPose(pose());
    const early = structuredClone(cmd.runs);
    await landed(cmd);
    expect(cmd.runs).toEqual(textCommandFromPose(pose()).runs);
    expect(cmd.runs).not.toEqual(early);
  });

  it('shrinks once the face is wider, though it first fit at its own size', async () => {
    const pose = (): TextPose => posed({ width: 40, fit: 'shrink' });
    const cmd = textCommandFromPose(pose());
    expect(cmd.runs[0].fontSize).toBe(20);
    await landed(cmd);
    expect(cmd.runs).toEqual(textCommandFromPose(pose()).runs);
    expect(cmd.runs[0].fontSize).toBeLessThan(20);
  });

  it('scales its tracking and dashed stroke with the fit, and keeps their paints placed on the pose box', async () => {
    const pose = (): TextPose => posed(
      { width: 40, fit: 'shrink', stroke: { paint: grad, width: 2, dash: [3, 1], dashOffset: 1 } },
      { letterSpacing: 1 },
    );
    const cmd = textCommandFromPose(pose());
    await landed(cmd);
    const after = textCommandFromPose(pose()).runs;
    expect(cmd.runs).toEqual(after);
    expect(cmd.runs[0].stroke?.paint).toMatchObject({ units: 'local' });
    expect(cmd.runs[0].fill?.paint).toMatchObject({ units: 'local' });
  });

  it('follows the pose it was built from, not one rewritten in place after', async () => {
    const pose = posed({ text: 'Title' }, { fontVariantCaps: 'small-caps' });
    const cmd = textCommandFromPose(pose);
    pose.style!.fontVariantCaps = 'normal';
    await landed(cmd);
    pose.style!.fontVariantCaps = 'small-caps';
    expect(cmd.runs).toEqual(textCommandFromPose(pose).runs);
  });

describe('a command\'s inputs edited after it is built', () => {
  it.each<[string, (style: TextStyle) => TextDrawCommand]>([
    ['runs', (style) => build([{ text: 'a\nb' }], style)],
    ['a refill', (style) => textCommandFromRunsInto(build([{ text: 'x' }]), 0, 0, [{ text: 'a\nb' }], { fontFamily: family, fontSize: 20, ...style })],
    ['a pose', (style) => textCommandFromPose(posed({ text: 'a\nb', style }))],
  ])('leave the line height of one built from %s', (_, make) => {
    const style: TextStyle = { fontFamily: family, fontSize: 20, lineHeight: 1 };
    const before = laidOutText(make({ ...style })).laid.bounds.height;
    const cmd = make(style);
    style.lineHeight = 3;
    expect(laidOutText(cmd).laid.bounds.height).toBe(before);
  });

  const edited: [string, () => { cmd: TextDrawCommand; edit: () => void }][] = [
    ['a run\'s size', () => {
      const fontSize = { px: 16 };
      return { cmd: build([{ text: 'x2', script: 'super', fontSize }]), edit: () => { fontSize.px = 24; } };
    }],
    ['a pose\'s style and run sizes', () => {
      const style = { fontFamily: family, fontSize: { px: 16 }, letterSpacing: { px: 1 } }, fontSize = { px: 12 };
      const cmd = textCommandFromPose(posed({ style, runs: [{ text: 'x' }, { text: '2', script: 'super' }, { text: 'y', fontSize }] }));
      return { cmd, edit: () => { style.fontSize.px = 24; style.letterSpacing.px = 9; fontSize.px = 30; } };
    }],
    ['a shrunk pose\'s stroke', () => {
      const stroke = { paint: { color: '#000' }, width: { px: 2 }, dash: [3, 1], dashOffset: 1 };
      const cmd = textCommandFromPose(posed({ width: 40, fit: 'shrink', stroke }));
      return { cmd, edit: () => { stroke.width.px = 9; stroke.dash[0] = 30; stroke.dashOffset = 7; } };
    }],
  ];
  it.each(edited)('leave %s as it was once the face lands', async (_, make) => {
    const { cmd, edit } = make();
    edit();
    await landed(cmd);
    expect(cmd.runs).toEqual(make().cmd.runs);
  });
});
});
