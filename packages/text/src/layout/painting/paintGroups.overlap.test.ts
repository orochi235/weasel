/**
 * A painter draws groups in order, so a glyph joining an early group goes
 * beneath every group opened since. Where it overlaps one of their glyphs it
 * must open a group of its own.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { glyphOutline, registerFontOutlines } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import type { Stroke } from '@weasel-js/paint';
import type { ResolvedRun } from '../../runs/resolveRuns';
import { registerFixture, RUN_PLAIN, stubFetch } from '../testing/fontFixtures';
import { layoutAndPaint } from '../testing/layoutAndPaint';

const RED = '#f00', BLUE = '#00f';

// 'A' is 23 wide, its quad 22, and its ink 18 by 24: the atlas has a margin of 2 texels around it.
const run = (text: string, color: string, over: Partial<ResolvedRun> = {}): ResolvedRun =>
  ({ ...RUN_PLAIN(text), fill: { paint: { kind: 'solid', color } }, ...over });

function painted(runs: readonly ResolvedRun[], opts: { lineHeight?: number; outlineMinSize?: number } = {}) {
  return layoutAndPaint(runs, { maxWidth: Infinity, lineHeight: 1.2, align: 'left', ...opts }).groups
    .map((g) => [g.fill!.paint!.kind === 'solid' ? g.fill!.paint!.color : '', g.quads.length + g.glyphs.length]);
}
const redBlueRed = (over: Partial<ResolvedRun>, opts = {}) =>
  painted([run('A', RED, over), run('A', BLUE, over), run('A', RED, over)], opts);

const APART = [[RED, 2], [BLUE, 1]];
const OVERLAPPING = [[RED, 1], [BLUE, 1], [RED, 1]];

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  stubFetch();
  await registerFixture('inter', [{}]);
});

describe('a glyph that could rejoin an earlier group', () => {
  it('rejoins it while it overlaps nothing painted since, and opens another where it does', () => {
    expect(redBlueRed({})).toEqual(APART);
    expect(redBlueRed({ letterSpacing: -10 })).toEqual(OVERLAPPING);
  });

  it('rejoins it where only the blank margins of the quads overlap', () => {
    expect(redBlueRed({ letterSpacing: -4 })).toEqual(APART);
    expect(redBlueRed({ letterSpacing: -6 })).toEqual(OVERLAPPING);
  });

  it('sends the glyphs after it to the group it opened', () => {
    const tight = { letterSpacing: -10 };
    expect(painted([run('A', RED, tight), run('A', BLUE, tight), run('AAA', RED, tight)]))
      .toEqual([[RED, 1], [BLUE, 1], [RED, 3]]);
    expect(painted([run('A', RED), run('A', BLUE), run('AAA', RED)])).toEqual([[RED, 4], [BLUE, 1]]);
  });

  it('compares it with the glyphs near it, not with all the ground a group covers', () => {
    // Blue at both ends of the first line, red between and beneath them.
    const runs = [run('A', RED), run('A', BLUE), run('AAA', RED), run('A', BLUE), run('\nAAAAAA', RED)];
    expect(painted(runs)).toEqual([[RED, 10], [BLUE, 2]]);
    // Lines set close enough to overlap: the two red glyphs under a blue one are not beneath it.
    expect(painted(runs, { lineHeight: 0.5 })).toEqual([[RED, 5], [BLUE, 2], [RED, 5]]);
  });

  it('measures a turned glyph as it is drawn', () => {
    expect(redBlueRed({ letterSpacing: -3 })).toEqual(APART);
    const turned = { letterSpacing: -3, rotate: 90 };
    expect(redBlueRed(turned)).toEqual(OVERLAPPING);
  });

  it('measures a faked bold as it is drawn', () => {
    expect(redBlueRed({ letterSpacing: -4.8 })).toEqual(APART);
    expect(redBlueRed({ letterSpacing: -4.8, fontWeight: 700 })).toEqual(OVERLAPPING);
  });
});

describe('on the outline tier', () => {
  const outlined = { outlineMinSize: 1 };
  beforeEach(async () => {
    registerFontOutlines('inter', { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
      parser: () => ({
        unitsPerEm: 1000, ascender: 0.8, kernOf: () => 0, advanceOf: () => 0.6, glyphD: () => 'M0 0L0.5 -0.7L1 0Z',
      }),
    });
    glyphOutline('inter', 400, 'normal', 65);
    await new Promise<void>((r) => setTimeout(r, 0));
  });

  it('compares outlines, an em wide here', () => {
    expect(redBlueRed({ letterSpacing: 16 }, outlined)).toEqual(APART);
    expect(redBlueRed({ letterSpacing: 8 }, outlined)).toEqual(OVERLAPPING);
  });

  it('grows them by what their stroke can reach', () => {
    const stroked = (over: Partial<Stroke>) => redBlueRed({
      letterSpacing: 16, stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, ...over },
    }, outlined);
    // 7 apart, and a miter of width 2 reaches 4 from each.
    expect(stroked({})).toEqual(OVERLAPPING);
    expect(stroked({ join: 'round' })).toEqual(APART);
    expect(stroked({ align: 'inner' })).toEqual(APART);
    // How far this one reaches depends on the view's scale.
    expect(stroked({ width: { px: 0.1 } })).toEqual(OVERLAPPING);
  });
});
