import { describe, it, expect, vi } from 'vitest';
import { act } from '@testing-library/react';
import { createPointerStore } from '@weasel-js/routing/react';
import { createSnapOutcomeStore, pathSnapSource, type SnapDep } from '@weasel-js/core';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import {
  gridSnapSourceForTests as gridSource, sceneOfPathsForTests as sceneOfPaths, snapSessionDepForTests as sessionDep,
} from '@weasel-js/core/test-seams';
import { NO_MODS, setup } from './testing/penHarness';

// The real layer, recorded: the pen keeps its state to itself, and the one
// place it hands that object out is to the preview layer that paints from it.
vi.mock('./penPreviewLayer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./penPreviewLayer')>();
  return { ...actual, createPenPreviewLayer: vi.fn(actual.createPenPreviewLayer) };
});

describe('usePenTool', () => {
  describe('rubber band and close hint', () => {
    const at = (x: number, y: number) => ({ world: { x, y }, viewId: null });

    it('trails the pointer once an anchor is placed, through the snap dep', () => {
      const pointer = createPointerStore();
      const p = setup({ deps: { pointer }, snap: [gridSource(10)] });
      act(() => { pointer.set(at(33, 80)); });
      expect(p.scratch.cursor).toBeNull();
      p.click(0, 0);
      act(() => { pointer.set(at(52, 80)); });
      expect(p.scratch.cursor).toEqual({ x: 50, y: 80 });
      act(() => { pointer.set(null); });
      expect(p.scratch.cursor).toBeNull();
    });

    it('hints the close while the pointer is on the first anchor of three or more', () => {
      const pointer = createPointerStore();
      const p = setup({ deps: { pointer }, closeHitRadius: 8 });
      const cursor = p.tool.cursor as () => string;
      p.click(0, 0); p.click(100, 0);
      act(() => { pointer.set(at(2, 2)); });
      expect(p.scratch.closeHintActive).toBe(false);
      p.click(100, 100);
      act(() => { pointer.set(at(3, 3)); });
      expect(p.scratch.closeHintActive).toBe(true);
      expect(cursor()).toBe('pointer');
      act(() => { pointer.set(at(40, 40)); });
      expect(p.scratch.closeHintActive).toBe(false);
    });

    it('ends the rubber band on the first anchor where a snap brings the pointer into its reach', () => {
      const pointer = createPointerStore();
      const p = setup({ deps: { pointer }, closeHitRadius: 8, snap: [gridSource(10)] });
      p.click(0, 0); p.click(100, 0); p.click(100, 100);
      // Off the grid, so the snap lands beside the first anchor rather than on it.
      Object.assign(p.scratch.current!.anchors[0], { x: 3, y: 3 });
      act(() => { pointer.set(at(-4.5, -4.5)); });
      expect(p.scratch.closeHintActive).toBe(true);
      expect(p.scratch.cursor).toEqual({ x: 3, y: 3 });
    });

    it('hints a close where an open end beside the first anchor is nearer, and the click closes', () => {
      const pointer = createPointerStore();
      const p = setup({ deps: { pointer }, closeHitRadius: 8, paths: { b: pathFromD('M 12 0 L 40 -40') as PolygonPath } });
      p.click(0, 0); p.click(100, 100); p.click(0, 100);
      act(() => { pointer.set(at(6, 0)); });
      expect(p.scratch.closeHintActive).toBe(true);
      p.click(6, 0);
      expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
      expect(p.inserted).toEqual([]);
    });

    it('snaps at the zoom of the view the pointer is in, whichever the pen was last pressed in', () => {
      const pointer = createPointerStore();
      // Interior anchors 5 from where the pointer rests: within the 8px reach at 1x, past it at 4x.
      const targets = sceneOfPaths([pathFromD('M 100 -50 L 100 0 L 100 50 M 200 -50 L 200 0 L 200 50') as PolygonPath]);
      const sources = [pathSnapSource({ only: ['anchor'] })];
      const zoomed = { get: () => ({ x: 0, y: 0, scale: { x: 4, y: 4 } }), set: () => {} };
      const root = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), set: () => {} };
      const dep: SnapDep = { begin: (req) => sessionDep(targets, sources, req.viewId === 'inset' ? 4 : 1).begin(req) };
      const viewFor = (id: string | null) => (id === 'inset' ? zoomed : root);
      const p = setup({ deps: { pointer, snap: dep, rootView: { viewFor } } });
      const place = p.actionOf('pen.placeAnchor').invoker;
      if (place?.timing !== 'immediate') throw new Error('pen.placeAnchor is not immediate');
      const clickIn = (viewId: 'inset' | null, x: number, y: number) => act(() => {
        // A view hands its gestures a snap dep naming itself, as `<CanvasView>` does.
        const snap: SnapDep = viewId === null ? dep : { begin: (req) => dep.begin(req.viewId !== undefined ? req : { ...req, viewId }) };
        place.run({ ...p.deps, view: viewFor(viewId), snap } as never, { press: { x, y } } as never);
      });
      const hover = (viewId: 'inset' | null, x: number, y: number) => {
        act(() => { pointer.set({ world: { x, y }, viewId }); });
        return { ...p.scratch.cursor! };
      };
      const placed = () => p.scratch.current!.anchors.at(-1);

      clickIn(null, 0, 0);
      expect(hover('inset', 105, 0)).toEqual({ x: 105, y: 0 });
      expect(hover(null, 105, 0)).toEqual({ x: 100, y: 0 });
      clickIn('inset', 105, 0);
      expect(placed()).toEqual({ x: 105, y: 0 });
      expect(hover(null, 205, 0)).toEqual({ x: 200, y: 0 });
      expect(hover('inset', 205, 0)).toEqual({ x: 205, y: 0 });
      clickIn(null, 205, 0);
      expect(placed()).toEqual({ x: 200, y: 0 });
    });

    it('a handle drag keeps the snap marks of its first move', () => {
      const pointer = createPointerStore();
      const store = createSnapOutcomeStore();
      // The test grid draws no marks; an anchor target does.
      const target = sceneOfPaths([pathFromD('M 130 30 L 200 200') as PolygonPath]);
      const p = setup({ deps: { pointer, snap: sessionDep(target, [pathSnapSource({ only: ['anchor'] })], 1, store) } });
      p.click(0, 0);
      act(() => { pointer.set(at(33, 7)); });
      const invoker = p.actionOf('pen.dragHandle').invoker;
      if (invoker?.timing !== 'ongoing') throw new Error('pen.dragHandle is not ongoing');
      const world = { x: 127, y: 33 };
      act(() => {
        invoker.start({
          world, screen: world, modifiers: NO_MODS, deps: p.deps,
          drag: { start: { x: 100, y: 0 }, current: world, delta: { x: 27, y: 33 } },
        });
      });
      expect(p.scratch.current!.anchors[1].outHandle).toEqual({ x: 130, y: 30 });
      expect(store.get().length).toBeGreaterThan(0);
    });

    it('stops trailing once the path is finished or discarded', () => {
      const pointer = createPointerStore();
      const p = setup({ deps: { pointer } });
      p.click(0, 0); p.click(100, 0);
      p.escape();
      act(() => { pointer.set(at(10, 10)); });
      expect(p.scratch.cursor).toBeNull();
      p.click(0, 0);
      p.deactivate();
      act(() => { pointer.set(at(20, 20)); });
      expect(p.scratch.cursor).toBeNull();
    });
  });
});
