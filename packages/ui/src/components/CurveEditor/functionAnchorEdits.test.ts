import { describe, expect, it } from 'vitest';
import { anchorRulesFor, pressOnCurve, withAnchorMoved, withAnchorNudged, withEmptyInsert } from './functionAnchorEdits';
import type { FunctionLayerState } from './functionLayerTypes';

const state = (xs: number[]): FunctionLayerState => ({ points: xs.map((x) => ({ x, y: 0.5 })), activeIndex: null });
const inverted = { xMin: 1, xMax: 0, yMin: 0, yMax: 1 };

describe('ordered anchors on an inverted x range', () => {
  const rules = anchorRulesFor({ constrain: 'function' });

  it('moves the first anchor between the range edge and its neighbor', () => {
    const next = withAnchorMoved(state([0.2, 0.5, 0.8]), 0, { x: 0.3, y: 0.5 }, inverted, rules);
    expect(next.points[0].x).toBeCloseTo(0.3);
  });

  it('keeps a sliver of x between a dragged anchor and its neighbor', () => {
    const next = withAnchorMoved(state([0.2, 0.5, 0.8]), 1, { x: 0.9, y: 0.5 }, inverted, rules);
    expect(next.points[1].x).toBeLessThan(0.8);
  });

  it('pins pinned-x endpoints to the low and high ends of x', () => {
    const pinned = anchorRulesFor({ constrain: 'function', endpoints: 'pinned-x' });
    expect(withAnchorMoved(state([0, 0.5, 1]), 0, { x: 0.4, y: 0.5 }, inverted, pinned).points[0].x).toBe(0);
    expect(withAnchorMoved(state([0, 0.5, 1]), 2, { x: 0.4, y: 0.5 }, inverted, pinned).points[2].x).toBe(1);
  });

  it('drags the neighbor a press right beside it would crowd', () => {
    const { index, next } = pressOnCurve(state([0.2, 0.5, 0.8]), 0, { x: 0.5001, y: 0.5 }, inverted, rules)!;
    expect(index).toBe(1);
    expect(next.points).toHaveLength(3);
  });
});

describe('an anchor added to a layer with an xClamp', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  const rules = anchorRulesFor({ xClamp: [0, 0.3] });

  it('lands inside the clamp when added by a click in empty space', () => {
    const next = withEmptyInsert(state([0, 0.3]), { x: 0.8, y: 0.5 }, range, rules);
    expect(next?.points.map((p) => p.x)).toEqual([0, 0.3, 0.3]);
  });

  it('lands inside the clamp when added by a press on the curve', () => {
    const { next } = pressOnCurve(state([0, 1]), 0, { x: 0.8, y: 0.5 }, range, rules)!;
    expect(next.points[1].x).toBe(0.3);
  });
});

describe('a locked anchor', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  const rules = anchorRulesFor({ constrain: 'function' });
  const locked: FunctionLayerState = { points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5, locked: true }, { x: 1, y: 1 }], activeIndex: null };

  it('is not taken by a press on the curve right beside it', () => {
    expect(pressOnCurve(locked, 0, { x: 0.4999, y: 0.5 }, range, rules)).toBeNull();
  });

  it('holds still when dragged', () => {
    expect(withAnchorMoved(locked, 1, { x: 0.7, y: 0.9 }, range, rules)).toBe(locked);
  });
});

describe('the gap a strict layer with an xClamp keeps', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  const rules = anchorRulesFor({ constrain: 'function', xClamp: [0, 0.1] });

  it('lets a press on the curve insert as close to a neighbor as a drag may bring an anchor', () => {
    const { index, next } = pressOnCurve(state([0, 0.05, 0.1]), 1, { x: 0.0515, y: 0.5 }, range, rules)!;
    expect(index).toBe(2);
    expect(next.points).toHaveLength(4);
  });
});

describe('an anchor added by a press on an ordered curve', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };

  it.each(['1d', 'function'] as const)('stays inside its segment\'s x span (%s)', (kind) => {
    const rules = anchorRulesFor(kind === '1d' ? { domain: '1d' } : { constrain: 'function' });
    const { index, next } = pressOnCurve(state([0, 0.5, 0.52, 1]), 1, { x: 0.4875, y: 0.5 }, range, rules)!;
    const xs = next.points.map((p) => p.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(next.points[index].x).toBeGreaterThanOrEqual(0.5);
  });
});

describe('an anchor added by a click in empty space on a strict layer', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  const rules = anchorRulesFor({ constrain: 'function' });

  it('keeps off the x of the anchor it was clicked above', () => {
    const next = withEmptyInsert(state([0, 0.5, 1]), { x: 0.5, y: 0.9 }, range, rules)!;
    const xs = next.points.map((p) => p.x);
    expect(xs).toHaveLength(4);
    expect(xs[2]).toBeGreaterThan(0.5);
    expect(xs[2]).toBeLessThan(xs[3]);
  });

  it('is not added past an anchor already at the end of the range', () => {
    expect(withEmptyInsert(state([0, 1]), { x: 1.2, y: 0.9 }, range, rules)).toBeNull();
  });
});

describe('an ordered anchor between neighbors closer than two gaps', () => {
  const rules = anchorRulesFor({ constrain: 'function' });
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };

  it.each([0, 0.4, 0.5, 0.6, 1])('stays between them, dragged to x %s', (x) => {
    const next = withAnchorMoved(state([0, 0.5, 0.5, 0.5, 1]), 2, { x, y: 0.5 }, range, rules);
    expect(next.points[2].x).toBe(0.5);
  });

  it('moves within the room it has', () => {
    const next = withAnchorMoved(state([0, 0.5, 0.5005, 0.5008, 1]), 2, { x: 1, y: 0.5 }, range, rules);
    expect(next.points[2].x).toBeGreaterThanOrEqual(0.5);
    expect(next.points[2].x).toBeLessThanOrEqual(0.5008);
  });
});

describe('a strict layer whose xClamp sets only a lower bound', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  const rules = anchorRulesFor({ constrain: 'function', xClamp: [0, Infinity] });

  it('adds a point by a click in empty space between two anchors', () => {
    expect(withEmptyInsert(state([0, 1]), { x: 0.5, y: 0.5 }, range, rules)?.points).toHaveLength(3);
  });

  it('adds a point by a press on the curve between two anchors', () => {
    expect(pressOnCurve(state([0, 1]), 0, { x: 0.5, y: 0.5 }, range, rules)?.index).toBe(1);
  });

  it('moves an interior anchor only in y on a vertical arrow', () => {
    const next = withAnchorNudged(state([0, 0.5, 1]), 1, { dx: 0, dy: -1 }, range, rules)!;
    expect(next.points[1].x).toBe(0.5);
    expect(next.points[1].y).toBeCloseTo(0.51);
  });
});

describe('a strict layer whose xClamp runs past the plot', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  const rules = anchorRulesFor({ constrain: 'function', xClamp: [0.4, 2] });

  it('adds no point by a click at the plot\'s edge above an anchor already there', () => {
    expect(withEmptyInsert(state([0.5, 1]), { x: 1, y: 0.9 }, range, rules)).toBeNull();
  });
});

describe('an ordered anchor whose neighbor sits just past the plot', () => {
  const range = { xMin: 0.81, xMax: 1.2, yMin: 0, yMax: 1 };

  it('keeps its x order when dragged at the plot\'s edge', () => {
    const rules = anchorRulesFor({ domain: '1d' });
    const next = withAnchorMoved(state([0.8, 0.805, 1.2]), 0, { x: 0.81, y: 0.7 }, range, rules);
    expect(next.points[0]).toEqual({ x: 0.8, y: 0.7 });
  });
});

describe('a pinned-both endpoint outside the plot', () => {
  it('holds both coordinates when dragged', () => {
    const pinned = state([0, 0.5, 1]);
    const rules = anchorRulesFor({ endpoints: 'pinned-both' });
    expect(withAnchorMoved(pinned, 0, { x: 0.3, y: 0.9 }, { xMin: 0.1, xMax: 1, yMin: 0, yMax: 1 }, rules)).toBe(pinned);
  });
});

describe('a press on an ordered segment lying wholly outside the xClamp', () => {
  it('adds no anchor', () => {
    const rules = anchorRulesFor({ domain: '1d', xClamp: [0, 0.3] });
    expect(pressOnCurve(state([0.5, 1]), 0, { x: 0.75, y: 0.5 }, { xMin: 0, xMax: 1, yMin: 0, yMax: 1 }, rules)).toBeNull();
  });
});

describe('a press on a strict curve a gap and a half from an anchor', () => {
  it('adds an anchor there, as a click in empty space would', () => {
    const rules = anchorRulesFor({ constrain: 'function' });
    const { index, next } = pressOnCurve(state([0, 1]), 0, { x: 0.0015, y: 0.5 }, { xMin: 0, xMax: 1, yMin: 0, yMax: 1 }, rules)!;
    expect(index).toBe(1);
    expect(next.points[1].x).toBe(0.0015);
  });
});

describe('a vertical arrow on a strict anchor between close neighbors', () => {
  it('leaves its x where it was', () => {
    const rules = anchorRulesFor({ constrain: 'function' });
    const next = withAnchorNudged(state([0.5, 0.5002, 0.501]), 1, { dx: 0, dy: -1 }, { xMin: 0, xMax: 1, yMin: 0, yMax: 1 }, rules)!;
    expect(next.points[1].x).toBe(0.5002);
  });
});

describe('a layer whose xClamp the plot is panned clear of', () => {
  const ranges = { plain: { xMin: 0, xMax: 1, yMin: 0, yMax: 1 }, inverted };
  const modes = { unordered: {}, ordered: { constrain: 'function' as const } };
  for (const [rangeName, range] of Object.entries(ranges)) {
    for (const [modeName, opts] of Object.entries(modes)) {
      describe(`${modeName}, on a ${rangeName} x axis`, () => {
        const rules = anchorRulesFor({ ...opts, xClamp: [2, 3] });

        it('keeps a dragged anchor\'s x and moves its y', () => {
          const next = withAnchorMoved(state([0.2, 0.5, 0.8]), 1, { x: 0.6, y: 0.7 }, range, rules);
          expect(next.points[1]).toEqual({ x: 0.5, y: 0.7 });
        });

        it('takes no sideways arrow, and steps in y', () => {
          expect(withAnchorNudged(state([0.2, 0.5, 0.8]), 1, { dx: 1, dy: 0 }, range, rules)).toBeNull();
          expect(withAnchorNudged(state([0.2, 0.5, 0.8]), 1, { dx: 0, dy: -1 }, range, rules)?.points[1].x).toBe(0.5);
        });

        it('adds no anchor for a click in empty space', () => {
          expect(withEmptyInsert(state([0.2, 0.8]), { x: 0.5, y: 0.5 }, range, rules)).toBeNull();
          expect(withEmptyInsert(state([]), { x: 0.5, y: 0.5 }, range, rules)).toBeNull();
        });

        it('takes no press on the curve', () => {
          expect(pressOnCurve(state([0.2, 0.8]), 0, { x: 0.5, y: 0.5 }, range, rules)).toBeNull();
        });
      });
    }
  }
});

describe('a pinned-x endpoint dragged', () => {
  const pinned = (xClamp?: readonly [number, number]) => anchorRulesFor({ constrain: 'function', endpoints: 'pinned-x', xClamp });

  it('keeps its x outside the plot window, so it never crosses its neighbor', () => {
    const range = { xMin: 0.4, xMax: 1, yMin: 0, yMax: 1 };
    const next = withAnchorMoved(state([0.39, 0.395, 1]), 0, { x: 0.45, y: 0.8 }, range, pinned([0.39, 1]));
    expect(next.points.map((p) => p.x)).toEqual([0.39, 0.395, 1]);
    expect(next.points[0].y).toBe(0.8);
  });

  it('keeps its x on a panned plot with no xClamp', () => {
    const range = { xMin: 0.2, xMax: 0.9, yMin: 0, yMax: 1 };
    const next = withAnchorMoved(state([0, 0.5, 1]), 2, { x: 0.6, y: 0.8 }, range, pinned());
    expect(next.points[2]).toEqual({ x: 1, y: 0.8 });
  });
});

describe('an anchor added at an existing anchor\'s x with no gap to keep', () => {
  const range = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };

  it('is refused on a strict layer whose xClamp has no width', () => {
    const rules = anchorRulesFor({ constrain: 'function', xClamp: [0.5, 0.5] });
    const first = withEmptyInsert({ points: [], activeIndex: null }, { x: 0.7, y: 0.2 }, range, rules)!;
    expect(first.points).toEqual([{ x: 0.5, y: 0.2 }]);
    expect(withEmptyInsert(first, { x: 0.3, y: 0.8 }, range, rules)).toBeNull();
  });

  it('grabs the endpoint a 1d curve press clamps onto, rather than adding one on top of it', () => {
    const rules = anchorRulesFor({ domain: '1d' });
    const steep: FunctionLayerState = { points: [{ x: 0.5, y: 0.1 }, { x: 0.6, y: 0.9 }], activeIndex: null };
    const pressed = pressOnCurve(steep, 0, { x: 0.49, y: 0.5 }, range, rules)!;
    expect(pressed.index).toBe(0);
    expect(pressed.next.points).toBe(steep.points);
  });

  it('is refused where that 1d endpoint may not move', () => {
    const rules = anchorRulesFor({ domain: '1d', endpoints: 'pinned-both' });
    const steep: FunctionLayerState = { points: [{ x: 0.5, y: 0.1 }, { x: 0.6, y: 0.9 }], activeIndex: null };
    expect(pressOnCurve(steep, 0, { x: 0.49, y: 0.5 }, range, rules)).toBeNull();
  });
});

it.each([false, true])('maintains descending order for pointer and keyboard edits (strict: %s)', (strict) => {
  const rules = anchorRulesFor({ domain: '1d', constrain: strict ? 'function' : 'none', endpoints: 'pinned-x', xClamp: [0.2, 0.8] });
  const descending = state([1, 0.5, 0]);
  const inserted = { x: 0.75, y: 0.5 };
  expect(withAnchorMoved(descending, 1, inserted, inverted, rules).points[1]).toEqual(inserted);
  expect(withAnchorNudged(descending, 1, { dx: -1, dy: 0 }, inverted, rules)?.points[1].x).toBeGreaterThan(0.5);
  expect(pressOnCurve(descending, 0, inserted, inverted, rules)?.next.points.map((p) => p.x)).toEqual([1, 0.75, 0.5, 0]);
  expect(withEmptyInsert(descending, inserted, inverted, rules)?.points.map((p) => p.x)).toEqual([1, 0.75, 0.5, 0]);
});

it('keeps strict anchors apart when their configured gap is zero', () => {
  const rules = anchorRulesFor({ constrain: 'function', xClamp: [0.5, 0.5] });
  const first = withAnchorMoved(state([0, 0.4, 0.6, 1]), 1, { x: 0.5, y: 0.6 }, inverted, rules);
  const next = withAnchorMoved(first, 2, { x: 0.5, y: 0.7 }, inverted, rules);
  expect(next.points.map((p) => p.x)).toEqual([0, 0.5, 0.6, 1]);
});

it('never sends an arrow nudge backward to reach its new bounds', () => {
  const rules = anchorRulesFor({ xClamp: [0.5, 1] });
  const before = state([0.4]);
  expect(withAnchorNudged(before, 0, { dx: 1, dy: 0 }, inverted, rules)).toBeNull();
  expect(withAnchorNudged(before, 0, { dx: -1, dy: 0 }, inverted, rules)?.points[0].x).toBeGreaterThan(0.4);
});
