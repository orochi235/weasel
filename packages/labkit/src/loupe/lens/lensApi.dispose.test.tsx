import { act, renderHook } from '@testing-library/react';
import { StrictMode, useLayoutEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { requireValue } from '../../testing/require';
import { createCloneSource } from './cloneSource';
import { createLensApi, type LensApiRefs } from './lensApi';
import { createLensScene, lensesOf, setAimOps } from './lensScene';
import { useLensApi } from './useLensApi';

const refs = (): LensApiRefs<null> => ({
  body: { current: document.createElement('div') },
  pointer: { current: null },
  focus: { current: null },
  sources: { current: {} },
});

/** A scene whose every subscription, on it or its overrides, is counted while open. */
function countedScene() {
  const scene = createLensScene<null>();
  let open = 0;
  for (const target of [scene, scene.overrides] as const) {
    const subscribe = target.subscribe.bind(target);
    vi.spyOn(target, 'subscribe').mockImplementation((fn: () => void) => {
      const off = subscribe(fn);
      open += 1;
      return () => {
        open -= 1;
        off();
      };
    });
  }
  return { scene, open: () => open };
}

describe('a disposed lens api', () => {
  it('drops its Follow holds and every scene listener, latch included, and leaves the lenses', () => {
    const { scene, open } = countedScene();
    const api = createLensApi(scene, refs());
    api.latchGlass(true);
    const lensId = requireValue(api.add());
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 40, y: 40 }));
    expect(scene.overrides.has(`${lensId}:reticle` as never)).toBe(true);
    expect(open()).toBeGreaterThan(0);
    api.dispose();
    expect(scene.overrides.has(`${lensId}:reticle` as never)).toBe(false);
    expect(open()).toBe(0);
    expect(lensesOf(scene)).toHaveLength(2);
  });

  it('publishes a stationary Follow point again after overrides are cleared', () => {
    const scene = createLensScene<null>();
    const api = createLensApi(scene, refs());
    const lensId = requireValue(api.add());
    api.apply(setAimOps(scene, lensId, 'follow'));
    const point = { x: 40, y: 40 };
    api.follow(point);
    scene.overrides.clearAll();
    api.follow(point);
    expect(scene.overrides.has(`${lensId}:reticle` as never)).toBe(true);
    api.dispose();
  });

  it('retires the compare menu callback with the API', () => {
    const open = vi.fn();
    const api = createLensApi(createLensScene<null>(), { ...refs(), compare: { current: open } });
    const compare = requireValue(api.openCompareMenu);
    compare('lens');
    expect(open).toHaveBeenCalledWith('lens');
    open.mockClear();
    api.dispose();
    compare('lens');
    expect(open).not.toHaveBeenCalled();
    expect(api.openCompareMenu).toBeUndefined();
  });

  it('writes and holds nothing after', () => {
    const scene = createLensScene<null>();
    const api = createLensApi(scene, refs());
    const lensId = requireValue(api.add());
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    api.dispose();
    expect(api.add()).toBeNull();
    api.latchGlass(true);
    act(() => api.follow({ x: 40, y: 40 }));
    expect(lensesOf(scene)).toHaveLength(1);
    expect(api.latched()).toBeNull();
    expect(api.heldPose(lensId)).toBeNull();
  });
});

describe('useLensApi', () => {
  it('gives layout effects the API for a replacement scene', () => {
    const first = createLensScene<null>();
    const second = createLensScene<null>();
    const inputs = refs();
    const { rerender } = renderHook(
      (scene) => {
        const api = useLensApi(scene, inputs);
        useLayoutEffect(() => {
          expect(api.scene).toBe(scene);
        }, [api, scene]);
      },
      { initialProps: first },
    );
    rerender(second);
  });

  it('disposes its api on unmount, and hands back a live one under StrictMode', () => {
    const { scene, open } = countedScene();
    const { result, unmount } = renderHook(() => useLensApi(scene, refs()), {
      wrapper: StrictMode,
    });
    const lensId = result.current.add();
    expect(lensId).not.toBeNull();
    act(() => result.current.apply(setAimOps(scene, requireValue(lensId), 'follow')));
    act(() => result.current.follow({ x: 40, y: 40 }));
    expect(open()).toBeGreaterThan(0);
    unmount();
    expect(open()).toBe(0);
  });
});

it('reprojects a held lens through replacement refs and keeps the latch', () => {
  const scene = createLensScene<null>();
  const initial = refs();
  const { result, rerender } = renderHook((inputs) => useLensApi(scene, inputs), {
    initialProps: initial,
  });
  const api = result.current;
  act(() => api.latchGlass(true));
  const lensId = requireValue(api.latched());
  act(() => api.follow({ x: 80, y: 40 }, lensId));

  const frame = document.createElement('div');
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 10, 100, 100));
  let changed = () => {};
  let scale = 2;
  const detach = vi.fn();
  const attachment = {
    view: () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }),
    subscribe: (listener: () => void) => {
      changed = listener;
      return detach;
    },
  };
  const center = () => {
    const { pose } = requireValue(api.heldPose(lensId));
    return { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 };
  };
  expect(api.sourceAvailable('live')).toBe('not provided');
  const live = createCloneSource<null>({ onFrame: () => {} });
  rerender({ ...initial, frame: { current: frame }, attachment, sources: { current: { live } } });
  expect(api.sourceAvailable('live')).toBe(true);
  expect(result.current).toBe(api);
  expect(api.latched()).toBe(lensId);
  expect(center()).toEqual({ x: 30, y: 15 });

  scale = 4;
  act(changed);
  expect(center()).toEqual({ x: 15, y: 7.5 });
  rerender(initial);
  expect(detach).toHaveBeenCalledOnce();
  expect(center()).toEqual({ x: 80, y: 40 });
});
