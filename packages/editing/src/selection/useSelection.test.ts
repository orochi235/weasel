import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import type { SelectionApi } from '@weasel-js/routing';
import type { SelectionStore } from '@weasel-js/core/engine';
import { useSelection } from './useSelection';
import { asNodeId, createScene } from '@weasel-js/core/engine';

const NO_MODS = { shift: false, meta: false, ctrl: false };
const a = asNodeId('a');
const b = asNodeId('b');
const c = asNodeId('c');

/** A scene holding nodes `a` to `d`, as a selection names only nodes it holds. */
function sceneWithNodes() {
  const scene = createScene<{ label: string }, 'default'>({ systemLayers: [{ id: 'default' }] });
  for (const id of ['a', 'b', 'c', 'd']) {
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', data: { label: id }, pose: { x: 0, y: 0, width: 1, height: 1 } });
  }
  return scene;
}

describe('useSelection', () => {
  it('seeds `initial` into each scene store it is handed that has no selection yet', () => {
    const first = sceneWithNodes();
    const second = sceneWithNodes();
    const { rerender } = renderHook(({ scene }) => useSelection({ scene, initial: [a] }), { initialProps: { scene: first } });
    expect(first.getSelection()).toEqual([a]);
    rerender({ scene: second });
    expect(second.getSelection()).toEqual([a]);
  });

  it('seeds a newly handed scene from the `initial` handed with it', () => {
    const first = sceneWithNodes();
    const second = sceneWithNodes();
    const { rerender } = renderHook(({ scene, initial }) => useSelection({ scene, initial }), {
      initialProps: { scene: first, initial: [a] },
    });
    rerender({ scene: second, initial: [b] });
    expect(second.getSelection()).toEqual([b]);
  });

  it('leaves a scene it seeded cleared when handed it again', () => {
    const first = sceneWithNodes();
    const second = sceneWithNodes();
    const { rerender } = renderHook(({ scene }) => useSelection({ scene, initial: [a] }), { initialProps: { scene: first } });
    act(() => first.setSelection([]));
    rerender({ scene: second });
    rerender({ scene: first });
    expect(first.getSelection()).toEqual([]);
  });

  it('starts empty by default', () => {
    const { result } = renderHook(() => useSelection());
    expect(result.current.current).toEqual([]);
    expect(result.current.get()).toEqual([]);
  });

  it('honors initial selection', () => {
    const { result } = renderHook(() => useSelection({ initial: [a, b] }));
    expect(result.current.current).toEqual([a, b]);
  });

  it('single-mode applyClick replaces regardless of modifier', () => {
    const { result } = renderHook(() => useSelection({ initial: [a] }));
    act(() => result.current.applyClick(b, { ...NO_MODS, shift: true }));
    expect(result.current.current).toEqual([b]);
  });

  it('multi-mode applyClick with the extend key toggles', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'shift', initial: [a] }));
    act(() => result.current.applyClick(b, { ...NO_MODS, shift: true }));
    expect(result.current.current).toEqual([a, b]);
    act(() => result.current.applyClick(a, { ...NO_MODS, shift: true }));
    expect(result.current.current).toEqual([b]);
  });

  it('multi-mode applyClick without modifier replaces', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', initial: [a, b] }));
    act(() => result.current.applyClick(c, NO_MODS));
    expect(result.current.current).toEqual([c]);
  });

  it('multi-mode honors meta extend key', () => {
    const { result } = renderHook(() =>
      useSelection({ mode: 'multiple', extend: 'meta', initial: [a] }),
    );
    act(() => result.current.applyClick(b, { ...NO_MODS, shift: true }));
    expect(result.current.current).toEqual([b]);
    act(() => result.current.applyClick(a, { ...NO_MODS, meta: true }));
    expect(result.current.current).toEqual([b, a]);
  });

  it('toggle adds when missing, removes when present (multi)', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple' }));
    act(() => result.current.toggle(a));
    expect(result.current.current).toEqual([a]);
    act(() => result.current.toggle(b));
    expect(result.current.current).toEqual([a, b]);
    act(() => result.current.toggle(a));
    expect(result.current.current).toEqual([b]);
  });

  it('toggle in single-mode replaces when adding', () => {
    const { result } = renderHook(() => useSelection({ mode: 'single', initial: [a] }));
    act(() => result.current.toggle(b));
    expect(result.current.current).toEqual([b]);
  });

  it('add appends in multi, replaces in single', () => {
    const multi = renderHook(() => useSelection({ mode: 'multiple', initial: [a] }));
    act(() => multi.result.current.add(b));
    expect(multi.result.current.current).toEqual([a, b]);
    // duplicate add is a no-op
    act(() => multi.result.current.add(b));
    expect(multi.result.current.current).toEqual([a, b]);

    const single = renderHook(() => useSelection({ initial: [a] }));
    act(() => single.result.current.add(b));
    expect(single.result.current.current).toEqual([b]);
  });

  it('remove drops the id', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', initial: [a, b, c] }));
    act(() => result.current.remove(b));
    expect(result.current.current).toEqual([a, c]);
  });

  it('clear empties the selection', () => {
    const { result } = renderHook(() => useSelection({ initial: [a] }));
    act(() => result.current.clear());
    expect(result.current.current).toEqual([]);
  });

  it('contains reports membership', () => {
    const { result } = renderHook(() => useSelection({ initial: [a] }));
    expect(result.current.contains(a)).toBe(true);
    expect(result.current.contains(b)).toBe(false);
  });

  it('adapterMethods.getSelection returns current', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', initial: [a] }));
    expect(result.current.adapterMethods.getSelection()).toEqual([a]);
    act(() => result.current.adapterMethods.setSelection([asNodeId('x'), asNodeId('y')]));
    expect(result.current.adapterMethods.getSelection()).toEqual([asNodeId('x'), asNodeId('y')]);
    expect(result.current.current).toEqual([asNodeId('x'), asNodeId('y')]);
  });

  it('get() reads latest synchronously after a setter call', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple' }));
    act(() => {
      result.current.set([a]);
      // mid-effect: ref should already reflect the new value
      expect(result.current.get()).toEqual([a]);
    });
  });
});

describe('useSelection — bound to a scene', () => {
  function makeScene() {
    return sceneWithNodes();
  }

  it('reads and writes the scene selection', () => {
    const scene = makeScene();
    const { result } = renderHook(() => useSelection({ mode: 'multiple', scene }));

    act(() => { result.current.set([a, b]); });

    expect(scene.getSelection()).toEqual([a, b]);
    expect(result.current.current).toEqual([a, b]);
    expect(result.current.get()).toEqual([a, b]);
  });

  it('re-renders when the scene selection changes elsewhere', () => {
    const scene = makeScene();
    const { result } = renderHook(() => useSelection({ scene }));

    act(() => { scene.setSelection([c]); });

    expect(result.current.current).toEqual([c]);
  });

  it('two hooks on one scene share a selection', () => {
    const scene = makeScene();
    const first = renderHook(() => useSelection({ mode: 'multiple', scene }));
    const second = renderHook(() => useSelection({ mode: 'multiple', scene }));

    act(() => { first.result.current.set([a]); });

    expect(second.result.current.current).toEqual([a]);
  });

  it('an unbound hook keeps its own selection', () => {
    const scene = makeScene();
    const bound = renderHook(() => useSelection({ scene }));
    const own = renderHook(() => useSelection());

    act(() => { own.result.current.set([a]); });

    expect(own.result.current.current).toEqual([a]);
    expect(bound.result.current.current).toEqual([]);
    expect(scene.getSelection()).toEqual([]);
  });

  it('seeds the scene from `initial` only when the scene has no selection', () => {
    const scene = makeScene();
    scene.setSelection([c]);
    const { result } = renderHook(() => useSelection({ scene, initial: [a] }));

    expect(result.current.current).toEqual([c]);
  });

  it('honors lock', () => {
    const scene = makeScene();
    const { result } = renderHook(() => useSelection({ scene, lock: true }));

    act(() => { result.current.set([a]); });

    expect(scene.getSelection()).toEqual([]);
  });
});

describe('useSelection — seeding a scene', () => {
  it('seeds an empty scene from `initial`', () => {
    const scene = sceneWithNodes();
    const { result } = renderHook(() => useSelection({ scene, initial: [a] }));

    expect(scene.getSelection()).toEqual([a]);
    expect(result.current.current).toEqual([a]);
  });
});

describe('useSelection — identity', () => {
  it('returns the same object across re-renders and selection changes', () => {
    const { result, rerender } = renderHook(() => useSelection({ mode: 'multiple' }));
    const first = result.current;

    rerender();
    expect(result.current).toBe(first);

    act(() => { first.set([a, b]); });
    expect(result.current).toBe(first);
    expect(first.current).toEqual([a, b]);
  });

  it('stays the same object when bound to a scene, and reads the scene live', () => {
    const scene = sceneWithNodes();
    const { result } = renderHook(() => useSelection({ scene }));
    const first = result.current;

    act(() => { scene.setSelection([c]); });

    expect(result.current).toBe(first);
    expect(first.current).toEqual([c]);
  });

  it('follows a changed mode without changing identity', () => {
    const { result, rerender } = renderHook(
      ({ mode }: { mode: 'single' | 'multiple' }) => useSelection({ mode, extend: 'shift', initial: [a] }),
      { initialProps: { mode: 'single' as 'single' | 'multiple' } },
    );
    const first = result.current;

    rerender({ mode: 'multiple' });
    act(() => { result.current.applyClick(b, { ...NO_MODS, shift: true }); });

    expect(result.current).toBe(first);
    expect(first.current).toEqual([a, b]);
  });

  it('an abandoned render\'s lock does not stick', () => {
    let api = null as SelectionApi | null;
    function Probe({ lock }: { lock: boolean }) {
      api = useSelection({ lock });
      return null;
    }
    renderThenAbandon(false, true, (lock) => createElement(Probe, { lock }));
    act(() => api!.set([a]));
    expect(api!.get()).toEqual([a]);
  });

  it('an abandoned render\'s scene does not redirect the committed selection', () => {
    const sceneA = sceneWithNodes();
    const sceneB = sceneWithNodes();
    sceneA.setSelection([a]);
    sceneB.setSelection([b]);
    const committed: SelectionApi[] = [];
    function Probe({ scene }: { scene: SelectionStore }) {
      const api = useSelection({ scene });
      if (scene === sceneA) committed.push(api);
      return null;
    }
    renderThenAbandon<SelectionStore>(sceneA, sceneB, (scene) => createElement(Probe, { scene }));
    expect(committed.at(-1)!.get()).toEqual([a]);
  });
});

describe('useSelection range', () => {
  const d = asNodeId('d');
  const SHIFT = { ...NO_MODS, shift: true };
  const META = { ...NO_MODS, meta: true };
  const order = () => [a, b, c, d];

  it('says what a click would do under its keys, as applyClick does it', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    expect(result.current.intentOf(META)).toBe('toggle');
    expect(result.current.intentOf(SHIFT)).toBe('range');
    expect(result.current.intentOf(NO_MODS)).toBe('replace');
    const single = renderHook(() => useSelection({ mode: 'single' })).result.current;
    expect(single.intentOf(SHIFT)).toBe('replace');
  });

  it('ranges from the last pressed id over the order it is given', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    act(() => result.current.applyClick(b, NO_MODS));
    act(() => result.current.applyClick(d, SHIFT));
    expect(result.current.current).toEqual([b, c, d]);
  });

  it('keeps its anchor through a range, so the next one swings from the same end', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    act(() => result.current.applyClick(c, NO_MODS));
    act(() => result.current.applyClick(d, SHIFT));
    act(() => result.current.applyClick(a, SHIFT));
    expect(result.current.current).toEqual([a, b, c]);
  });

  it('moves the anchor to a toggled id', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    act(() => result.current.applyClick(a, NO_MODS));
    act(() => result.current.applyClick(c, META));
    act(() => result.current.applyClick(d, SHIFT));
    expect(result.current.current).toEqual([c, d]);
  });

  it('anchors on the last id of a selection something else set', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    act(() => result.current.set([d, b]));
    act(() => result.current.applyClick(c, SHIFT));
    expect(result.current.current).toEqual([b, c]);
  });

  it('anchors on the last id of a selection set over the one a click made', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    act(() => result.current.applyClick(a, NO_MODS));
    act(() => result.current.set([a, b]));
    act(() => result.current.applyClick(d, SHIFT));
    expect(result.current.current).toEqual([b, c, d]);
  });

  describe.each([
    ['the hook\'s own store', () => undefined],
    ['a scene', () => sceneWithNodes()],
  ])('over %s', (_name, makeScene) => {
    it('ranges from the last id once the selection went away and came back by set', () => {
      const scene = makeScene();
      const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order, ...(scene ? { scene } : {}) }));
      act(() => result.current.applyClick(b, NO_MODS));
      act(() => result.current.applyClick(c, SHIFT));
      act(() => result.current.set([a]));
      act(() => result.current.set([b, c]));
      act(() => result.current.applyClick(d, SHIFT));
      expect(result.current.current).toEqual([c, d]);
    });
  });

  it('ranges from the last id once an undo brings back the selection a range click left', () => {
    const scene = sceneWithNodes();
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order, scene }));
    act(() => result.current.applyClick(b, NO_MODS));
    act(() => result.current.applyClick(c, SHIFT));
    act(() => { scene.setLocked(a, true); });
    act(() => { scene.setLocked(c, true); });
    act(() => { scene.undo(); scene.undo(); });
    expect(scene.getSelection()).toEqual([b, c]);
    act(() => result.current.applyClick(d, SHIFT));
    expect(result.current.current).toEqual([c, d]);
  });

  it('walks a scene in the order it paints when handed no order', () => {
    const scene = createScene<object, 'main'>({ systemLayers: [{ id: 'main' }] });
    const box = { x: 0, y: 0, width: 1, height: 1 };
    const ids = [0, 1, 2, 3].map(() => scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box }));
    const { result } = renderHook(() => useSelection({ scene, mode: 'multiple', extend: 'meta', range: 'shift' }));
    act(() => result.current.applyClick(ids[3]!, NO_MODS));
    act(() => result.current.applyClick(ids[1]!, SHIFT));
    expect(result.current.current).toEqual([ids[1], ids[2], ids[3]]);
  });

  it('replaces on the range key when there is no order to walk', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', initial: [a] }));
    act(() => result.current.applyClick(c, SHIFT));
    expect(result.current.current).toEqual([c]);
  });

  it('keeps Shift a toggle, and ranges on nothing, when `extend` names Shift', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'shift', order, initial: [a] }));
    act(() => result.current.applyClick(c, SHIFT));
    expect(result.current.current).toEqual([a, c]);
  });

  it('ranges over what the click hands it in place of the order', () => {
    const { result } = renderHook(() => useSelection({ mode: 'multiple', extend: 'meta', range: 'shift', order }));
    act(() => result.current.applyClick(a, NO_MODS));
    act(() => result.current.applyClick(d, SHIFT, (from, to) => [from, c, to]));
    expect(result.current.current).toEqual([a, c, d]);
  });
});

describe('useSelection default keys', () => {
  const SHIFT = { ...NO_MODS, shift: true };
  const order = () => [a, b, c];
  const onPlatform = (platform: string) => vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
  afterEach(() => { vi.restoreAllMocks(); });

  it('toggles on Cmd on a Mac, and ranges on Shift', () => {
    onPlatform('MacIntel');
    const { result } = renderHook(() => useSelection({ mode: 'multiple', order }));
    expect(result.current.intentOf({ ...NO_MODS, meta: true })).toBe('toggle');
    expect(result.current.intentOf({ ...NO_MODS, ctrl: true })).toBe('replace');
    expect(result.current.intentOf(SHIFT)).toBe('range');
    act(() => result.current.applyClick(a, NO_MODS));
    act(() => result.current.applyClick(c, SHIFT));
    expect(result.current.current).toEqual([a, b, c]);
    act(() => result.current.applyClick(b, { ...NO_MODS, meta: true }));
    expect(result.current.current).toEqual([a, c]);
  });

  it('toggles on Ctrl elsewhere', () => {
    onPlatform('Win32');
    const { result } = renderHook(() => useSelection({ mode: 'multiple' }));
    expect(result.current.intentOf({ ...NO_MODS, ctrl: true })).toBe('toggle');
    expect(result.current.intentOf({ ...NO_MODS, meta: true })).toBe('replace');
    expect(result.current.intentOf(SHIFT)).toBe('range');
  });
});

it('subscribes through a selection store method with a receiver', () => {
  class Store {
    scene = sceneWithNodes();
    getSelection() { return this.scene.getSelection(); }
    setSelection(ids: readonly typeof a[]) { this.scene.setSelection(ids); }
    subscribe(listener: () => void) { return this.scene.subscribe(listener); }
  }
  const scene = new Store();
  const { result } = renderHook(() => useSelection({ scene }));
  act(() => scene.setSelection([a]));
  expect(result.current.current).toEqual([a]);
});

it('renders the local initial selection on the server', () => {
  function Probe() {
    return createElement('span', null, useSelection({ initial: [a] }).current.join(','));
  }
  expect(renderToString(createElement(Probe))).toContain('>a<');
});

it('keeps a cleared shared selection when another consumer joins or remounts', () => {
  const scene = sceneWithNodes();
  const observer = renderHook(() => useSelection({ scene }));
  const first = renderHook(() => useSelection({ scene, initial: [a] }));
  expect(observer.result.current.current).toEqual([a]);
  act(() => first.result.current.clear());
  const second = renderHook(() => useSelection({ scene, initial: [a] }));
  expect(second.result.current.current).toEqual([]);
  first.unmount();
  second.unmount();
  expect(renderHook(() => useSelection({ scene, initial: [a] })).result.current.current).toEqual([]);
});
