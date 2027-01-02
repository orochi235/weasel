import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { pathAnchorPoints, polygonFromPoints, type PolygonPath } from '@weasel-js/geom';
import type { ActionDeps, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { DepRegistryProvider, useDepRegistry } from '@weasel-js/routing/react';
import {
  IDENTITY_POSE_COMPOSITION, createScene, defaultCommitAdapter, nodeAsShown, publishPreviews, type EditAnchorsDep,
  type NodeId, type PathEditExtension, type SelectionApi, type AnyScene,
} from '@weasel-js/core';
import {
  useEditAnchorsDepSourceForTests as useEditAnchorsDepSource, type EditAnchorsStateRef,
} from '@weasel-js/core/test-seams';
import { editAnchorsAction } from './editAnchors';

type Data = Record<string, unknown>;

const square = (x: number) =>
  polygonFromPoints([{ x, y: 0 }, { x: x + 10, y: 0 }, { x: x + 10, y: 10 }, { x, y: 10 }]) as PolygonPath;

/** A path in edit mode beside two others, with an extension whose every edit tags the path, paints the second and
 *  removes the third. */
function setup() {
  const scene = createScene<Data, 'main', PolygonPath>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: square(0), data: {} });
  const painted = scene.add({ kind: 'mark', layer: 'main', pose: square(20), data: { color: 'blue' } });
  const doomed = scene.add({ kind: 'mark', layer: 'main', pose: square(40), data: {} });
  const extension: PathEditExtension = {
    id: 'test:others',
    finishEdit: (_node, path) => ({
      path,
      data: { tagged: true },
      others: [{ id: painted, data: { color: 'red' } }, { id: doomed, remove: true }],
    }),
  };
  const state: EditAnchorsStateRef = {
    getEditingId: () => id,
    getStoredId: () => id,
    setEditingId: () => {},
    getSelectedAnchors: () => new Set(),
    setSelectedAnchors: () => {},
    getMarquee: () => null,
    setMarquee: () => {},
    getSelectedMark: () => null,
    setSelectedMark: () => {},
    getExtensions: () => [extension],
    getHandleLocks: () => null,
    setHandleLocks: () => {},
  };
  const loose = scene as unknown as AnyScene;
  const adapter = {
    applyOps: (ops: Parameters<typeof scene.applyBatch>[0], label = '') => {
      scene.applyBatch(ops, label, defaultCommitAdapter(loose));
    },
  };
  const selection = { current: [id] as NodeId[] } as unknown as SelectionApi;
  const { result } = renderHook(() => {
    useEditAnchorsDepSource(loose, selection, adapter, state);
    return useDepRegistry();
  }, { wrapper: ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children) });
  const dep = () => (result.current.get as (key: string) => EditAnchorsDep)('editAnchors');
  const deps = () => ({ editAnchors: dep(), selection: { get: () => [id] } }) as unknown as ActionDeps;
  const ctx = (x: number, y: number): InvocationCtx => ({
    world: { x, y },
    screen: { x, y },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: deps(),
    drag: { start: { x: 0, y: 0 }, current: { x, y }, delta: { x, y }, affordance: { kind: 'anchor:0' } },
  });
  // The canvas publishes what is in flight to the scene; the handle stands in for the dispatcher's map.
  let inFlight = new Map<string, OngoingHandle>();
  const listeners = new Set<() => void>();
  const stop = publishPreviews(scene, {
    inFlight: () => inFlight,
    subscribe: (l: () => void) => { listeners.add(l); return () => listeners.delete(l); },
  } as never);
  const notify = () => { for (const l of listeners) l(); };
  const press = () => {
    const handle = (editAnchorsAction.invoker as OngoingInvoker).start(ctx(0, 0), undefined);
    handle.onMove!(ctx(-5, -5));
    inFlight = new Map([['drag', handle]]);
    notify();
    return {
      handle,
      end: (how: 'commit' | 'cancel') => {
        handle.onEnd!(ctx(-5, -5), how);
        inFlight = new Map();
        notify();
      },
    };
  };
  const shown = (nid: NodeId) => nodeAsShown(scene.overrides, scene.get(nid)!);
  return { scene, id, painted, doomed, press, shown, stop };
}

describe('an anchor drag whose extension changes other nodes', () => {
  it('previews the data it sets, another node\'s data and a removal as the commit leaves them', () => {
    const t = setup();
    const { handle, end } = t.press();
    expect([...handle.previewIds!()!]).toContain(t.painted);
    expect(handle.previewData!(t.id)?.value).toMatchObject({ tagged: true });
    expect(handle.previewData!(t.painted)?.value).toMatchObject({ color: 'red' });
    expect([...handle.previewRemoves!()!]).toEqual([t.doomed]);
    // The scene shows them too: the tag, the paint, and the removed node hidden.
    expect(t.shown(t.id).data).toMatchObject({ tagged: true });
    expect(t.shown(t.painted).data).toMatchObject({ color: 'red' });
    expect(t.shown(t.doomed).hidden).toBe(true);
    const previewed = pathAnchorPoints(handle.previewPose!(t.id) as PolygonPath);
    end('commit');
    expect(pathAnchorPoints(t.scene.get(t.id)!.pose)).toEqual(previewed);
    expect(t.scene.get(t.id)!.data).toMatchObject({ tagged: true });
    expect(t.scene.get(t.painted)!.data).toMatchObject({ color: 'red' });
    expect(t.scene.get(t.doomed)).toBeUndefined();
    t.stop();
  });

  it('shows all three as they were once canceled', () => {
    const t = setup();
    const { end } = t.press();
    end('cancel');
    expect(t.scene.get(t.id)!.data).toEqual({});
    expect(t.shown(t.id).data).toEqual({});
    expect(t.shown(t.painted).data).toEqual({ color: 'blue' });
    expect(t.shown(t.doomed).hidden).toBeFalsy();
    expect(pathAnchorPoints(t.scene.get(t.id)!.pose)[0]).toEqual({ x: 0, y: 0 });
    t.stop();
  });
});
