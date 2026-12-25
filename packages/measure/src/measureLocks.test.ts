import { describe, it, expect } from 'vitest';
import { ActionDisabledReason } from '@weasel-js/routing';
import type { NodeId, RectPose } from '@weasel-js/core';
import { MEASURE_ACTION_IDS } from './actionIds';
import { withMeasureEnd } from './measurement';
import { onHit, setup } from './testing/rig';

/** A rig holding one measurement from (0, 0) to (50, 0), picked. */
function withOne() {
  const rig = setup();
  rig.measure({ x: 0, y: 0 }, { x: 50, y: 0 });
  const id = rig.ids()[0]! as NodeId;
  return { rig, id };
}

/** Show the end drag's preview the way the canvas does while the gesture runs. */
function holdPreview(rig: ReturnType<typeof setup>, id: NodeId, to: { x: number; y: number }) {
  const next = withMeasureEnd(rig.scene.get(id as never)!, 'end', to)!;
  rig.scene.overrides.hold().show([[id as never, { pose: next.pose as RectPose, data: () => next.data as never }]]);
}

describe('a lock that lands while a measurement gesture runs', () => {
  it('declines to draw on a locked notes layer', () => {
    const rig = setup();
    rig.scene.setLayerLocked('notes', true);
    expect(rig.enabled(MEASURE_ACTION_IDS.measure)).toMatchObject({ enabled: false, reason: ActionDisabledReason.Locked });
  });

  it('discards a drawing whose notes layer is locked mid-drag, picking nothing and clearing the draft', () => {
    const rig = setup();
    const g = rig.press(MEASURE_ACTION_IDS.measure, { x: 0, y: 0 });
    g.move({ x: 40, y: 0 });
    expect(rig.ms.draft.get()).not.toBeNull();
    rig.scene.setLayerLocked('notes', true);
    expect(() => g.end({ x: 40, y: 0 })).not.toThrow();
    expect(rig.ids()).toEqual([]);
    expect(rig.ms.draft.get()).toBeNull();
    expect(rig.ms.picked.get()).toBeNull();
  });

  it('writes nothing when the measurement is locked mid-drag, with its preview in place', () => {
    const { rig, id } = withOne();
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { affordance: onHit({ id, part: 'end' }) });
    g.move({ x: 60, y: 10 });
    holdPreview(rig, id, { x: 60, y: 10 });
    rig.scene.setLocked(id, true);
    expect(() => g.end({ x: 60, y: 10 })).not.toThrow();
    expect(rig.ends(id)).toEqual({ start: { x: 0, y: 0 }, end: { x: 50, y: 0 } });
  });

  it("writes nothing when the measurement's layer is locked mid-drag", () => {
    const { rig, id } = withOne();
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 25, y: 0 }, { affordance: onHit({ id, part: 'line' }) });
    g.move({ x: 35, y: 5 });
    rig.scene.setLayerLocked('notes', true);
    expect(() => g.end({ x: 35, y: 5 })).not.toThrow();
    expect(rig.ends(id)).toEqual({ start: { x: 0, y: 0 }, end: { x: 50, y: 0 } });
  });

  it('writes nothing when the measurement is deleted mid-drag', () => {
    const { rig, id } = withOne();
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { affordance: onHit({ id, part: 'end' }) });
    g.move({ x: 60, y: 10 });
    rig.scene.remove(id);
    expect(() => g.end({ x: 60, y: 10 })).not.toThrow();
    expect(rig.ids()).toEqual([]);
  });

  it('declines a drag that starts on a locked measurement', () => {
    const { rig, id } = withOne();
    rig.scene.setLocked(id, true);
    const g = rig.press(MEASURE_ACTION_IDS.drag, { x: 50, y: 0 }, { affordance: onHit({ id, part: 'end' }) });
    expect(g.handle.onEnd).toBeUndefined();
  });
});
