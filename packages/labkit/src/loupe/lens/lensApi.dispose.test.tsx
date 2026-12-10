import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { requireValue } from '../../testing/require';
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
