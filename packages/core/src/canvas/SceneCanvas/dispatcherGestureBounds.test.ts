/**
 * Tests for the dispatcher-side inputs to `CanvasHelpers.getGestureBounds()`.
 * Uses the same fake-dispatcher shape as `useDispatcherOverlayLayer.test.tsx`.
 */
import { describe, it, expect } from 'vitest';
import type { Dispatcher } from '@weasel-js/routing';
import type { OngoingHandle, OngoingOverlay } from '@weasel-js/routing';
import {
  createGestureSource,
  dispatcherGestureIds,
  dispatcherInsertBounds,
} from './dispatcherGestureBounds';

import { previewPoseIn } from '../previews/previewLookup';

function makeDispatcher(
  handles: OngoingHandle[],
  extra?: Partial<Pick<Dispatcher, 'subscribe' | 'getVersion'>>,
): Dispatcher {
  const map = new Map<string, OngoingHandle>(handles.map((h, i) => [`gid-${i}`, h]));
  return {
    handleInput: () => 'unhandled',
    resolveOnly: () => null,
    resolveAll: () => [],
    explain: () => { throw new Error('explain is not stubbed'); },
    cancelAll: () => {},
    inFlightCursor: () => null,
    inFlight: () => map,
    subscribe: () => () => {},
    getVersion: () => 0,
    getActiveAction: () => ({ kind: null, id: null }),
    beginUiOngoing: () => null,
    ...extra,
  };
}

const insertOverlay = (
  bounds: { x: number; y: number; width: number; height: number },
  shape: Extract<OngoingOverlay, { kind: 'insertPreview' }>['shape'] = 'rect',
): OngoingHandle => ({
  overlay: (): OngoingOverlay => ({ kind: 'insertPreview', shape, bounds, extras: {} }),
});

describe('dispatcherGestureIds', () => {
  it('returns [] with no dispatcher', () => {
    expect(dispatcherGestureIds(null)).toEqual([]);
    expect(dispatcherGestureIds(undefined)).toEqual([]);
  });

  it('returns [] when nothing is in flight', () => {
    expect(dispatcherGestureIds(makeDispatcher([]))).toEqual([]);
  });

  it('collects previewIds from every in-flight handle', () => {
    const d = makeDispatcher([
      { previewIds: () => ['a', 'b'] },
      { previewIds: () => ['c'] },
    ]);
    expect(dispatcherGestureIds(d).sort()).toEqual(['a', 'b', 'c']);
  });

  it('includes handles that opt out of source-hiding (clone ghosts)', () => {
    // previewIdsExtra filters these out — gesture bounds must not.
    const d = makeDispatcher([{ previewHidesSource: false, previewIds: () => ['clone-src'] }]);
    expect(dispatcherGestureIds(d)).toEqual(['clone-src']);
  });

  it('skips handles with no previewIds at all', () => {
    const d = makeDispatcher([{ onMove: () => {} }, { previewIds: () => null }]);
    expect(dispatcherGestureIds(d)).toEqual([]);
  });
});

describe('dispatcherInsertBounds', () => {
  it('returns [] with no dispatcher and when nothing is in flight', () => {
    expect(dispatcherInsertBounds(null)).toEqual([]);
    expect(dispatcherInsertBounds(makeDispatcher([]))).toEqual([]);
  });

  it('reports the AABB of an insertPreview overlay', () => {
    const d = makeDispatcher([insertOverlay({ x: 10, y: 20, width: 30, height: 40 })]);
    expect(dispatcherInsertBounds(d)).toEqual([{ x: 10, y: 20, width: 30, height: 40 }]);
  });

  it('reports the box of each copy the insert will also be drawn under', () => {
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'insertPreview', shape: 'rect', bounds: { x: 0, y: 0, width: 10, height: 10 }, extras: {},
        copyLevels: [[[1, 0, 0, 1, 100, 0], [2, 0, 0, 2, 0, 50]]],
      }),
    };
    expect(dispatcherInsertBounds(makeDispatcher([handle]))).toEqual([
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 100, y: 0, width: 10, height: 10 },
      { x: 0, y: 50, width: 20, height: 20 },
    ]);
  });

  it('reports one entry per in-flight insert', () => {
    const d = makeDispatcher([
      insertOverlay({ x: 0, y: 0, width: 5, height: 5 }),
      insertOverlay({ x: 100, y: 0, width: 5, height: 5 }),
    ]);
    expect(dispatcherInsertBounds(d)).toHaveLength(2);
  });

  it('ignores marquee overlays — a selection sweep proposes no content', () => {
    const marquee: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'marquee',
        start: { x: 0, y: 0 },
        current: { x: 500, y: 500 },
        shiftHeld: false,
      }),
    };
    expect(dispatcherInsertBounds(makeDispatcher([marquee]))).toEqual([]);
  });

  it('ignores lasso and polyline overlays', () => {
    const lasso: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'lasso',
        vertices: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }],
        current: { x: 9, y: 9 },
        shiftHeld: false,
      }),
    };
    const polyline: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'polyline',
        points: [{ x: 0, y: 0 }, { x: 40, y: 40 }],
        role: 'cut',
      }),
    };
    expect(dispatcherInsertBounds(makeDispatcher([lasso, polyline]))).toEqual([]);
  });

  it('skips a zero-area preview (pointerdown before the first move)', () => {
    const d = makeDispatcher([insertOverlay({ x: 7, y: 7, width: 0, height: 0 })]);
    expect(dispatcherInsertBounds(d)).toEqual([]);
  });

  it('reports a pencil preview only once it has the two samples the overlay layer draws', () => {
    const pencil = (samples: { x: number; y: number }[]) => makeDispatcher([{
      overlay: (): OngoingOverlay => ({ kind: 'insertPreview', shape: 'pencil', bounds: { x: 0, y: 0, width: 20, height: 20 }, extras: { samples } }),
    }]);
    expect(dispatcherInsertBounds(pencil([]))).toEqual([]);
    expect(dispatcherInsertBounds(pencil([{ x: 7, y: 7 }]))).toEqual([]);
    expect(dispatcherInsertBounds(pencil([{ x: 7, y: 7 }, { x: 7, y: 7 }]))).toEqual([{ x: 7, y: 7, width: 0, height: 0 }]);
  });

  it('ignores handles with no overlay', () => {
    expect(dispatcherInsertBounds(makeDispatcher([{ previewIds: () => ['a'] }]))).toEqual([]);
  });
});

it('bounds a rotated copy of a diagonal insert by its drawn line', () => {
  const c = Math.SQRT1_2;
  const handle: OngoingHandle = {
    overlay: () => ({
      kind: 'insertPreview', shape: 'line', bounds: { x: 0, y: 0, width: 10, height: 10 },
      extras: { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } },
      copyLevels: [[[c, c, -c, c, 30, 0]]],
    }),
  };
  const [, copy] = dispatcherInsertBounds(makeDispatcher([handle]));
  expect(copy?.x).toBeCloseTo(30);
  expect(copy?.width).toBeCloseTo(0);
  expect(copy?.height).toBeCloseTo(10 * Math.SQRT2);
});

describe('createGestureSource', () => {
  it('reads the dispatcher through the getter, so a later instance still counts', () => {
    let dispatcher: Dispatcher | null = null;
    const source = createGestureSource(() => dispatcher);
    // Before the dispatcher exists: empty answers, never a throw.
    expect([...(source.ids() ?? [])]).toEqual([]);
    expect([...(source.bounds() ?? [])]).toEqual([]);

    dispatcher = makeDispatcher([
      { previewIds: () => ['a'] },
      insertOverlay({ x: 0, y: 0, width: 4, height: 4 }),
    ]);
    expect([...(source.ids() ?? [])]).toEqual(['a']);
    expect([...(source.bounds() ?? [])]).toEqual([{ x: 0, y: 0, width: 4, height: 4 }]);
  });

  it.each([null, undefined])('advances the empty version when a dispatcher replaces %s', (empty) => {
    let dispatcher: Dispatcher | null | undefined = empty;
    const source = createGestureSource(() => dispatcher);
    expect(source.getVersion()).toBe(0);
    dispatcher = makeDispatcher([]);
    expect(source.getVersion()).toBe(1);
  });

  it('forwards subscribe + getVersion to the dispatcher', () => {
    const subscribers = new Set<() => void>();
    let version = 3;
    const dispatcher = makeDispatcher([], {
      subscribe: (fn) => { subscribers.add(fn); return () => { subscribers.delete(fn); }; },
      getVersion: () => version,
    });
    const source = createGestureSource(() => dispatcher);

    let fired = 0;
    const unsubscribe = source.subscribe(() => { fired++; });
    expect(source.getVersion()).toBe(3);

    version = 4;
    for (const fn of subscribers) fn();
    expect(fired).toBe(1);
    expect(source.getVersion()).toBe(4);

    unsubscribe();
    for (const fn of subscribers) fn();
    expect(fired).toBe(1);
  });

  it('moves a kept subscription to the dispatcher the getter answers with now, its version still stepping forward', () => {
    const hub = () => {
      const subscribers = new Set<() => void>();
      const d = makeDispatcher([], { subscribe: (fn) => { subscribers.add(fn); return () => { subscribers.delete(fn); }; }, getVersion: () => 7 });
      return { d, fire: () => { for (const fn of [...subscribers]) fn(); } };
    };
    const a = hub();
    const b = hub();
    let dispatcher = a.d;
    const source = createGestureSource(() => dispatcher);
    let fired = 0;
    source.subscribe(() => { fired++; });
    const before = source.getVersion();
    dispatcher = b.d;
    expect(source.getVersion()).toBeGreaterThan(before);
    b.fire();
    expect(fired).toBe(1);
    a.fire();
    expect(fired).toBe(1);
  });

  it('with no dispatcher: a real but never-firing subscription and version 0', () => {
    const source = createGestureSource(() => null);
    let fired = 0;
    const unsubscribe = source.subscribe(() => { fired++; });
    expect(typeof unsubscribe).toBe('function');
    expect(() => unsubscribe()).not.toThrow();
    expect(fired).toBe(0);
    expect(source.getVersion()).toBe(0);
  });
});

it('reads mutable preview ownership anew for each lookup', () => {
  const ids = ['a'];
  const pose = { x: 4 };
  const handles = [{ previewIds: () => ids, previewPose: () => pose }];
  expect(previewPoseIn(handles, 'a')).toBe(pose);
  ids[0] = 'b';
  expect(previewPoseIn(handles, 'a')).toBeNull();
  expect(previewPoseIn(handles, 'b')).toBe(pose);
});
