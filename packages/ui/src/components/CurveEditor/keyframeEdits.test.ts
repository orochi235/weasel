import { describe, expect, it } from 'vitest';
import { activeBezier, applyKeyframeDrag, keyframeLayerState, nudgedBezier, nudgedKey, snappedTime, withHandleAt } from './keyframeEdits';

describe('keyframe bounds given high end first', () => {
  const state = keyframeLayerState([{ t: 0, value: 0 }, { t: 500, value: 5 }, { t: 1000, value: 10 }]);
  const range = { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 };

  it('hold a nudged key inside the pair as they do given low end first', () => {
    const moved = nudgedKey(state, 1, { dx: 1, dy: 1 }, range, { xClamp: [1000, 0], yClamp: [10, 0] })!;
    expect(moved.keys[moved.selectedKey]).toMatchObject({ t: 510, value: 5.1 });
  });
});

describe('a key nudged in value at a time it shares with another key', () => {
  it('keeps its place before that key', () => {
    const state = keyframeLayerState([{ t: 0, value: 0 }, { t: 500, value: 1 }, { t: 500, value: 2 }]);
    const moved = nudgedKey(state, 1, { dx: 0, dy: 1 }, { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 }, {})!;
    expect(moved.selectedKey).toBe(1);
    expect(moved.keys.map((k) => [k.t, k.value])).toEqual([[0, 0], [500, 1.1], [500, 2]]);
  });
});

describe('a drag whose key is gone', () => {
  const keys = [{ t: 0, value: 0 }, { t: 500, value: 5 }];

  it('inserts no key for a key drag past the end of the keys', () => {
    const state = { ...keyframeLayerState(keys), selectedKey: 1, drag: { kind: 'key' as const, index: 2, t: 800, value: 3 } };
    expect(applyKeyframeDrag(state)).toEqual({ keys, selectedKey: 1, selectedSegment: null });
  });

  it('writes no easing for a handle drag past the end of the keys', () => {
    const state = { ...keyframeLayerState(keys), drag: { kind: 'handle' as const, segment: 2, bezier: [0, 0, 1, 1] as const } };
    expect(applyKeyframeDrag(state).keys).toBe(keys);
  });
});

describe('a handle dragged on a segment between two keys at one time', () => {
  it('keeps its x fraction', () => {
    const bezier = [0.4, 0.1, 0.6, 0.9] as const;
    const state = {
      ...keyframeLayerState([{ t: 500, value: 0 }, { t: 500, value: 10, easing: { bezier } }]),
      selectedSegment: 1,
      drag: { kind: 'handle' as const, segment: 1, bezier },
    };
    const next = withHandleAt(state, 1, 0, bezier, { x: 100, y: 4 }, { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 });
    expect(next.drag).toEqual({ kind: 'handle', segment: 1, bezier: [0.4, 0.5, 0.6, 0.9] });
  });
});

describe('a handle dragged while the plot loses its span', () => {
  it('keeps the fraction the drag last gave the axis that collapsed', () => {
    const bezier = [0.25, 0.1, 0.6, 0.9] as const;
    const range = { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 };
    const pressed = {
      ...keyframeLayerState([{ t: 0, value: 0 }, { t: 1000, value: 10, easing: { bezier } }]),
      selectedSegment: 1,
      drag: { kind: 'handle' as const, segment: 1, bezier },
    };
    const across = withHandleAt(pressed, 1, 0, bezier, { x: 250, y: 0 }, range);
    const up = withHandleAt(across, 1, 0, bezier, { x: 0, y: 4 }, { ...range, xMax: 0 });
    expect(up.drag).toEqual({ kind: 'handle', segment: 1, bezier: [0.5, 0.5, 0.6, 0.9] });
    const flat = withHandleAt(up, 1, 0, bezier, { x: 500, y: 0 }, { ...range, yMax: 0 });
    expect(flat.drag).toEqual({ kind: 'handle', segment: 1, bezier: [0.75, 0.5, 0.6, 0.9] });
  });
});

describe('a key drag snapping inside xClamp', () => {
  it('measures the snap reach from the pointer, not from the bound it is held to', () => {
    expect(snappedTime(5, [24], 6, [20, 80])).toBe(20);
  });

  it('snaps to the reachable time where a nearer one lies past the bound', () => {
    expect(snappedTime(20, [19, 24], 6, [20, 80])).toBe(24);
  });
});

describe('a bezier easing with an x control outside 0..1', () => {
  const keys = [{ t: 0, value: 0 }, { t: 500, value: 5, easing: { bezier: [-0.2, 0.25, 0.8, 1] as const } }];
  const state = { ...keyframeLayerState(keys), selectedSegment: 1 };

  it('shows its handles where playback puts them', () => {
    expect(activeBezier(state)).toEqual([0, 0.25, 0.8, 1]);
  });

  it('commits nothing for a handle pressed and released in place', () => {
    const drag = { kind: 'handle' as const, segment: 1, bezier: activeBezier(state)! };
    expect(applyKeyframeDrag({ ...state, drag }).keys).toBe(keys);
  });

  it('moves a handle only up on an Up arrow', () => {
    const next = nudgedBezier(activeBezier(state)!, 0, { dx: 0, dy: 1 }, keys[0], keys[1], { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 });
    expect(next[0]).toBe(0);
    expect(next[1]).toBeCloseTo(0.26);
  });
});

describe('a handle nudged along an axis that draws nowhere', () => {
  const bezier = [0.4, 0.1, 0.6, 0.9] as const;
  const range = { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 };

  it('keeps its x between two keys at one time', () => {
    const next = nudgedBezier(bezier, 0, { dx: 1, dy: 0 }, { t: 500, value: 0 }, { t: 500, value: 5 }, range);
    expect(next).toEqual(bezier);
  });

  it('keeps its y between two keys of one value', () => {
    const next = nudgedBezier(bezier, 1, { dx: 0, dy: 1 }, { t: 0, value: 5 }, { t: 500, value: 5 }, range);
    expect(next).toEqual(bezier);
  });

  it('keeps an axis the plot gives no span', () => {
    const flat = { ...range, xMax: 0 };
    expect(nudgedBezier(bezier, 0, { dx: 1, dy: 0 }, { t: 0, value: 0 }, { t: 500, value: 5 }, flat)).toEqual(bezier);
  });

  it('records no edit for such a nudge', () => {
    const keys = [{ t: 500, value: 0 }, { t: 500, value: 5, easing: { bezier } }];
    const state = { ...keyframeLayerState(keys), selectedSegment: 1 };
    const next = nudgedBezier(activeBezier(state)!, 0, { dx: 1, dy: 0 }, keys[0], keys[1], range);
    expect(applyKeyframeDrag({ ...state, drag: { kind: 'handle', segment: 1, bezier: next } }).keys).toBe(keys);
  });
});
