import { describe, expect, it } from 'vitest';
import { keyframeHitAt } from './keyframeCurve';
import { keyframeLayerState } from './keyframeEdits';

// A 100×100 plot over t 0..1 and value 0..1: plot x = t * 100, plot y = 100 - value * 100.
const ctx = {
  toPlot: (p: { x: number; y: number }) => ({ x: p.x * 100, y: 100 - p.y * 100 }),
  modelRange: { xMin: 0, xMax: 1, yMin: 0, yMax: 1 },
  plotSize: { width: 100, height: 100 },
  kitSettings: undefined,
};

describe('keyframeHitAt — clip', () => {
  // Linear segments: (0,0)→(2,1) runs past the right side, (-1,0)→(1,1) past the left.
  const right = keyframeLayerState([{ t: 0, value: 0 }, { t: 2, value: 1 }]);
  const left = keyframeLayerState([{ t: -1, value: 0 }, { t: 1, value: 1 }]);

  it('takes no segment press beside the plot when clipped', () => {
    expect(keyframeHitAt(right, { x: 150, y: 25 }, ctx, true)).toBeNull();
    expect(keyframeHitAt(left, { x: -50, y: 75 }, ctx, true)).toBeNull();
  });

  it('takes the same presses when not clipped', () => {
    expect(keyframeHitAt(right, { x: 150, y: 25 }, ctx, false)).toEqual({ kind: 'segment', payload: { segment: 1 } });
    expect(keyframeHitAt(left, { x: -50, y: 75 }, ctx, false)).toEqual({ kind: 'segment', payload: { segment: 1 } });
  });

  it('still takes a clipped segment press inside the plot', () => {
    expect(keyframeHitAt(right, { x: 50, y: 75 }, ctx, true)).toEqual({ kind: 'segment', payload: { segment: 1 } });
  });
});
