import { renderHook } from '@testing-library/react';
import { act, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fitStage } from '../canvas/Stage';
import type { Instrument } from '../instrument/types';
import { useViewPlacement } from './useViewPlacement';

const SIZE = { width: 400, height: 300 };
const staged: Instrument = {
  name: 'Staged',
  initialState: () => ({}),
  render: () => null,
  stage: { size: SIZE },
};

const WIDE = { width: 800, height: 600 };
const NARROW = { width: 200, height: 600 };

function place(initial: unknown = null, instrument: Instrument = staged) {
  return renderHook(() => {
    const [view, setView] = useState<unknown>(initial);
    const { place: onResize, home } = useViewPlacement({
      instrument,
      view,
      setView,
      presented: false,
      viewport: { current: null },
    });
    return { view, setView, onResize, home };
  });
}

describe('a view placed by its viewport size', () => {
  it('is placed on the first measurement', () => {
    const { result } = place();
    act(() => result.current.onResize(WIDE));
    expect(result.current.view).toEqual(fitStage(SIZE, WIDE));
  });

  it('is placed again when the viewport changes size, while nobody has moved it', () => {
    const { result } = place();
    act(() => result.current.onResize(WIDE));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toEqual(fitStage(SIZE, NARROW));
    act(() => result.current.onResize(WIDE));
    expect(result.current.view).toEqual(fitStage(SIZE, WIDE));
  });

  it('is placed again when reset to the unplaced marker, with no change of size', () => {
    const { result } = place();
    act(() => result.current.onResize(WIDE));
    act(() => result.current.setView({ zoom: 2, pan: { x: 5, y: 6 } }));
    act(() => result.current.setView(null));
    expect(result.current.view).toEqual(fitStage(SIZE, WIDE));
  });

  it('keeps a view someone moved', () => {
    const { result } = place();
    act(() => result.current.onResize(WIDE));
    const moved = { zoom: 2, pan: { x: 5, y: 6 } };
    act(() => result.current.setView(moved));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toBe(moved);
  });

  it('follows a stored view that sits where the first measurement would place it', () => {
    const { result } = place(fitStage(SIZE, WIDE));
    act(() => result.current.onResize(WIDE));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toEqual(fitStage(SIZE, NARROW));
  });

  it('keeps a stored view that sits anywhere else', () => {
    const stored = { zoom: 1, pan: { x: 0, y: 0 } };
    const { result } = place(stored);
    act(() => result.current.onResize(WIDE));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toBe(stored);
  });

  it('leaves a view alone when where it opens does not depend on the size', () => {
    const fixed: Instrument = {
      ...staged,
      stage: { size: SIZE, initialView: { zoom: 1, pan: { x: 9, y: 9 } } },
    };
    const { result } = place(null, fixed);
    act(() => result.current.onResize(WIDE));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toBeNull();
  });
});

const orbiting: Instrument = {
  name: 'Orbiting',
  initialState: () => ({}),
  render: () => null,
  // The distance follows the viewport's width, so the placement depends on it.
  orbit: { initialView: (vp) => ({ distance: vp.width / 100, pitch: 0.3 }) },
};

describe('an orbit placed by its viewport size', () => {
  it('is placed on the first measurement, and again while nobody has turned it', () => {
    const { result } = place(null, orbiting);
    act(() => result.current.onResize(WIDE));
    expect(result.current.view).toMatchObject({ distance: 8, pitch: 0.3 });
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toMatchObject({ distance: 2 });
  });

  it('keeps a camera that has been turned', () => {
    const { result } = place(null, orbiting);
    act(() => result.current.onResize(WIDE));
    act(() => result.current.setView({ ...(result.current.view as object), yaw: 1 }));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toMatchObject({ distance: 8, yaw: 1 });
  });

  it('keeps a camera whose lens has been changed, though it sits where it was placed', () => {
    const { result } = place(null, orbiting);
    act(() => result.current.onResize(WIDE));
    act(() => result.current.setView({ ...(result.current.view as object), fov: 0.4 }));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toMatchObject({ distance: 8, fov: 0.4 });
  });

  it('keeps a camera dollied out past the default limits, inside its own', () => {
    const far: Instrument = {
      ...orbiting,
      orbit: { initialView: (vp) => ({ distance: vp.width * 2 }), limits: { maxDistance: 2000 } },
    };
    const { result } = place(null, far);
    act(() => result.current.onResize(WIDE));
    expect(result.current.view).toMatchObject({ distance: 1600 });
    act(() => result.current.setView({ ...(result.current.view as object), distance: 1000 }));
    act(() => result.current.onResize(NARROW));
    expect(result.current.view).toMatchObject({ distance: 1000 });
  });

  it('goes home to the camera the last measurement placed', () => {
    const { result } = place(null, orbiting);
    act(() => result.current.onResize(NARROW));
    expect(result.current.home()).toMatchObject({ distance: 2, yaw: 0, pitch: 0.3 });
  });
});

describe('a presented view restarted before presentation ends', () => {
  function presentable() {
    const listeners = new Set<(view: unknown) => void>();
    const box = { size: NARROW };
    const hook = renderHook(
      ({ presented }) => {
        const [view, setView] = useState<unknown>(null);
        const placement = useViewPlacement({
          instrument: staged,
          view,
          setView,
          presented,
          viewport: { current: null },
          measure: () => box.size,
          onRestart: (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        });
        return { view, setView, ...placement };
      },
      { initialProps: { presented: false } },
    );
    const { result, rerender } = hook;
    act(() => result.current.place(NARROW));
    act(() => result.current.setView({ zoom: 2, pan: { x: 5, y: 6 } }));
    box.size = WIDE;
    rerender({ presented: true });
    act(() => result.current.place(WIDE));
    const restart = (view: unknown) =>
      act(() => {
        result.current.setView(view);
        for (const listener of listeners) listener(view);
      });
    const leave = () => {
      box.size = NARROW;
      rerender({ presented: false });
    };
    return { result, restart, leave };
  }

  it('gives the tile its home view back after a Reset, fitted to the tile', () => {
    const { result, restart, leave } = presentable();
    expect(result.current.view).toEqual(fitStage(SIZE, WIDE));
    restart(null);
    leave();
    expect(result.current.view).toEqual(fitStage(SIZE, NARROW));
  });

  it('gives the tile the loaded view after a snapshot loads', () => {
    const { result, restart, leave } = presentable();
    const loaded = { zoom: 3, pan: { x: 1, y: 2 } };
    restart(loaded);
    leave();
    expect(result.current.view).toEqual(loaded);
  });

  it('gives the tile its own view back after an ordinary move', () => {
    const { result, leave } = presentable();
    act(() => result.current.setView({ zoom: 4, pan: { x: 0, y: 0 } }));
    leave();
    expect(result.current.view).toEqual({ zoom: 2, pan: { x: 5, y: 6 } });
  });
});
