import { describe, expect, it } from 'vitest';
import type { Keyframe } from '@weasel-js/animator';
import type { KitSettingsStore } from '@weasel-js/react';
import { keyframeHitAt, keyframeSegments } from './keyframeCurve';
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

describe('keyframeSegments — the curve that plays', () => {
  // An 800×100 plot over t 0..1 and value 0..1.
  const wide = {
    toPlot: (p: { x: number; y: number }) => ({ x: p.x * 800, y: 100 - p.y * 100 }),
    modelRange: { xMin: 0, xMax: 1, yMin: 0, yMax: 1 },
    plotSize: { width: 800, height: 100 },
    kitSettings: undefined,
  };
  /** No two neighbors more than a pixel apart on both axes: every jump draws as a riser. */
  const noRamp = (pts: readonly { x: number; y: number }[]): boolean =>
    pts.every((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) <= 1 || Math.abs(p.y - pts[i - 1].y) <= 1);
  const easeOf = (easing: Keyframe<number>['easing']): Keyframe<number>[] => [{ t: 0, value: 0 }, { t: 1, value: 1, easing }];

  it('draws a step at its end as a held value and a riser under a pixel wide', () => {
    const [pts] = keyframeSegments(null, easeOf({ steps: 1 }), wide);
    expect(noRamp(pts)).toBe(true);
    expect(pts[0]).toEqual({ x: 0, y: 100 });
    expect(pts.at(-1)).toEqual({ x: 800, y: 0 });
    expect(pts.at(-2)!.y).toBeCloseTo(100);
    expect(pts.at(-2)!.x).toBeGreaterThanOrEqual(799);
  });

  it('presses the held value near the jump, not a ramp before it', () => {
    const state = keyframeLayerState(easeOf({ steps: 1 }));
    expect(keyframeHitAt(state, { x: 790, y: 100 }, wide)).toEqual({ kind: 'segment', payload: { segment: 1 } });
    expect(keyframeHitAt(state, { x: 770, y: 60 }, wide)).toBeNull();
  });

  it('starts a jump-start step on its key, with a riser to the first step', () => {
    const keys: Keyframe<number>[] = [{ t: 0, value: 0 }, { t: 0.5, value: 1 }, { t: 1, value: 0, easing: { steps: 4, jump: 'start' } }];
    const [first, second] = keyframeSegments(null, keys, wide);
    expect(second[0]).toEqual(first.at(-1));
    expect(second[0]).toEqual({ x: 400, y: 0 });
    expect(second[1].x).toBeCloseTo(400);
    expect(second[1].y).toBeCloseTo(25);
    expect(noRamp(second)).toBe(true);
  });

  it('ends an easing that stops short of 1 on its key, with a riser, and the next segment starts there', () => {
    const keys: Keyframe<number>[] = [{ t: 0, value: 0 }, { t: 0.5, value: 1, easing: (u: number) => u * 0.8 }, { t: 1, value: 0 }];
    const [first, second] = keyframeSegments(null, keys, wide);
    expect(first.at(-1)).toEqual({ x: 400, y: 0 });
    expect(first.at(-2)!.x).toBeCloseTo(400);
    expect(first.at(-2)!.y).toBeCloseTo(20);
    expect(second[0]).toEqual({ x: 400, y: 0 });
  });

  it('draws every step of an easing with more steps than samples', () => {
    const [pts] = keyframeSegments(null, easeOf({ steps: 40 }), wide);
    expect(noRamp(pts)).toBe(true);
    const levels = new Set(pts.map((p) => Math.round(p.y * 1000) / 1000));
    expect(levels.size).toBe(41);
  });

  it('draws a segment between two keys at one time as a riser at that time', () => {
    const keys: Keyframe<number>[] = [{ t: 0, value: 0 }, { t: 0.5, value: 0 }, { t: 0.5, value: 1 }, { t: 1, value: 1 }];
    const [, riser] = keyframeSegments(null, keys, wide);
    expect(riser.every((p) => p.x === 400)).toBe(true);
    expect(riser[0]).toEqual({ x: 400, y: 100 });
    expect(riser.at(-1)).toEqual({ x: 400, y: 0 });
  });
});

describe('keyframeHitAt — what the clip leaves drawn', () => {
  it('takes no press on a clipped segment\'s continuation past the edge, only near its drawn part', () => {
    // A steep segment that leaves the plot's right edge high above it: (0, 100) to (102, -900).
    const steep = keyframeLayerState([{ t: 0, value: 0 }, { t: 1.02, value: 10 }]);
    expect(keyframeHitAt(steep, { x: 99, y: -899 }, ctx, true)).toBeNull();
    expect(keyframeHitAt(steep, { x: 99, y: -899 }, ctx, false)).not.toBeNull();
    // Within reach of the drawn end at the edge, a press just past the edge still takes it.
    expect(keyframeHitAt(steep, { x: 102, y: -880 }, ctx, true)).toEqual({ kind: 'segment', payload: { segment: 1 } });
  });

  it('takes a key a collapsed range draws at the middle', () => {
    const collapsed = { ...ctx, modelRange: { xMin: 2, xMax: 2, yMin: 0, yMax: 1 }, toPlot: (p: { x: number; y: number }) => ({ x: 50, y: 100 - p.y * 100 }) };
    const state = keyframeLayerState([{ t: 1, value: 0.5 }]);
    expect(keyframeHitAt(state, { x: 50, y: 50 }, collapsed, true)).toEqual({ kind: 'key', payload: { index: 0 } });
  });
});

describe('keyframeSegments — sampled in every pixel column of the plot', () => {
  const plot = (xRange: [number, number], yRange: [number, number], width: number, height: number) => ({
    toPlot: (p: { x: number; y: number }) => ({
      x: ((p.x - xRange[0]) / (xRange[1] - xRange[0])) * width,
      y: (1 - (p.y - yRange[0]) / (yRange[1] - yRange[0])) * height,
    }),
    modelRange: { xMin: xRange[0], xMax: xRange[1], yMin: yRange[0], yMax: yRange[1] },
    plotSize: { width, height },
    kitSettings: undefined,
  });
  const segment = { kind: 'segment', payload: { segment: 1 } };

  it('draws and takes a press on a peak between two level samples', () => {
    const peak = (u: number): number => (u < 0.02 ? u / 0.02 : u < 0.04 ? 2 - u / 0.02 : u < 0.0625 ? 0 : (u - 0.0625) / 0.9375);
    const keys: Keyframe<number>[] = [{ t: 0, value: 0 }, { t: 1, value: 1, easing: peak }];
    const ctx = plot([0, 1], [0, 1], 400, 300);
    const [pts] = keyframeSegments(null, keys, ctx);
    expect(Math.min(...pts.filter((p) => p.x < 20).map((p) => p.y))).toBeLessThan(40);
    expect(keyframeHitAt(keyframeLayerState(keys), { x: 8, y: 40 }, ctx)).toEqual(segment);
  });

  it('holds a value to a jump smaller than a pixel', () => {
    const [pts] = keyframeSegments(null, [{ t: 0, value: 0 }, { t: 1, value: 0.01, easing: { steps: 1 } }], plot([0, 1], [0, 2], 320, 100));
    expect(pts.at(-2)!.y).toBe(100);
    expect(pts.at(-2)!.x).toBeGreaterThan(318.9);
  });

  it('jumps between two keys at one time, as playback does, whatever the easing overshoots', () => {
    const over: Keyframe<number>[] = [{ t: 0.5, value: 0 }, { t: 0.5, value: 1, easing: { bezier: [0.3, 3, 0.7, 3] } }];
    const ctx = plot([0, 1], [0, 1], 100, 100);
    expect(keyframeSegments(null, over, ctx)).toEqual([[{ x: 50, y: 100 }, { x: 50, y: 0 }]]);
    expect(keyframeHitAt(keyframeLayerState(over), { x: 50, y: -20 }, ctx)).toBeNull();
  });

  it('plays the easing of a segment a collapsed range draws at one x', () => {
    const ctx = { ...plot([0, 1], [0, 1], 100, 100), toPlot: (p: { x: number; y: number }) => ({ x: 50, y: 100 - p.y * 100 }) };
    const [pts] = keyframeSegments(null, [{ t: 0, value: 0 }, { t: 1, value: 1, easing: (u) => u * (3 - 2 * u) }], ctx);
    expect(Math.min(...pts.map((p) => p.y))).toBeLessThan(-10);
  });

  it('keeps a clipped segment beyond the plot coarse, and bounds one inside by the plot width', () => {
    const ctx = plot([0.001, 0.002], [0.001, 0.002], 400, 300);
    const [outside] = keyframeSegments(null, [{ t: 0.5, value: 0.5 }, { t: 1, value: 1 }], ctx, true);
    expect(outside.length).toBeLessThan(20);
    const [across] = keyframeSegments(null, [{ t: 0, value: 0 }, { t: 1, value: 1 }], ctx, true);
    expect(across.length).toBeGreaterThan(400);
    expect(across.length).toBeLessThan(430);
    const inside = across.filter((p) => p.x > -1e-6 && p.x < 400 + 1e-6);
    expect(inside[0].x).toBeCloseTo(0);
    expect(inside.at(-1)!.x).toBeCloseTo(400);
  });

  it('takes a press on a clipped segment that only touches the edge of the plot', () => {
    const settings = { get: (id: string) => (id === 'targets.curveKeyHitPx' ? 2 : undefined) } as unknown as KitSettingsStore;
    const ctx = { ...plot([0, 1], [0, 1], 100, 100), kitSettings: settings };
    const state = keyframeLayerState([{ t: -1, value: 0 }, { t: 0, value: 0.5 }]);
    expect(keyframeHitAt(state, { x: 4, y: 50 }, ctx, true)).toEqual(segment);
  });
});
