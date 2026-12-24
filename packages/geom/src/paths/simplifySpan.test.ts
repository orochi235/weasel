import { describe, expect, it } from 'vitest';
import type { PenAnchor } from './anchors';
import { simplifyAnchorsAt } from './simplifyAnchors';
import { simplifySpan, simplifySubpath } from './simplifyPath';

const ROUND = { shape: 'round' as const, radius: 3 };

describe('simplifySpan and simplifyAnchorsAt', () => {
  it("keeps a run's last anchor when every anchor of the run sits on one point", () => {
    const set = {
      anchors: [[{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5, inHandle: { x: 5, y: 5 } }, { x: 9, y: 0 }] as PenAnchor[]],
      closed: [false],
    };
    simplifyAnchorsAt(set, [1, 2, 3], 0.5);
    const sub = set.anchors[0];
    expect(sub[0]).toEqual({ x: 0, y: 0 });
    expect(sub[sub.length - 1]).toEqual({ x: 9, y: 0 });
    // The run thins to its two ends.
    expect(sub.slice(1, -1).map(({ x, y }) => ({ x, y }))).toEqual([{ x: 5, y: 5 }, { x: 5, y: 5 }]);
  });

  it("gives the run's end its own corner, not a coincident anchor's before it", () => {
    const sub: PenAnchor[] = [
      { x: 0, y: 0 }, { x: 5, y: 1 }, { x: 10, y: 0, corner: ROUND }, { x: 10, y: 0, outHandle: { x: 14, y: 2 } },
    ];
    const out = simplifySpan(sub, false, 0, 3, 0.5);
    const end = out[out.length - 1];
    expect(end.corner).toBeUndefined();
    expect(end.outHandle).toEqual({ x: 14, y: 2 });
  });
});

describe('simplifySubpath', () => {
  it('keeps an anchor with a corner shape cut on a shallow bend', () => {
    const sub: PenAnchor[] = [{ x: 0, y: 0 }, { x: 10, y: 0, corner: ROUND }, { x: 20, y: 1 }];
    const out = simplifySubpath(sub, false, 1);
    expect(out).toHaveLength(3);
    expect(out[1]).toMatchObject({ x: 10, y: 0, corner: ROUND });
  });

  it('closes on the first anchor when the last run collapses to one point', () => {
    // A square whose last anchor repeats the first.
    const sub: PenAnchor[] = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 0, y: 0 }];
    const out = simplifySubpath(sub, true, 0.5);
    expect(out).toHaveLength(4);
    expect(out.filter((a) => a.x === 0 && a.y === 0)).toHaveLength(1);
  });
});

it('carries a corner spec across an interior coincident stop', () => {
  const sub: PenAnchor[] = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 0, corner: ROUND }, { x: 10, y: 10 }];
  for (const result of [simplifySpan(sub, false, 0, 3, 0.5), simplifySubpath(sub, false, 0.5)]) {
    expect(result.find((a) => a.x === 10 && a.y === 0)?.corner).toEqual(ROUND);
  }
});

it('carries a corner spec from a skipped closing stop onto the seam', () => {
  const sub: PenAnchor[] = [
    { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 0, corner: ROUND },
  ];
  expect(simplifySubpath(sub, true, 0.5)[0].corner).toEqual(ROUND);
});

it('keeps a collinear anchor holding a corner shape picked before its radius', () => {
  const zero = { shape: 'round' as const, radius: 0 };
  const sub: PenAnchor[] = [{ x: 0, y: 0 }, { x: 10, y: 0, corner: zero }, { x: 20, y: 0 }];
  for (const result of [simplifySpan(sub, false, 0, 2, 0.5), simplifySubpath(sub, false, 0.5)]) {
    expect(result).toHaveLength(3);
    expect(result[1]).toMatchObject({ x: 10, y: 0, corner: zero });
  }
});

it('folds a straight run through a repeated point into one segment', () => {
  const sub: PenAnchor[] = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }];
  expect(simplifySubpath(sub, false, 0.5)).toEqual([{ x: 0, y: 0 }, { x: 20, y: 0 }]);
  expect(simplifySpan(sub, false, 0, 3, 0.5)).toEqual([{ x: 0, y: 0 }, { x: 20, y: 0 }]);
});

it("never gives a span's first anchor the corner of a repeated anchor inside the span", () => {
  const sub: PenAnchor[] = [{ x: 0, y: -20 }, { x: 0, y: 0 }, { x: 0, y: 0, corner: ROUND }, { x: 10, y: 0 }, { x: 20, y: 0 }];
  const out = simplifySpan(sub, false, 1, 4, 0.01);
  expect(out[0]).toEqual({ x: 0, y: 0 });
  expect(out.every((a) => !a.corner)).toBe(true);
});
