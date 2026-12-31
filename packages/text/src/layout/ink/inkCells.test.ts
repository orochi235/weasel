import { beforeEach, describe, expect, it } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { registerBidi } from '../bidi/bidiRegistry';
import { inkCellsOf, inkedUnits, inksCell, type InkCells } from './inkCells';
import { cachedLayoutRuns, _resetLayoutCacheForTests } from '../caching/layoutCache';
import { layoutRuns } from '../measure/layoutRuns';
import { cachedPaintRuns } from '../painting/paintCache';
import { paintRuns } from '../painting/paintRuns';
import type { ResolvedRun } from '../../runs/resolveRuns';
import { registerFixture, RUN_PLAIN, stubFetch } from '../testing/fontFixtures';

beforeEach(async () => {
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
  stubFetch();
  await registerFixture('inter', [{}]);
});

const OPTS = { maxWidth: Infinity, lineHeight: 1.2, align: 'left' as const };

describe('inkCellsOf', () => {
  it('joins neighbors into spans that ink the cells given and no others', () => {
    const ink = inkCellsOf([7, 2, 3, 3, 0, 4]);
    expect(ink).toEqual([[0, 1], [2, 5], [7, 8]]);
    expect([...Array(9).keys()].filter((i) => inksCell(ink, i))).toEqual([0, 2, 3, 4, 7]);
  });

  it('inks nothing given no cell, where a missing mask inks every one', () => {
    expect(inksCell(inkCellsOf([]), 0)).toBe(false);
    expect(inksCell(undefined, 5)).toBe(true);
  });
});

describe('painting some cells of a layout', () => {
  /** Every quad's place, whatever group it is in. */
  const quads = (runs: readonly ResolvedRun[], laid: ReturnType<typeof layoutRuns>, inkCells?: InkCells) =>
    paintRuns(laid, runs, { inkCells }).groups.flatMap((g) => g.quads.map((q) => `${q.x0} ${q.y0} ${q.u0}`)).sort();

  it('draws each glyph where the whole text has it, on wrapped, broken, and reordered lines', () => {
    const unregister = registerBidi(bidi);
    try {
      const runs = [RUN_PLAIN('AB AB '), { ...RUN_PLAIN('BA\nAB'), rotate: 20 }, RUN_PLAIN(' \u202eABB\u202c A')];
      const laid = layoutRuns(runs, { ...OPTS, maxWidth: 40 });
      expect(laid.lines.length).toBeGreaterThan(2);
      const count = laid.lines.reduce((n, line) => n + line.cells.length, 0);
      for (let step = 2; step < 6; step++) {
        const some = [...Array(count).keys()].filter((i) => (i * 7) % step === 0);
        const rest = [...Array(count).keys()].filter((i) => (i * 7) % step !== 0);
        const parts = [some, rest].flatMap((cells) => quads(runs, laid, inkCellsOf(cells)));
        expect(parts.sort()).toEqual(quads(runs, laid));
      }
    } finally {
      unregister();
    }
  });

  it('rules under inked cells only, one rule a stretch', () => {
    const runs = [{ ...RUN_PLAIN('ABABA'), underline: true }];
    const laid = layoutRuns(runs, OPTS);
    const [whole] = paintRuns(laid, runs).decorations;
    const { decorations } = paintRuns(laid, runs, { inkCells: [[0, 2], [4, 5]] });
    const at = (i: number) => laid.lines[0].cells[i].x;
    expect(decorations.map((d) => [d.x0, d.x1])).toEqual([[whole.x0, at(2)], [at(4), whole.x1]]);
    expect(new Set(decorations.map((d) => d.y0))).toEqual(new Set([whole.y0]));
  });

  it('is cached apart for each set of cells', () => {
    const runs = [RUN_PLAIN('AB')];
    const laid = cachedLayoutRuns(runs, OPTS);
    const count = (inkCells?: InkCells) => cachedPaintRuns(laid, runs, { inkCells }).groups.reduce((n, g) => n + g.quads.length, 0);
    const first: InkCells = [[0, 1]];
    expect([count(), count(first), count(), count([]), count(first), count([[0, 2]])]).toEqual([2, 1, 2, 0, 1, 2]);
    expect(cachedPaintRuns(laid, runs, { inkCells: [[0, 1]] })).toBe(cachedPaintRuns(laid, runs, { inkCells: first }));
  });
});

describe('inkedUnits', () => {
  it('counts a surrogate pair as one cell, split between runs or not, and a hard break as none', () => {
    const runs = [RUN_PLAIN('A\u{1F600}\nB'), RUN_PLAIN('\ud83d'), RUN_PLAIN('\ude00A')];
    expect(inkedUnits(runs, [[1, 2], [4, 5]])).toEqual([
      [false, true, true, true, false], [false], [false, true],
    ]);
  });
});
