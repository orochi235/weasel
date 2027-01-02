import { describe, it, expect } from 'vitest';
import { ActionDisabledReason } from '@weasel-js/routing';
import type { AnyScene } from '@weasel-js/core';
import { MEASURE_ACTION_IDS } from './actionIds';
import { measurementOf } from './measurement';
import { gridSource, sessionDep } from './testing/snapDep';
import { onHit, setup } from './testing/rig';

describe('editing a measurement', () => {
  it("moves the picked measurement's end, snapped, as one undo step", () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    rig.deps['snap'] = sessionDep(rig.scene as unknown as AnyScene, [gridSource(10)]);
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { x: 61, y: 19 }, { affordance: onHit({ id: id!, part: 'end' }) });
    expect(rig.ends(id!)).toEqual({ start: { x: 0, y: 0 }, end: { x: 60, y: 20 } });
    expect(rig.pose(id!)).toEqual({ x: 0, y: 0, width: 60, height: 20 });
    rig.scene.undo();
    expect(rig.ends(id!)).toEqual({ start: { x: 0, y: 0 }, end: { x: 50, y: 0 } });
  });

  it('keeps the offset from a press beside the end rather than jumping the end to the pointer', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    rig.deps['snap'] = sessionDep(rig.scene as unknown as AnyScene, []);
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 53, y: 2 }, { x: 63, y: 9 }, { affordance: onHit({ id: id!, part: 'end' }) });
    expect(rig.ends(id!)).toEqual({ start: { x: 0, y: 0 }, end: { x: 60, y: 7 } });
  });

  it('records no undo step for an end or a whole drag that ends where it started', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { x: 50, y: 0 }, { affordance: onHit({ id: id!, part: 'end' }) });
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 25, y: 0 }, { x: 25, y: 0 }, { affordance: onHit({ id: id!, part: 'line' }) });
    rig.scene.undo();
    expect(rig.ids()).toEqual([]);
  });

  it('keeps a measurement whose end is dragged onto its other end as it was, as adding one refuses no length', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    rig.deps['snap'] = sessionDep(rig.scene as unknown as AnyScene, [gridSource(10)]);
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 0, y: 0 }, { x: 52, y: 1 }, { affordance: onHit({ id: id!, part: 'start' }) });
    expect(rig.ends(id!)).toEqual({ start: { x: 0, y: 0 }, end: { x: 50, y: 0 } });
  });

  it('previews an end dragged onto the other end as the measurement release keeps', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 0, y: 0 }, { affordance: onHit({ id: id!, part: 'start' }) });
    g.move({ x: 50, y: 0 });
    expect(g.handle.previewData?.(id!)?.value).toEqual(rig.scene.get(id as never)!.data);
    expect(g.handle.previewPose?.(id!)).toEqual(rig.pose(id!));
    g.move({ x: 10, y: 5 });
    expect((g.handle.previewData?.(id!)?.value as { measure: { start: unknown } }).measure.start).toEqual({ x: 10, y: 5 });
    g.end({ x: 50, y: 0 });
    expect(rig.ends(id!)).toEqual({ start: { x: 0, y: 0 }, end: { x: 50, y: 0 } });
  });

  it("holds a dragged end's angle about the other end with Shift, as drawing does", () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    const angle = () => measurementOf(rig.scene.get(id as never))!.angle;
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { x: 50, y: 20 }, { shift: true, affordance: onHit({ id: id!, part: 'end' }) });
    expect(angle()).toBeCloseTo(-Math.PI / 12, 12);
    expect(rig.ends(id!)!.start).toEqual({ x: 0, y: 0 });
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 0, y: 0 }, { x: 10, y: 40 }, {
      shift: true, params: () => ({ angleStep: Math.PI / 4 }), affordance: onHit({ id: id!, part: 'start' }),
    });
    expect(angle()).toBeCloseTo(Math.PI / 4, 12);
  });

  it("holds a dragged end to the measurements' shared step, read as the drag runs", () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    const angle = () => measurementOf(rig.scene.get(id as never))!.angle;
    rig.ms.angleStep?.set(Math.PI / 4);
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { x: 50, y: 40 }, { shift: true, affordance: onHit({ id: id!, part: 'end' }) });
    expect(angle()).toBeCloseTo(-Math.PI / 4, 12);
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 50, y: -50 }, { affordance: onHit({ id: id!, part: 'end' }) });
    g.move({ x: 50, y: -20 }, true);
    rig.ms.angleStep?.set(Math.PI / 2);
    g.end({ x: 50, y: -20 }, 'commit', true);
    expect(angle()).toBeCloseTo(-Math.PI / 2, 12);
  });

  it('carries the whole measurement when the drag starts on its line', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 25, y: 0 }, { x: 35, y: 5 }, { affordance: onHit({ id: id!, part: 'line' }) });
    expect(rig.ends(id!)).toEqual({ start: { x: 10, y: 5 }, end: { x: 60, y: 5 } });
  });

  it('carries an unpicked measurement rather than stretching it', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
    const [id] = rig.ids();
    rig.ms.picked.set(null);
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { x: 60, y: 0 }, { affordance: onHit({ id: id!, part: 'end' }) });
    expect(rig.ends(id!)).toEqual({ start: { x: 10, y: 0 }, end: { x: 60, y: 0 } });
    expect(rig.ms.picked.get()).toBe(id);
  });

  it('deletes the current measurement and clears them all, each undoable', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 0 }, { x: 20, y: 0 });
    rig.run(MEASURE_ACTION_IDS.delete);
    expect(rig.ids()).toHaveLength(1);
    rig.scene.undo();
    expect(rig.ids()).toHaveLength(2);
    rig.run(MEASURE_ACTION_IDS.clear);
    expect(rig.ids()).toEqual([]);
    rig.scene.undo();
    expect(rig.ids()).toHaveLength(2);
  });

  it('declines to unpick a pick the scene no longer holds, so Escape reaches the ambient escape', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    expect(rig.enabled(MEASURE_ACTION_IDS.unpick).enabled).toBe(true);
    rig.scene.undo();
    expect(rig.ms.picked.get()).not.toBeNull();
    expect(rig.enabled(MEASURE_ACTION_IDS.unpick)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
  });

  it('drops the pick on unpick, and declines with nothing picked', () => {
    const rig = setup();
    expect(rig.enabled(MEASURE_ACTION_IDS.unpick).enabled).toBe(false);
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.run(MEASURE_ACTION_IDS.unpick);
    expect(rig.ms.picked.get()).toBeNull();
  });

  it('keeps the pick when the canvas refuses a drawing, a deletion, or a clear', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 20 }, { x: 10, y: 20 });
    const [older] = rig.ids();
    rig.ms.picked.set(older!);
    rig.deps['applyOps'] = () => false;
    rig.measure({ x: 0, y: 40 }, { x: 10, y: 40 });
    expect(rig.ms.picked.get()).toBe(older);
    rig.run(MEASURE_ACTION_IDS.delete);
    expect(rig.ms.picked.get()).toBe(older);
    rig.run(MEASURE_ACTION_IDS.clear);
    expect(rig.ms.picked.get()).toBe(older);
    expect(rig.ids()).toHaveLength(2);
  });

  it('holds a dragged end about the other end as it is now, when that one moves mid-drag', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 0 });
    const [id] = rig.ids();
    const params = () => ({ angleStep: Math.PI / 2 });
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 100, y: 0 }, { params, affordance: onHit({ id: id!, part: 'end' }) });
    g.move({ x: 110, y: 0 }, true);
    rig.scene.update(id as never, { data: { measure: { start: { x: 0, y: 10 }, end: { x: 100, y: 0 } } } });
    g.move({ x: 120, y: 2 }, true);
    expect((g.handle.previewData?.(id!)?.value as { measure: { end: { y: number } } }).measure.end.y).toBeCloseTo(10, 9);
    g.end({ x: 120, y: 2 }, 'commit', true);
    expect(rig.ends(id!)!.start).toEqual({ x: 0, y: 10 });
    expect(rig.ends(id!)!.end.y).toBeCloseTo(10, 9);
  });
});
