import { describe, expect, it } from 'vitest';
import { countPathAnchors, polylineFromPoints, type PolygonPath } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { createScene, defaultCommitAdapter, IDENTITY_POSE_COMPOSITION, type AnyScene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { createGirthActions, GIRTH_DRAG_ID } from './girthActions';
import { LINE, setup, VIEW } from './girthTool.fixture';

type Tool = ReturnType<typeof setup>;
const restyle = (t: Tool, stroke: Record<string, unknown>) => {
  const data = t.data();
  t.scene.update(t.line, { data: { ...data, stroke: { ...data.stroke!, ...stroke } } });
};

describe('a Girth drag on a stroke that changes under it', () => {
  it('commits its width onto the stroke as it stands, other widths and an inserted anchor included', () => {
    const t = setup();
    t.drag([[100, 2], [100, 10]], { peek: (h) => {
      restyle(t, { paint: { color: '#f00' }, width: 6, vertexWidths: [12, NaN] });
      expect((h.previewData?.(t.line) as { stroke: { width: number } }).stroke.width).toBe(6);
    } });
    expect(t.data().stroke).toEqual({ paint: { color: '#f00' }, width: 6, vertexWidths: [12, 20] });

    const u = setup();
    u.drag([[50, 2], [50, 10]], { alt: true, peek: () => restyle(u, { paint: { color: '#f00' }, vertexWidths: [12, NaN] }) });
    expect(u.data().stroke!.paint).toEqual({ color: '#f00' });
    expect(countPathAnchors(u.data().path!)).toBe(3);
    // Halfway from 6 at the start to the stroke's own 2.
    expect(u.widths()).toEqual([12, { left: 4, right: 10 }, NaN]);
  });

  it('writes and shows nothing once the stroke is deleted, locked, hidden, or reshaped', () => {
    const changes: [string, (t: Tool) => void][] = [
      ['locked', (t) => t.scene.setLocked(t.line, true)],
      ['hidden', (t) => t.scene.setHidden(t.line, true)],
      ['reshaped', (t) => t.scene.update(t.line, { data: { ...t.data(), path: polylineFromPoints([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]) } })],
    ];
    for (const [name, change] of changes) {
      const t = setup();
      t.drag([[100, 2], [100, 10]], { peek: (h) => {
        change(t);
        expect(h.previewIds?.(), name).toBeNull();
        expect(t.marks(), name).toEqual([]);
      } });
      expect(t.widths(), name).toBeUndefined();
      expect(t.marks(), name).toEqual([]);
    }
  });

  it('leaves no marks for a deleted stroke when it cancels, nor brings them back with the stroke', () => {
    const t = setup();
    t.drag([[100, 2], [100, 10]], { reason: 'cancel', peek: () => t.scene.remove(t.line) });
    expect(t.marks()).toEqual([]);
    t.scene.undo();
    expect(t.marks()).toEqual([]);
  });

  it('goes on editing while the scene shows its own preview, on a node whose pose is its path', () => {
    const scene = createScene<unknown, 'main', PolygonPath>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: LINE as PolygonPath, data: { stroke: { paint: { color: '#000' }, width: 4 } } });
    const loose = scene as unknown as AnyScene;
    const deps = {
      scene: loose, view: { get: () => VIEW }, applyOps: (ops: Op[], label?: string) => scene.applyBatch(ops, label ?? '', defaultCommitAdapter(loose)),
    } as never;
    const drag = createGirthActions({ focus: () => null, setFocus: () => {}, reachPx: () => 6 }).find((a) => a.id === GIRTH_DRAG_ID)!;
    const at = (y: number) => ({
      world: { x: 50, y }, screen: { x: 50, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps,
      drag: { start: { x: 50, y: 2 }, current: { x: 50, y }, delta: { x: 0, y: y - 2 } },
    }) as InvocationCtx;
    const handle = (drag.invoker as OngoingInvoker).start(at(2), undefined);
    handle.onMove?.(at(6));
    // As the canvas publishes a drag's preview: the inserted anchor is in the pose the scene now shows.
    const shown = scene.overrides.hold();
    shown.set([[id, handle.previewPose!(id) as PolygonPath]]);
    handle.onEnd?.(at(10), 'commit');
    shown.drop();
    expect((scene.get(id)!.data as { stroke: Stroke }).stroke.vertexWidths).toEqual([NaN, 20, NaN]);
  });
});
