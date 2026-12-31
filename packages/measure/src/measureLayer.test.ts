import { describe, it, expect } from 'vitest';
import { type AnyScene, createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { DrawCommand } from '@weasel-js/renderer';
import { createMeasurements } from './measurements';
import { measureNode } from './measurement';
import { createMeasureLayer } from './measureLayer';
import { MEASURE_ACTION_IDS } from './actionIds';
import { setup } from './testing/rig';

/** The centers of the handle squares `cmds` draws, in screen px. */
function handleCenters(cmds: readonly DrawCommand[]): { x: number; y: number }[] {
  return cmds.flatMap((c) => {
    if (c.kind !== 'path' || !c.fill) return [];
    const r = c.path as { kind: string; x: number; y: number; width: number; height: number };
    return r.kind === 'rect' ? [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }] : [];
  });
}

describe('createMeasureLayer', () => {
  it("draws the picked measurement's handles where a gesture's override shows its ends", () => {
    const scene = createScene<object, 'notes', RectPose>({ systemLayers: [{ id: 'notes', annotation: true }] });
    const any = scene as unknown as AnyScene;
    const id = any.mintId();
    any.add(measureNode(id, 'notes', { x: 0, y: 0 }, { x: 10, y: 0 }) as never);
    const ms = createMeasurements({ layer: 'notes' });
    ms.picked.set(id as NodeId);
    any.overrides.set(id as NodeId, {
      data: () => ({ measure: { start: { x: 0, y: 0 }, end: { x: 40, y: 30 } } }),
    });
    const layer = createMeasureLayer(any, ms);
    const cmds = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 }) as DrawCommand[];
    const centers = handleCenters(cmds);
    expect(centers).toHaveLength(2);
    expect(centers[1]!.x).toBeCloseTo(40, 3);
    expect(centers[1]!.y).toBeCloseTo(30, 3);
  });

  it('draws no handles on a picked measurement that is locked or on a locked layer, which no drag can edit', () => {
    const scene = createScene<object, 'notes', RectPose>({ systemLayers: [{ id: 'notes', annotation: true }] });
    const any = scene as unknown as AnyScene;
    const id = any.mintId();
    any.add(measureNode(id, 'notes', { x: 0, y: 0 }, { x: 10, y: 0 }) as never);
    const ms = createMeasurements({ layer: 'notes' });
    ms.picked.set(id as NodeId);
    const layer = createMeasureLayer(any, ms);
    const handles = () => handleCenters(
      layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 }) as DrawCommand[],
    );
    expect(handles()).toHaveLength(2);
    scene.setLocked(id as never, true);
    expect(handles()).toEqual([]);
    scene.setLocked(id as never, false);
    scene.setLayerLocked('notes', true);
    expect(handles()).toEqual([]);
  });

  it('shows and claims nothing in a view that leaves the layer out, and both in one beside it that paints it', () => {
    const { scene, ms, deps, press, measure, run, enabled, ids } = setup();
    measure({ x: 0, y: 0 }, { x: 40, y: 0 });
    const id = ids()[0]!;
    const layer = createMeasureLayer(scene as unknown as AnyScene, ms);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const dims = { width: 100, height: 100, dpr: 1 };
    const drawnBy = (paints: boolean) => ({ getChromeState: () => ({ layerIsPainted: () => paints }) });
    const drawn = (paints: boolean) => layer.draw(drawnBy(paints), view, dims) as DrawCommand[];
    const hit = (paints: boolean) => layer.hitTest!(20, 0, drawnBy(paints), view, dims, () => true);
    expect(handleCenters(drawn(true))).toHaveLength(2);
    expect(hit(true)).not.toBeNull();
    expect(drawn(false)).toEqual([]);
    expect(hit(false)).toBeNull();

    let paints = false;
    deps['view'] = { get: () => view, set: () => {}, layerIsPainted: () => paints };
    run(MEASURE_ACTION_IDS.pickAt, { press: { x: 20, y: 0 } });
    expect(ms.picked.get()).toBeNull();
    expect(enabled(MEASURE_ACTION_IDS.measure).enabled).toBe(false);
    paints = true;
    run(MEASURE_ACTION_IDS.pickAt, { press: { x: 20, y: 0 } });
    expect(ms.picked.get()).toBe(id);
    expect(enabled(MEASURE_ACTION_IDS.measure).enabled).toBe(true);
    const g = press(MEASURE_ACTION_IDS.measure, { x: 0, y: 50 });
    paints = false;
    g.end({ x: 40, y: 50 });
    expect(ids()).toEqual([id]);
  });
});
