import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  asNodeId, createPageRun, createScene, layoutPages, type PlacedPage, type RectPose,
} from '@weasel-js/core';
import { createSnapSession2dForTests } from '@weasel-js/core/test-seams';
import { usePageGrid } from './usePageGrid';

const base = { page: { width: 100, height: 80 }, spacing: 10, background: '#ffffff', accentEvery: 5 };

describe('usePageGrid', () => {
  it('returns no layer or source when off, stable ones when on', () => {
    const off = renderHook(() => usePageGrid({ ...base, visible: false, snap: false }));
    expect(off.result.current.layer).toBeUndefined();
    expect(off.result.current.source).toBeUndefined();

    const on = renderHook(() => usePageGrid({ ...base, page: { ...base.page }, visible: true, snap: true }));
    const first = on.result.current;
    expect(first.layer).toBeDefined();
    expect(first.source).toBeDefined();
    on.rerender();
    expect(on.result.current.layer).toBe(first.layer);
    expect(on.result.current.source).toBe(first.source);
  });

  it('rebuilds when the spacing changes', () => {
    const { result, rerender } = renderHook(
      (spacing: number) => usePageGrid({ ...base, spacing, visible: true, snap: true }),
      { initialProps: 10 },
    );
    const first = result.current;
    rerender(20);
    expect(result.current.layer).not.toBe(first.layer);
    expect(result.current.source).not.toBe(first.source);
  });

  describe('over several pages', () => {
    /** Two 100-wide pages, the second from x 105: off the first one's 10-unit lattice. */
    const PAGES = layoutPages([{ id: 'p1', width: 100, height: 80 }, { id: 'p2', width: 100, height: 80 }], { gap: 5 });
    function moved(page: 'p1' | 'p2', by: { x: number; y: number }, pages: readonly PlacedPage[] | null = PAGES) {
      const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      createPageRun(scene, [{ id: 'p1', width: 100, height: 80 }, { id: 'p2', width: 100, height: 80 }], { gap: 5 });
      scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'main', parent: asNodeId(page), pose: { x: 60, y: 20, width: 20, height: 20 }, data: {} });
      const { result } = renderHook(() => usePageGrid({ ...base, page: PAGES[0]!, ...(pages ? { pages } : {}), visible: false, snap: true }));
      const press = { x: (page === 'p1' ? 0 : 105) + 70, y: 30 };
      const session = createSnapSession2dForTests({
        scene: scene as never, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, sources: [result.current.source!], gesture: 'move', press, ids: ['a'],
      });
      const { point } = session.at({ x: press.x + by.x, y: press.y + by.y }, { suspend: false, constrain: false });
      return point.x - 10;
    }

    it('snaps a shape to the grid of the page it is on, whichever page is shown', () => {
      expect(moved('p1', { x: 4, y: 0 })).toBeCloseTo(60, 6);
      expect(moved('p2', { x: 4, y: 0 })).toBeCloseTo(165, 6);
      expect(moved('p2', { x: 4, y: 0 }, null)).not.toBeCloseTo(165, 6);
    });

    it('snaps one dragged to another page to the grid of the page it would land on', () => {
      expect(moved('p1', { x: 72, y: 0 })).toBeCloseTo(135, 6);
      expect(moved('p2', { x: -112, y: 0 })).toBeCloseTo(50, 6);
    });

    it('snaps a drawing on the pasteboard to the shown grid', () => {
      const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      createPageRun(scene, PAGES, { gap: 5, pasteboard: true });
      const { result } = renderHook(() => usePageGrid({ ...base, page: PAGES[0]!, pages: PAGES, visible: false, snap: true }));
      const session = createSnapSession2dForTests({
        scene: scene as never, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
        sources: [result.current.source!], gesture: 'point', press: { x: 140, y: 90 },
      });
      expect(session.at({ x: 143, y: 102 }, { suspend: false, constrain: false }).point).toEqual({ x: 140, y: 100 });
    });

    it('snaps what is drawn to the grid of the page holding its middle', () => {
      const { result } = renderHook(() => usePageGrid({ ...base, page: PAGES[0]!, pages: PAGES, visible: false, snap: true }));
      const session = createSnapSession2dForTests({
        scene: createScene({ systemLayers: [{ id: 'main' }] }) as never, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
        sources: [result.current.source!], gesture: 'point', press: { x: 0, y: 0 },
      });
      expect(session.at({ x: 143, y: 22 }, { suspend: false, constrain: false }).point).toEqual({ x: 145, y: 20 });
    });
  });

  it('starts its snap lines at the page corner', () => {
    const { result } = renderHook(() => usePageGrid({ ...base, page: { x: 3, y: 7, width: 100, height: 80 }, visible: true, snap: true }));
    const query = { gesture: 'point', probes: [{ id: 'pointer', at: { x: 4, y: 8 }, role: 'pointer' }], delta0: { x: 0, y: 0 } };
    const at = [...result.current.source!.collect(query as never)].map((t) => t.locus.at);
    expect(at).toContainEqual({ x: 3, y: 8 });
    expect(at).toContainEqual({ x: 4, y: 7 });
  });
});
