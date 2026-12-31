import { act, renderHook } from '@testing-library/react';
import {
  PATH_EFFECT_DERIVATIONS, addPage, asNodeId, createPageRun, createScene, isPaged, pageInView, pageNodeOf, pagesOf,
  pathEffectNode, placedPagesOf, withPathEffectsRegistry, type PathEffect, type RectPose,
} from '@weasel-js/core';
import { ActionDisabledReason, type NodeId } from '@weasel-js/routing';
import { pathFromD, type View } from '@weasel-js/geom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePages } from './usePages';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 800, height: 600 };
// Zoomed out past a Letter page's fit (about 0.52), so single paging settles it.
const OUT: View = { x: 0, y: 0, scale: { x: 0.2, y: 0.2 } };
const continuous = () => createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });

afterEach(() => { vi.useRealTimers(); });

describe('usePages', () => {
  it('adds the first page to a Continuous scene, making it paged', () => {
    const scene = continuous();
    const { result } = renderHook(() => usePages(scene, VIEW, DIMS, () => {}));
    expect(result.current.placed).toEqual([]);
    act(() => result.current.add());
    expect(isPaged(scene)).toBe(true);
    expect(pagesOf(scene)!.pages).toEqual([{ id: 'page-1', width: 816, height: 1056 }]);
  });

  it('keeps its page list while an edit leaves the pages alone', () => {
    const scene = continuous();
    const { result, rerender } = renderHook(() => usePages(scene, VIEW, DIMS, () => {}));
    act(() => result.current.add());
    rerender();
    const placed = result.current.placed;
    expect(placed).toHaveLength(1);
    scene.add({ kind: 'mark', layer: 'main', parent: placed[0]!.id as NodeId, pose: { x: 1, y: 1, width: 2, height: 2 }, data: {} });
    rerender();
    expect(result.current.placed).toBe(placed);
  });

  it('does not re-render the host for an edit that leaves the pages alone', () => {
    const scene = continuous();
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return usePages(scene, VIEW, DIMS, () => {});
    });
    act(() => result.current.add());
    const before = renders;
    act(() => {
      scene.add({ kind: 'mark', layer: 'main', parent: result.current.placed[0]!.id as NodeId, pose: { x: 1, y: 1, width: 2, height: 2 }, data: {} });
    });
    expect(renders).toBe(before);
  });

  it('animates going to a page when the view it is handed can', () => {
    const scene = continuous();
    const sink = { set: vi.fn(), animate: vi.fn() };
    const { result } = renderHook(() => usePages(scene, VIEW, DIMS, sink));
    act(() => result.current.add());
    expect(sink.animate).toHaveBeenCalledTimes(1);
    act(() => result.current.goTo('page-1'));
    expect(sink.animate).toHaveBeenCalledTimes(2);
    expect(sink.set).not.toHaveBeenCalled();
  });

  it('settles the view onto a page with single paging', () => {
    vi.useFakeTimers();
    const scene = continuous();
    const setView = vi.fn();
    const { result } = renderHook(() => usePages(scene, OUT, DIMS, setView, { paging: 'single' }));
    act(() => result.current.add());
    setView.mockClear();
    act(() => { vi.advanceTimersByTime(150); });
    expect(setView).toHaveBeenCalledTimes(1);
  });

  it('adds after the page last shown while the view sits off every page', () => {
    const scene = continuous();
    let view = VIEW;
    const setView = (v: View) => { view = v; };
    const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, setView));
    for (let i = 0; i < 3; i++) { act(() => result.current.add()); rerender(); }
    act(() => result.current.goTo('page-1'));
    rerender();
    expect(result.current.current).toBe('page-1');
    view = { ...view, x: view.x + 1e6 };
    rerender();
    expect(result.current.current).toBeNull();
    expect(result.current.shown?.id).toBe('page-1');
    act(() => result.current.add());
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1', 'page-4', 'page-2', 'page-3']);
  });

  it('adds and steps on from a page with no area, which no view shows', () => {
    const scene = continuous();
    createPageRun(scene, [{ id: 'page-1', width: 0, height: 0 }]);
    let view = VIEW;
    const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, (v: View) => { view = v; }));
    act(() => result.current.add());
    rerender();
    expect(result.current.current).toBeNull();
    expect(result.current.shown?.id).toBe('page-2');
    act(() => result.current.goTo('page-1'));
    rerender();
    act(() => result.current.add());
    rerender();
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1', 'page-3', 'page-2']);
    act(() => result.current.step(1));
    rerender();
    expect(result.current.shown?.id).toBe('page-2');
  });

  it('steps from the page last shown while the view sits off every page', () => {
    const scene = continuous();
    let view = VIEW;
    const setView = (v: View) => { view = v; };
    const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, setView));
    for (let i = 0; i < 3; i++) { act(() => result.current.add()); rerender(); }
    act(() => result.current.goTo('page-2'));
    rerender();
    expect(result.current.current).toBe('page-2');
    view = { ...view, x: view.x + 1e6 };
    rerender();
    expect(result.current.current).toBeNull();
    act(() => result.current.step(1));
    rerender();
    expect(result.current.current).toBe('page-3');
    view = { ...view, x: view.x + 1e6 };
    rerender();
    act(() => result.current.step(-1));
    rerender();
    expect(result.current.current).toBe('page-2');
  });

  it('steps past a hidden page, from a hidden page, and nowhere when every page past it is hidden', () => {
    const scene = continuous();
    let view = VIEW;
    const setView = (v: View) => { view = v; };
    const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, setView));
    for (let i = 0; i < 3; i++) { act(() => result.current.add()); rerender(); }
    const hide = (id: string, hidden = true) => { act(() => { scene.setHidden(pageNodeOf(scene, id)!, hidden); }); rerender(); };
    act(() => result.current.goTo('page-1'));
    rerender();
    // The middle page hidden: Next goes from the first to the third, and Previous back.
    hide('page-2');
    act(() => result.current.step(1));
    rerender();
    expect(result.current.current).toBe('page-3');
    act(() => result.current.step(-1));
    rerender();
    expect(result.current.current).toBe('page-1');
    // The page the view is on hidden: a step counts from where it sits.
    hide('page-2', false);
    act(() => result.current.goTo('page-2'));
    rerender();
    hide('page-2');
    act(() => result.current.step(1));
    rerender();
    expect(result.current.current).toBe('page-3');
    // Every page past it hidden: the view stays.
    hide('page-1');
    hide('page-2');
    const before = view;
    act(() => result.current.step(-1));
    rerender();
    expect(view).toBe(before);
  });

  it('works from the page that took the place of a deleted one while the view shows no page', () => {
    const scene = continuous();
    createPageRun(scene, [{ id: 'a', width: 100, height: 100 }, { id: 'b', width: 200, height: 100 }, { id: 'c', width: 300, height: 100 }]);
    let view = VIEW;
    const small = { width: 200, height: 100 };
    const { result, rerender } = renderHook(() => usePages(scene, view, small, (v: View) => { view = v; }, { padding: 0 }));
    act(() => result.current.goTo('c'));
    rerender();
    act(() => result.current.remove('c'));
    rerender();
    expect(result.current.current).toBeNull();
    expect(result.current.shown?.id).toBe('b');
    act(() => { scene.undo(); });
    rerender();
    expect(result.current.shown?.id).toBe('c');
    act(() => { scene.redo(); });
    rerender();
    act(() => result.current.add());
    expect(pagesOf(scene)!.pages.map((p) => [p.id, p.width])).toEqual([['a', 100], ['b', 200], ['page-1', 200]]);
  });

  it('follows the held fallback when it is moved after a deletion', () => {
    const scene = continuous();
    createPageRun(scene, ['a', 'b', 'c'].map((id) => ({ id, width: 100, height: 100 })));
    const dims = { width: 100, height: 100 };
    let view = VIEW;
    const { result, rerender } = renderHook(() => usePages(scene, view, dims, (v: View) => { view = v; }, { padding: 0 }));
    act(() => result.current.goTo('c'));
    rerender();
    act(() => result.current.remove('c'));
    expect(result.current.shown?.id).toBe('b');
    const before = view.x - result.current.shown!.x;
    act(() => result.current.move('b', 0));
    rerender();
    expect(view.x - result.current.placed[0]!.x).toBe(before);
  });

  it('keeps the view on the page it was on when the pages are laid out again', () => {
    const scene = continuous();
    const size = { width: 800, height: 600 };
    createPageRun(scene, [{ id: 'a', ...size }, { id: 'b', ...size }]);
    const sink = { set: vi.fn((v: View) => { view = v; }), animate: vi.fn((v: View) => { view = v; }) };
    let view = VIEW;
    const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, sink));
    act(() => result.current.goTo('b'));
    rerender();
    // Panned a little within the page, so the page is held by the view alone.
    view = { ...view, x: view.x + 10 };
    rerender();
    const offset = () => view.x - result.current.placed.find((p) => p.id === 'b')!.x;
    const was = offset();
    sink.animate.mockClear();
    for (const edit of [() => result.current.move('b', 0), () => scene.undo(), () => result.current.resize('a', { width: 100, height: 600 })]) {
      act(() => { edit(); });
      rerender();
      expect(result.current.current).toBe('b');
      expect(offset()).toBeCloseTo(was, 9);
    }
    expect(sink.set).toHaveBeenCalledTimes(3);
    expect(sink.animate).not.toHaveBeenCalled();
  });

  it('steps to the first page, either way, from a view never yet on a page', () => {
    const scene = continuous();
    const far: View = { ...VIEW, x: VIEW.x + 1e6 };
    let view = VIEW;
    const setView = (v: View) => { view = v; };
    const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, setView));
    for (let i = 0; i < 3; i++) act(() => result.current.add());
    for (const by of [1, -1] as const) {
      const seen = renderHook(() => usePages(scene, far, DIMS, setView));
      expect(seen.result.current.current).toBeNull();
      expect(seen.result.current.shown?.id).toBe('page-1');
      act(() => seen.result.current.step(by));
      seen.rerender();
      rerender();
      expect(pageInView(placedPagesOf(scene), view, DIMS)?.id, `step(${by})`).toBe('page-1');
      seen.unmount();
    }
  });

  it('adds after the last page from a view never yet on a page', () => {
    const scene = continuous();
    const { result } = renderHook(() => usePages(scene, VIEW, DIMS, () => {}));
    for (let i = 0; i < 2; i++) act(() => result.current.add());
    const far = renderHook(() => usePages(scene, { ...VIEW, x: VIEW.x + 1e6 }, DIMS, () => {}));
    act(() => far.result.current.add());
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1', 'page-2', 'page-3']);
  });

  it('places a page another maker draws where its own would go', () => {
    const scene = continuous();
    const { result, rerender } = renderHook(() => usePages(scene, VIEW, DIMS, () => {}));
    act(() => result.current.add());
    rerender();
    const make = vi.fn((place: { index: number; size?: { width: number; height: number } }) => {
      addPage(scene, { id: 'made', width: 10, height: 20 }, { index: place.index });
      return 'made';
    });
    act(() => result.current.add({ make }));
    expect(make).toHaveBeenCalledWith({ index: 1, size: { width: 816, height: 1056 } });
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1', 'made']);
  });

  describe('deleting a page', () => {
    const BOX = { x: 0, y: 0, width: 100, height: 20 };
    function twoPages() {
      const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withPathEffectsRegistry() });
      createPageRun(scene, [{ id: 'a', width: 100, height: 100 }, { id: 'b', width: 100, height: 100 }]);
      const on = (id: string, page: string, extra: object = {}) => scene.add({
        id: asNodeId(id), kind: 'mark', layer: 'main', parent: asNodeId(page), pose: BOX,
        data: { path: pathFromD('M0 50 L100 50') }, ...extra,
      });
      const { result } = renderHook(() => usePages(scene, VIEW, DIMS, () => {}));
      return { scene, on, pages: () => result.current };
    }

    it('reads as locked, and deletes nothing, while the page holds a locked node', () => {
      const { scene, on, pages } = twoPages();
      on('r', 'a');
      scene.setLocked(asNodeId('r'), true);
      expect(pages().removable('a')).toBe(ActionDisabledReason.Locked);
      expect(pages().removable('b')).toBe(true);
      expect(() => act(() => pages().remove('a'))).not.toThrow();
      expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a', 'b']);
      expect(scene.get(asNodeId('r'))).toBeDefined();
    });

    it('reads as not applicable for the last page and a page it does not have', () => {
      const { scene, pages } = twoPages();
      expect(pages().removable('nope')).toBe(ActionDisabledReason.NotApplicable);
      act(() => pages().remove('b'));
      expect(pages().removable('a')).toBe(ActionDisabledReason.NotApplicable);
      expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a']);
    });

    it('takes the sources an effect on it hid on another page, in the same undo entry', () => {
      const { scene, on, pages } = twoPages();
      on('p', 'a', { hidden: true });
      on('q', 'b', { hidden: true });
      const effect = { kind: 'tween', steps: 3, hideSources: true } as PathEffect;
      scene.add({ ...pathEffectNode(effect, [asNodeId('p'), asNodeId('q')], 'main', PATH_EFFECT_DERIVATIONS), id: asNodeId('fx') } as never);
      act(() => pages().remove('a'));
      expect(['p', 'q', 'fx'].map((id) => scene.get(asNodeId(id)) !== undefined)).toEqual([false, false, false]);
      act(() => { scene.undo(); });
      expect(['p', 'q', 'fx'].map((id) => scene.get(asNodeId(id))?.hidden ?? 'shown')).toEqual([true, true, 'shown']);
      expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['a', 'b']);
    });
  });
});

it('visits the requested page when the workspace is first measured', () => {
  const scene = continuous();
  createPageRun(scene, [{ id: 'a', width: 500, height: 600 }, { id: 'b', width: 100, height: 600 }]);
  const set = vi.fn();
  const { result, rerender } = renderHook((dims) => usePages(scene, VIEW, dims, set),
    { initialProps: { width: 0, height: 0 } });
  act(() => result.current.goTo('b'));
  expect(set).not.toHaveBeenCalled();
  rerender(DIMS);
  expect(set).toHaveBeenCalledTimes(1);
  expect(result.current.shown?.id).toBe('b');
});

it.each([100, 0])('steps beyond an explicitly visited page of width %s', (width) => {
  const scene = continuous();
  createPageRun(scene, [
    { id: 'a', width: 500, height: 600 },
    { id: 'b', width, height: width === 0 ? 0 : 600 },
    { id: 'c', width: 500, height: 600 },
  ]);
  let view = VIEW;
  const { result, rerender } = renderHook(() =>
    usePages(scene, view, { width: 1200, height: 600 }, (next) => { view = next; }));
  act(() => result.current.goTo('b'));
  rerender();
  expect(result.current.shown?.id).toBe('b');
  act(() => result.current.step(1));
  rerender();
  expect(result.current.shown?.id).toBe('c');
});

it('excludes a hidden page from implicit navigation and settling', () => {
  vi.useFakeTimers();
  const scene = continuous();
  createPageRun(scene, [{ id: 'a', width: 100, height: 100 }, { id: 'b', width: 100, height: 100 }]);
  const hidden = placedPagesOf(scene)[1]!;
  scene.setHidden(pageNodeOf(scene, 'b')!, true);
  const view = { x: hidden.x, y: hidden.y, scale: { x: 1, y: 1 } };
  const setView = vi.fn();
  const { result } = renderHook(() => usePages(scene, view, { width: 100, height: 100 }, setView, { paging: 'single', padding: 0 }));
  expect(result.current.current).toBeNull();
  expect(result.current.shown?.id).toBe('a');
  vi.advanceTimersByTime(150);
  expect(setView.mock.lastCall?.[0].x).toBe(0);
});

it('retargets a traveling visit when its page moves and resizes', () => {
  const scene = continuous();
  createPageRun(scene, [{ id: 'a', width: 1000, height: 600 }, { id: 'b', width: 100, height: 600 }]);
  let view = VIEW;
  let target: View | null = null;
  const sink = {
    set: (next: View) => { view = next; target = null; },
    animate: vi.fn((next: View) => { target = next; }),
    animationTarget: () => target,
  };
  const { result, rerender } = renderHook(() => usePages(scene, view, DIMS, sink));
  act(() => {
    result.current.goTo('b');
    result.current.move('b', 0);
  });
  expect(sink.animate).toHaveBeenCalledTimes(2);
  view = { ...VIEW, x: VIEW.x + 10 };
  rerender();
  expect(result.current.shown?.id).toBe('b');
  act(() => result.current.resize('b', { width: 160, height: 400 }));
  expect(sink.animate).toHaveBeenCalledTimes(3);
  view = sink.animate.mock.lastCall![0];
  target = null;
  rerender();
  expect(result.current.shown?.id).toBe('b');
  act(() => result.current.goTo('a'));
  sink.set({ ...view, x: view.x - 1e6 });
  rerender();
  expect(result.current.shown?.id).toBe('a');
  act(() => result.current.move('b', 1));
  expect(sink.animate).toHaveBeenCalledTimes(4);
});

it('keeps hidden runs and layers in the layout without navigating to them', () => {
  const scene = continuous();
  const run = createPageRun(scene, [{ id: 'a', width: 100, height: 100 }]);
  const setView = vi.fn();
  const { result } = renderHook(() => usePages(scene, VIEW, DIMS, setView));
  const placed = result.current.placed;
  expect(result.current.visible).toBe(placed);
  for (const toggle of [(hidden: boolean) => scene.setHidden(run, hidden), (hidden: boolean) => scene.setLayerVisible('main', !hidden)]) {
    act(() => { toggle(true); });
    expect(result.current.placed).toBe(placed);
    expect(result.current.visible).toEqual([]);
    expect(result.current.shown).toBeNull();
    act(() => result.current.step(1));
    expect(setView).not.toHaveBeenCalled();
    act(() => { toggle(false); });
    expect(result.current.visible).toBe(placed);
  }
});
