import { ZOOM_FLOOR } from '@weasel-js/core';
import { createCamera } from '@weasel-js/kernel3d';
import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { openLabStore } from './openLabStore';
import { createLabStore } from './store';
import { as2DView, as3DView, DEFAULT_VIEW, normalize2DView, withZoom } from './view';

interface ArbitraryTrialView {
  yaw: number;
  pitch: number;
  distance: number;
}

const orbit: ArbitraryTrialView = { yaw: 1.1, pitch: 0.3, distance: 9 };

describe('as2DView', () => {
  it('accepts the 2D shape', () => {
    expect(as2DView({ zoom: 2, pan: { x: 1, y: 3 } })).toEqual({ zoom: 2, pan: { x: 1, y: 3 } });
  });

  it('copies rather than aliasing, so a caller cannot mutate the record', () => {
    const source = { zoom: 2, pan: { x: 1, y: 3 } };
    const out = as2DView(source);
    expect(out).not.toBe(source);
    expect(out?.pan).not.toBe(source.pan);
  });

  it('rejects an orbit view', () => {
    expect(as2DView(orbit)).toBeNull();
  });

  it('rejects a partial 2D view rather than filling in a default', () => {
    expect(as2DView({ zoom: 2 })).toBeNull();
    expect(as2DView({ zoom: 2, pan: { x: 1 } })).toBeNull();
  });

  it('rejects things that are not objects', () => {
    expect(as2DView(null)).toBeNull();
    expect(as2DView(undefined)).toBeNull();
    expect(as2DView(4)).toBeNull();
  });
});

describe('a trial view labkit does not interpret', () => {
  it('stores and returns a view shape that is not zoom/pan', () => {
    const store = createLabStore();
    store.getState().addTrial({
      id: 'w1',
      instrumentName: 'gem',
      config: {},
      state: {},
      view: DEFAULT_VIEW,
    });

    store.getState().updateTrialView('w1', orbit);

    expect(store.getState().trials[0]?.view as ArbitraryTrialView).toEqual(orbit);
  });

  it('round-trips that view through persistence', async () => {
    const backing = new Map<string, unknown>();
    const seed = await openLabStore({
      storageKey: 'view-b',
      storage: createMemoryAdapter(backing),
    });
    seed.store.getState().addTrial({
      id: 'w1',
      instrumentName: 'gem',
      config: {},
      state: {},
      view: orbit,
    });
    await seed.close();

    const hydrated = await openLabStore({
      storageKey: 'view-b',
      storage: createMemoryAdapter(backing),
    });
    expect(hydrated.store.getState().trials[0]?.view as ArbitraryTrialView).toEqual(orbit);
  });
});

describe('an unchanged write costs no new record', () => {
  it('returns the same trial object when setState returns its input', () => {
    const store = createLabStore();
    store.getState().addTrial({
      id: 'w1',
      instrumentName: 'gem',
      config: {},
      state: { n: 1 },
      view: DEFAULT_VIEW,
    });
    const before = store.getState().trials[0];

    store.getState().updateTrialState('w1', (prev: unknown) => prev);

    // A trial re-renders on record identity, so allocating here would turn the
    // standard React bail-out into a render loop.
    expect(store.getState().trials[0]).toBe(before);
  });

  it('still replaces the record when the state actually changes', () => {
    const store = createLabStore();
    store.getState().addTrial({
      id: 'w1',
      instrumentName: 'gem',
      config: {},
      state: { n: 1 },
      view: DEFAULT_VIEW,
    });
    const before = store.getState().trials[0];

    store.getState().updateTrialState('w1', { n: 2 });

    expect(store.getState().trials[0]).not.toBe(before);
  });

  it('returns the same trial object when the view is written unchanged', () => {
    const store = createLabStore();
    store.getState().addTrial({
      id: 'w1',
      instrumentName: 'gem',
      config: {},
      state: {},
      view: orbit,
    });
    const before = store.getState().trials[0];

    store.getState().updateTrialView('w1', orbit);

    expect(store.getState().trials[0]).toBe(before);
  });
});

describe('2D view zoom invariant', () => {
  it('reads a stored zoom of 0 back as the floor', () => {
    expect(as2DView({ zoom: 0, pan: { x: 1, y: 2 } })).toEqual({
      zoom: ZOOM_FLOOR,
      pan: { x: 1, y: 2 },
    });
  });

  it('normalizes a NaN zoom and a non-finite pan', () => {
    expect(normalize2DView({ zoom: Number.NaN, pan: { x: Infinity, y: 3 } })).toEqual({
      zoom: ZOOM_FLOOR,
      pan: { x: 0, y: 3 },
    });
  });

  it('returns a valid view unchanged', () => {
    const v = { zoom: 2, pan: { x: 1, y: 1 } };
    expect(normalize2DView(v)).toBe(v);
  });

  it('writes a new zoom through the same rule', () => {
    expect(withZoom({ zoom: 2, pan: { x: 4, y: 5 } }, 0)).toEqual({
      zoom: ZOOM_FLOOR,
      pan: { x: 4, y: 5 },
    });
  });
});

describe('as3DView', () => {
  const cam = createCamera({ distance: 9, yaw: 1.1, pitch: 0.3 });

  it('returns a whole camera as itself', () => {
    expect(as3DView(cam)).toBe(cam);
  });

  it('fills lens fields a stored camera lacks, and refuses one with no target', () => {
    const { fov: _f, near: _n, far: _r, ...bare } = cam;
    expect(as3DView(bare)).toEqual(cam);
    expect(as3DView({ yaw: 1, pitch: 0, distance: 3 })).toBeNull();
    expect(as3DView(DEFAULT_VIEW)).toBeNull();
  });

  it('gives a depth it does not know its default, whole lens or not', () => {
    expect(as3DView({ ...cam, depth: 'bogus' })).toEqual(cam);
    const { fov: _f, ...bare } = cam;
    expect(as3DView({ ...bare, depth: 'bogus' })).toEqual(cam);
  });

  it('gives a stored camera whose near is not short of its far the default clip distances', () => {
    expect(as3DView({ ...cam, near: 5, far: 5 })).toEqual(cam);
    expect(as3DView({ ...cam, near: 50, far: 2 })).toEqual(cam);
    const { far: _f, ...nearOnly } = cam;
    expect(as3DView({ ...nearOnly, near: 5000 })).toEqual(cam);
    const narrow = { ...cam, near: 2, far: 50 };
    expect(as3DView(narrow)).toBe(narrow);
  });

  it('gives a stored field of view of pi or more the default', () => {
    expect(as3DView({ ...cam, fov: Math.PI })).toEqual(cam);
    expect(as3DView({ ...cam, fov: (200 * Math.PI) / 180 })).toEqual(cam);
    const wide = { ...cam, fov: 3 };
    expect(as3DView(wide)).toBe(wide);
  });

  it('brings pitch and distance inside the limits it is given', () => {
    expect(as3DView(cam, { maxDistance: 4, maxPitch: 0.1 })).toMatchObject({
      distance: 4,
      pitch: 0.1,
    });
  });
});
