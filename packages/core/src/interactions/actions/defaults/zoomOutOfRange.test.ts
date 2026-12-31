import { describe, expect, it } from 'vitest';
import { stubDeps } from '../testUtils';
import { createViewportZoomAction } from './viewportZoom';
import { createTouchZoomAction } from './touchZoom';
import { widenZoomClamp } from 'core/viewport/zoomAt';
import type { View } from 'core/viewport/view';
import type { ViewApi } from '../depTypes/depSchema';

/** A zoom gesture never moves against its direction: from a scale a fit left past a limit, a zoom toward that limit
 *  holds it, a zoom away rises from it without a jump, and a factor of 1 keeps it. */

const LIMITS = { min: 0.25, max: 4 };

function makeView(initial: View): ViewApi & { current: View } {
  const api = {
    current: initial,
    get() { return api.current; },
    set(v: View) { api.current = v; },
    hostSize: () => ({ width: 200, height: 100 }),
  };
  return api;
}

const at = (sx: number, sy = sx): View => ({ x: 10, y: 20, scale: { x: sx, y: sy } });

/** The view after one immediate zoom input from `from`. */
function zoomOnce(from: View, params: Record<string, unknown>, axis: 'both' | 'x' | 'y' = 'both'): View {
  const view = makeView(from);
  const action = createViewportZoomAction({ ...LIMITS, axis });
  if (action.invoker?.timing !== 'immediate') throw new Error('Expected immediate invoker');
  action.invoker.run({ view }, params);
  return view.current;
}

/** The view after a touch pinch from `from`, its spread going from 100 to `spread`. */
function pinch(from: View, spread: number, axis: 'both' | 'x' | 'y' = 'both'): View {
  const view = makeView(from);
  const action = createTouchZoomAction({ ...LIMITS, axis });
  if (action.invoker?.timing !== 'ongoing') throw new Error('Expected ongoing invoker');
  const base = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false } };
  const handle = action.invoker.start(
    { ...base, deps: stubDeps({ view }), multiTouch: { centroid: { x: 50, y: 50 }, spread: 100, rotation: 0 } },
    undefined,
  );
  handle.onMove?.({
    ...base,
    deps: {},
    multiTouch: {
      centroid: { x: 50, y: 50 }, spread, rotation: 0,
      pinch: { startSpread: 100, currentSpread: spread, centroid: { x: 50, y: 50 } },
    },
  });
  return view.current;
}

const OUT = {
  wheel: { kind: 'wheel', deltaY: 100, deltaX: 0, clientX: 50, clientY: 50 },
  pinchSample: { kind: 'pinch', scale: 0.8, clientX: 50, clientY: 50 },
  key: { kind: 'out' },
};
const IN = {
  wheel: { kind: 'wheel', deltaY: -100, deltaX: 0, clientX: 50, clientY: 50 },
  pinchSample: { kind: 'pinch', scale: 1.25, clientX: 50, clientY: 50 },
  key: { kind: 'in' },
};

describe('widenZoomClamp', () => {
  it('takes in the scale the view has, per axis and by magnitude', () => {
    expect(widenZoomClamp(LIMITS, at(0.1, -8))).toEqual({ min: { x: 0.1, y: 0.25 }, max: { x: 4, y: 8 } });
    expect(widenZoomClamp(LIMITS, at(1))).toEqual({ min: { x: 0.25, y: 0.25 }, max: { x: 4, y: 4 } });
  });

  it('widens nothing for a scale that is no magnitude', () => {
    expect(widenZoomClamp(LIMITS, at(0, Number.NaN))).toEqual({ min: { x: 0.25, y: 0.25 }, max: { x: 4, y: 4 } });
  });
});

describe.each(Object.keys(OUT) as (keyof typeof OUT)[])('a %s zoom', (input) => {
  it('holds a scale below the least when zooming out, and rises from it when zooming in', () => {
    expect(zoomOnce(at(0.1), OUT[input]).scale.x).toBeCloseTo(0.1, 10);
    const up = zoomOnce(at(0.1), IN[input]).scale.x;
    expect(up).toBeGreaterThan(0.1);
    expect(up).toBeLessThan(0.25);
  });

  it('holds a scale above the most when zooming in, and falls from it when zooming out', () => {
    expect(zoomOnce(at(6), IN[input]).scale.x).toBeCloseTo(6, 10);
    const down = zoomOnce(at(6), OUT[input]).scale.x;
    expect(down).toBeLessThan(6);
    expect(down).toBeGreaterThan(4);
  });

  it('keeps a y-up camera turned the way it was', () => {
    const next = zoomOnce(at(0.1, -0.1), OUT[input]);
    expect(next.scale).toEqual({ x: 0.1, y: -0.1 });
  });

  it('zooms the locked axis only, from where it was', () => {
    expect(zoomOnce(at(0.1, 0.1), OUT[input], 'x').scale).toEqual({ x: 0.1, y: 0.1 });
    const up = zoomOnce(at(0.1, 0.1), IN[input], 'x').scale;
    expect(up.x).toBeGreaterThan(0.1);
    expect(up.x).toBeLessThan(0.25);
    expect(up.y).toBe(0.1);
  });
});

describe('a touch pinch', () => {
  it('holds a scale below the least when the fingers close, and rises from it when they open', () => {
    expect(pinch(at(0.1), 80).scale.x).toBeCloseTo(0.1, 10);
    expect(pinch(at(0.1), 120).scale.x).toBeCloseTo(0.12, 10);
  });

  it('holds a scale above the most when the fingers open, and falls from it when they close', () => {
    expect(pinch(at(6), 120).scale.x).toBeCloseTo(6, 10);
    expect(pinch(at(6), 80).scale.x).toBeCloseTo(4.8, 10);
  });

  it('keeps the scale of a two-finger pan, a factor of 1', () => {
    expect(pinch(at(0.1, 6), 100).scale).toEqual({ x: 0.1, y: 6 });
  });

  it('keeps a y-up camera turned, and an axis-locked pinch on its axis', () => {
    expect(pinch(at(0.1, -0.1), 80).scale).toEqual({ x: 0.1, y: -0.1 });
    expect(pinch(at(0.1, 0.1), 120, 'x').scale.x).toBeCloseTo(0.12, 10);
    expect(pinch(at(0.1, 0.1), 120, 'x').scale.y).toBe(0.1);
  });
});
