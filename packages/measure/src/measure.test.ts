import { describe, it, expect } from 'vitest';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { ActionDisabledReason, createActionDeps } from '@weasel-js/routing';
import {
  type AnyScene, createSnapReach2d, inkBoxes, isAnnotationLayer, isAnnotationNode, lastTransform, type NodeId, loadScene, type SnapCollect,
} from '@weasel-js/core';
import { MEASURE_ACTION_IDS } from './actionIds';
import { measureBetween, measureNode, measurementOf } from './measurement';
import { currentMeasureId, measureIds } from './measurements';
import { measureCommands } from './measureCommands';
import { measureEndSource } from './measureHit';
import { gridSource, sessionDep } from './testing/snapDep';
import { onHit, setup } from './testing/rig';
import type { DepRegistry } from '@weasel-js/routing/react';

type Pt = { x: number; y: number };

/** The measurement ends `measureEndSource` offers a pointer at `at`, `reach` world units out. */
function endsNear(scene: AnyScene, at: Pt, reach: number, reachPx?: number): Pt[] {
  const source = measureEndSource(reachPx === undefined ? {} : { reachPx });
  const q: SnapCollect = {
    gesture: 'point', probes: [{ id: 'pointer', at, role: 'pointer' }], delta0: { x: 0, y: 0 }, exclude: [],
    ...createSnapReach2d(source.reachPx ?? reach), scene,
  };
  return [...source.collect(q)].map((c) => c.locus.at);
}

describe('measureBetween', () => {
  it('reads the offset, its length, and its angle', () => {
    const m = measureBetween({ x: 1, y: 2 }, { x: 4, y: 6 });
    expect(m).toMatchObject({ dx: 3, dy: 4, distance: 5 });
    expect(m.angle).toBeCloseTo(-Math.atan2(4, 3), 12);
  });

  it('reads a line rising up and to the right as a positive angle, like a protractor', () => {
    expect(measureBetween({ x: 0, y: 0 }, { x: 10, y: -10 }).angle).toBeCloseTo(Math.PI / 4, 12);
    expect(measureBetween({ x: 0, y: 0 }, { x: -10, y: 0 }).angle).toBeCloseTo(Math.PI, 12);
  });

  it('reads a zero angle for a zero-length measurement', () => {
    expect(measureBetween({ x: 3, y: 3 }, { x: 3, y: 3 }).angle).toBe(0);
  });
});

describe('measuring', () => {
  it('adds each drag as a measurement node on the annotation layer, and picks it', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    rig.measure({ x: 100, y: 0 }, { x: 100, y: 50 });
    const [a, b] = rig.ids();
    expect(rig.ids()).toHaveLength(2);
    expect(isAnnotationNode(rig.scene, a!)).toBe(true);
    expect(measurementOf(rig.scene.get(a!))).toMatchObject({ dx: 30, dy: 40, distance: 50 });
    expect(rig.ms.picked.get()).toBe(b);
  });

  it('shows the drag in the draft while it runs, and clears it on release', () => {
    const rig = setup();
    const seen: unknown[] = [];
    const off = rig.ms.draft.subscribe(() => seen.push(rig.ms.draft.get()));
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    off();
    expect(seen).toContainEqual(expect.objectContaining({ dx: 30, dy: 40 }));
    expect(rig.ms.draft.get()).toBeNull();
  });

  it('snaps both ends through the snap dep', () => {
    const rig = setup();
    rig.deps['snap'] = sessionDep(rig.scene as unknown as AnyScene, [gridSource(10)]);
    rig.measure({ x: 2, y: 3 }, { x: 28, y: 41 });
    expect(rig.ends(rig.ids()[0]!)).toEqual({ start: { x: 0, y: 0 }, end: { x: 30, y: 40 } });
  });

  it("holds the angle to the binding's angleStep with Shift, 15° by default", () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 5 }, { shift: true });
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 70 }, { shift: true, params: () => ({ angleStep: Math.PI / 4 }) });
    const [flat, steep] = rig.ids().map((id) => measurementOf(rig.scene.get(id as never))!);
    expect(flat!.angle).toBeCloseTo(0, 12);
    expect(steep!.angle).toBeCloseTo(-Math.PI / 4, 12);
  });

  it('adds nothing for a canceled or zero-length drag', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 }, { release: 'cancel' });
    rig.measure({ x: 5, y: 5 }, { x: 5, y: 5 });
    expect(rig.ids()).toEqual([]);
    expect(rig.ms.draft.get()).toBeNull();
  });

  it('undoes an added measurement in one step', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    rig.scene.undo();
    expect(rig.ids()).toEqual([]);
  });
});

describe('picking and the current measurement', () => {
  it('picks the measurement under a click, and drops the pick on empty canvas', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 0 });
    rig.measure({ x: 0, y: 50 }, { x: 100, y: 50 });
    const [a, b] = rig.ids();
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 2 } });
    expect(rig.ms.picked.get()).toBe(a);
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 49 } });
    expect(rig.ms.picked.get()).toBe(b);
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 25 } });
    expect(rig.ms.picked.get()).toBeNull();
  });

  it('picks the measurement a click under another tool lands on, and keeps the pick when it lands on none', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 0 });
    rig.measure({ x: 0, y: 50 }, { x: 100, y: 50 });
    const [a] = rig.ids();
    rig.run(MEASURE_ACTION_IDS.pick, { affordance: onHit({ id: a!, part: 'line' }) });
    expect(rig.ms.picked.get()).toBe(a);
    expect(rig.selection.get()).toEqual([rig.box]);
    rig.run(MEASURE_ACTION_IDS.pick, {});
    expect(rig.ms.picked.get()).toBe(a);
  });

  it('picks the measurement under a click in a view flipped on x', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 0 });
    rig.deps.view = { get: () => ({ scale: { x: -1, y: 1 } }) };
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 2 } });
    expect(rig.ms.picked.get()).toBe(rig.ids()[0]);
  });

  it('passes over a hidden or locked measurement to the one under it', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 0 });
    rig.measure({ x: 0, y: 2 }, { x: 100, y: 2 });
    const [a, b] = rig.ids();
    rig.scene.setHidden(b!, true);
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 2 } });
    expect(rig.ms.picked.get()).toBe(a);
    rig.scene.setHidden(b!, false);
    rig.scene.setLocked(b!, true);
    rig.ms.picked.set(null);
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 2 } });
    expect(rig.ms.picked.get()).toBe(a);
  });

  it('acts on the picked measurement, else the newest', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 0 }, { x: 0, y: 20 });
    const [a, b] = rig.ids();
    rig.ms.picked.set(null);
    expect(currentMeasureId(rig.scene as unknown as AnyScene, rig.ms)).toBe(b);
    rig.ms.picked.set(a!);
    expect(currentMeasureId(rig.scene as unknown as AnyScene, rig.ms)).toBe(a);
  });

  it('keeps the newest measurement current when an older one is stacked over it, or edited', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 20 }, { x: 10, y: 20 });
    const [older, newer] = rig.ids() as [NodeId, NodeId];
    rig.drag(MEASURE_ACTION_IDS.drag, { x: 5, y: 20 }, { x: 5, y: 30 }, { affordance: onHit({ id: newer, part: 'line' }) });
    rig.ms.picked.set(null);
    rig.scene.reorder(older as never, 99);
    expect(rig.ids()).toEqual([newer, older]);
    const current = () => currentMeasureId(rig.scene as unknown as AnyScene, rig.ms);
    expect(current()).toBe(newer);
    rig.scene.setHidden(newer as never, true);
    expect(current()).toBe(older);
  });

  it('counts a measurement with no creation number as older than any drawn, and the topmost of those as newest', () => {
    const rig = setup();
    const plain = (id: string, y: number) =>
      rig.scene.add(measureNode(id as NodeId, 'notes', { x: 0, y }, { x: 10, y }));
    const current = () => currentMeasureId(rig.scene as unknown as AnyScene, rig.ms);
    plain('a', 0);
    plain('b', 10);
    expect(current()).toBe('b');
    rig.measure({ x: 0, y: 20 }, { x: 10, y: 20 });
    const drawn = rig.ms.picked.get();
    rig.ms.picked.set(null);
    plain('c', 30);
    expect(current()).toBe(drawn);
  });

  it('passes over a hidden measurement, or one on a hidden layer, for the current one', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 0 }, { x: 0, y: 20 });
    const [a, b] = rig.ids();
    const current = () => currentMeasureId(rig.scene as unknown as AnyScene, rig.ms);
    rig.ms.picked.set(b!);
    rig.scene.setHidden(b!, true);
    expect(current()).toBe(a);
    rig.scene.setHidden(a!, true);
    expect(current()).toBeNull();
    expect(rig.enabled(MEASURE_ACTION_IDS.delete)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
    rig.scene.setHidden(a!, false);
    rig.scene.setHidden(b!, false);
    rig.scene.setLayerVisible('notes', false);
    expect(current()).toBeNull();
    rig.run(MEASURE_ACTION_IDS.delete);
    expect(rig.ids()).toHaveLength(2);
  });

  it('deletes the measurement an id names, hidden or not, and refuses an id that names none', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 0 }, { x: 0, y: 20 });
    const [a, b] = rig.ids();
    rig.ms.picked.set(a!);
    rig.scene.setHidden(a!, true);
    expect(rig.enabled(MEASURE_ACTION_IDS.delete, { id: a })).toMatchObject({ enabled: true });
    rig.run(MEASURE_ACTION_IDS.delete, { id: a });
    expect(rig.ids()).toEqual([b]);
    expect(rig.ms.picked.get()).toBeNull();
    expect(rig.enabled(MEASURE_ACTION_IDS.delete, { id: rig.box })).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
    rig.run(MEASURE_ACTION_IDS.delete, { id: rig.box });
    expect(rig.ids()).toEqual([b]);
  });

  it('passes over a picked node moved off the measurements layer, for the current one', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: 0 });
    rig.measure({ x: 0, y: 0 }, { x: 0, y: 20 });
    const [a, b] = rig.ids();
    rig.ms.picked.set(a!);
    rig.scene.setLayer(a!, 'main');
    expect(currentMeasureId(rig.scene as unknown as AnyScene, rig.ms)).toBe(b);
    rig.run(MEASURE_ACTION_IDS.delete);
    expect(rig.scene.get(a!)).toBeDefined();
    expect(rig.scene.get(b!)).toBeUndefined();
  });

  it('leaves the content selection alone when a measurement is picked', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 100, y: 0 });
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: { x: 50, y: 1 } });
    expect(rig.selection.get()).toEqual([rig.box]);
  });
});

describe('transform by the measurement', () => {
  it('moves the selection by the picked measurement, as one undo step', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    rig.measure({ x: 0, y: 0 }, { x: 5, y: 0 });
    rig.ms.picked.set(rig.ids()[0]!);
    rig.run(MEASURE_ACTION_IDS.moveBy);
    expect(rig.pose(rig.box)).toMatchObject({ x: 30, y: 40 });
    expect(lastTransform(rig.scene)).toMatchObject({ kind: 'translate', dx: 30, dy: 40, lead: { to: { x: 30, y: 40 } } });
    rig.scene.undo();
    expect(rig.pose(rig.box)).toMatchObject({ x: 0, y: 0 });
  });

  it('moves and turns by a measurement as shown mid-edit, not as stored', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 0 });
    const [id] = rig.ids();
    // An end drag in flight shows the horizontal measurement as a diagonal.
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 30, y: 0 }, { affordance: onHit({ id: id!, part: 'end' }) });
    g.move({ x: 30, y: 40 });
    const data = g.handle.previewData?.(id!)?.value;
    const shown = { pose: g.handle.previewPose?.(id!), data: () => data };
    rig.scene.overrides.hold().show([[id as never, shown as never]]);
    expect(rig.enabled(MEASURE_ACTION_IDS.rotateBy).enabled).toBe(true);
    rig.run(MEASURE_ACTION_IDS.moveBy);
    expect(rig.pose(rig.box)).toMatchObject({ x: 30, y: 40 });
  });

  it('leaves Move by, Rotate by, and Delete unavailable while a drawing shows, and Delete to no other measurement', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    const g = rig.press(MEASURE_ACTION_IDS.measure, { x: 100, y: 100 });
    g.move({ x: 100, y: 150 });
    for (const id of [MEASURE_ACTION_IDS.moveBy, MEASURE_ACTION_IDS.rotateBy, MEASURE_ACTION_IDS.delete]) {
      expect(rig.enabled(id)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
    }
    rig.run(MEASURE_ACTION_IDS.moveBy);
    rig.run(MEASURE_ACTION_IDS.delete);
    expect(rig.pose(rig.box)).toMatchObject({ x: 0, y: 0 });
    expect(rig.ids()).toHaveLength(1);
    g.end({ x: 100, y: 150 });
    expect(rig.ids()).toHaveLength(2);
    expect(rig.enabled(MEASURE_ACTION_IDS.delete).enabled).toBe(true);
  });

  it('turns the selection the way the measured line goes', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 10, y: -10 });
    rig.run(MEASURE_ACTION_IDS.rotateBy);
    // The canvas's rotation is clockwise-positive, so counterclockwise is negative.
    expect(rig.pose(rig.box).rotation).toBeCloseTo(-Math.PI / 4, 12);
    expect(lastTransform(rig.scene)).toMatchObject({ kind: 'rotate', angle: -Math.PI / 4 });
    rig.scene.undo();
    expect(rig.pose(rig.box).rotation ?? 0).toBeCloseTo(0, 12);
  });

  it('turns a selection about the center of the boxes it is drawn with, through its own `requires`', () => {
    const rig = setup();
    const stroke = { paint: { kind: 'solid', color: '#000' }, width: 20 };
    const a = rig.scene.add({ kind: 'mark', layer: 'main', data: { shape: 'rect', stroke }, pose: { x: 0, y: 0, width: 50, height: 50, rotation: 0 } }) as NodeId;
    const b = rig.scene.add({ kind: 'mark', layer: 'main', data: { shape: 'rect' }, pose: { x: 100, y: 0, width: 50, height: 50, rotation: 0 } }) as NodeId;
    rig.selection.set([a, b]);
    rig.measure({ x: 0, y: 0 }, { x: 0, y: -10 });
    const bag: Record<string, unknown> = { ...rig.deps, drawnBoxes: inkBoxes };
    const action = measureCommands(rig.ms).find((x) => x.id === MEASURE_ACTION_IDS.rotateBy)!;
    const deps = createActionDeps(action, { get: (name: string) => bag[name] } as unknown as DepRegistry);
    (action.invoker as ImmediateInvoker).run(deps, undefined);
    // The ink spans x -10..150, so a quarter turn carries b's center onto x 70; the pose boxes' would be 75.
    const pb = rig.pose(b);
    expect(pb.x + pb.width / 2).toBeCloseTo(70, 9);
  });

  it('says why it cannot run: nothing measured, or nothing selected', () => {
    const rig = setup();
    expect(rig.enabled(MEASURE_ACTION_IDS.moveBy)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
    rig.measure({ x: 0, y: 0 }, { x: 5, y: 0 });
    expect(rig.enabled(MEASURE_ACTION_IDS.moveBy).enabled).toBe(true);
    rig.selection.set([]);
    expect(rig.enabled(MEASURE_ACTION_IDS.moveBy)).toMatchObject({ enabled: false, reason: ActionDisabledReason.SelectionRequired });
  });

  it('declines to delete or clear measurements on a locked layer, rather than throwing', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 5, y: 0 });
    rig.scene.setLayerLocked('notes', true);
    for (const id of [MEASURE_ACTION_IDS.delete, MEASURE_ACTION_IDS.clear]) {
      expect(rig.enabled(id)).toMatchObject({ enabled: false, reason: ActionDisabledReason.Locked });
      expect(() => rig.run(id)).not.toThrow();
    }
    expect(rig.ids()).toHaveLength(1);
  });

  it('leaves a hidden measurement out of Clear all, and out of whether it is enabled', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 5, y: 0 });
    rig.measure({ x: 0, y: 0 }, { x: 0, y: 5 });
    const [, b] = rig.ids();
    rig.scene.setHidden(b!, true);
    rig.scene.setLocked(b!, true);
    expect(rig.enabled(MEASURE_ACTION_IDS.clear).enabled).toBe(true);
    rig.run(MEASURE_ACTION_IDS.clear);
    expect(rig.ids()).toEqual([b]);
    rig.scene.setLocked(b!, false);
    expect(rig.enabled(MEASURE_ACTION_IDS.clear)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
  });

  it('declines to move or turn a selection the batch would leave as it is, locked or gone', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 5, y: -5 });
    for (const lock of [() => rig.scene.setLocked(rig.box as never, true), () => rig.scene.setLayerLocked('main', true)]) {
      lock();
      for (const id of [MEASURE_ACTION_IDS.moveBy, MEASURE_ACTION_IDS.rotateBy]) {
        expect(rig.enabled(id).enabled).toBe(false);
        rig.run(id);
      }
      expect(rig.pose(rig.box)).toMatchObject({ x: 0, y: 0, rotation: 0 });
      rig.scene.setLocked(rig.box as never, false);
      rig.scene.setLayerLocked('main', false);
    }
    rig.selection.set(['gone' as NodeId]);
    expect(rig.enabled(MEASURE_ACTION_IDS.moveBy)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
    rig.selection.set([rig.box as NodeId]);
    expect(rig.enabled(MEASURE_ACTION_IDS.moveBy).enabled).toBe(true);
  });

  it('turns nothing by a measurement along the x axis, and says so', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 5, y: 0 });
    expect(rig.enabled(MEASURE_ACTION_IDS.rotateBy)).toMatchObject({ enabled: false, reason: ActionDisabledReason.NotApplicable });
    rig.measure({ x: 0, y: 0 }, { x: 5, y: -5 });
    expect(rig.enabled(MEASURE_ACTION_IDS.rotateBy).enabled).toBe(true);
  });
});

describe('measurements in the document', () => {
  it('round-trips through the scene snapshot, annotation layer and all', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    const json = rig.scene.toJSON();
    expect(json.systemLayers.find((l) => l.id === 'notes')).toMatchObject({ annotation: true });
    const back = loadScene(json);
    expect(isAnnotationLayer(back.layers.find((l) => l.id === 'notes'))).toBe(true);
    const [id] = measureIds(back as unknown as AnyScene, rig.ms);
    expect(measurementOf(back.get(id!))).toMatchObject({ dx: 30, dy: 40 });
  });

  it('offers its ends to other tools as snap targets', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    expect(endsNear(rig.scene as unknown as AnyScene, { x: 32, y: 37 }, 5)).toEqual([{ x: 30, y: 40 }]);
    expect(endsNear(rig.scene as unknown as AnyScene, { x: 50, y: 50 }, 5)).toEqual([]);
  });

  it('takes its own reach over the canvas\'s', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    expect(endsNear(rig.scene as unknown as AnyScene, { x: 40, y: 40 }, 5)).toEqual([]);
    expect(endsNear(rig.scene as unknown as AnyScene, { x: 40, y: 40 }, 5, 12)).toEqual([{ x: 30, y: 40 }]);
  });

  it('offers no snap target from a hidden measurement', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    rig.scene.setHidden(rig.ids()[0]!, true);
    expect(endsNear(rig.scene as unknown as AnyScene, { x: 32, y: 37 }, 5)).toEqual([]);
  });

  it('tells a content node from an annotation', () => {
    const rig = setup();
    rig.measure({ x: 0, y: 0 }, { x: 30, y: 40 });
    expect(isAnnotationNode(rig.scene, rig.box)).toBe(false);
    expect(isAnnotationNode(rig.scene, rig.ids()[0]!)).toBe(true);
  });
});
