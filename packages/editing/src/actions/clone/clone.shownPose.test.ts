/** An Alt-drag clone reads one pose per copied root, where a behavior placed it or the drag left it. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker, NodeId } from '@weasel-js/routing';
import { createScene, RIGID_POSE_COMPOSITION, scenePoseFrame, unionOfChildren, type CloneBehavior, type MoveBehavior } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core';
import { clampMove } from '../move/behaviors/clampMove';
import { snapToContainer } from '../move/behaviors/snapToContainer';
import { cloneAction } from './action';

const MODS = { alt: true, ctrl: false, meta: false, shift: false };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function fixture() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const bin = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(150, 0, 300, 300) });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
  const group = scene.add({
    kind: 'group', layer: 'main', data: {}, pose: box(0, 0), dependsOn: 'children', derivePose: unionOfChildren,
  });
  const member = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: box(0, 50) });
  let selected: NodeId[] = [a, group];
  const operands = { get: () => selected, set: (ids: NodeId[]) => { selected = ids; } };
  const at = (dx: number): InvocationCtx => ({
    world: { x: 5 + dx, y: 5 }, modifiers: MODS, deps: { operands, scene },
    drag: { start: { x: 5, y: 5 }, current: { x: 5 + dx, y: 5 }, delta: { x: dx, y: 0 } },
  }) as unknown as InvocationCtx;
  const start = (...behaviors: (CloneBehavior<RectPose> | undefined)[]) =>
    (cloneAction.invoker as OngoingInvoker).start(at(0), { behaviors } as BindingOptions) as OngoingHandle;
  const copied = () => {
    const world = (id: NodeId) => scenePoseFrame(scene as never).world(id) as RectPose;
    const [ca, cg] = selected;
    return { parents: [scene.get(ca!)!.parent, scene.get(cg!)!.parent], a: world(ca!), member: world(scene.childrenOf(cg!)[0]!) };
  };
  const slots = new Map<string, RectPose>([[a, box(200, 0)], [group, box(295, 100)]]);
  const snap: MoveBehavior<RectPose> = snapToContainer<RectPose>({
    dwellMs: 0, isInstant: () => true, findTarget: (id) => ({ parentId: bin, slotPose: slots.get(id)! }),
  });
  const addMember = (pose: RectPose) => scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose });
  return { bin, a, group, member, addMember, at, start, copied, snap };
}

describe('Alt-dragged clones', () => {
  it('are previewed each at its own slot, where the commit lands them', () => {
    const f = fixture();
    const handle = f.start(f.snap.clone);
    handle.onMove!(f.at(10));
    expect(handle.previewPose!(f.a)).toMatchObject({ x: 200, y: 0 });
    expect(handle.previewPose!(f.group)).toMatchObject({ x: 295, y: 100 });
    expect(handle.previewPose!(f.member)).toMatchObject({ x: 295, y: 100 });
    handle.onEnd!(f.at(10), 'commit');
    expect(f.copied()).toMatchObject({ parents: [f.bin, f.bin], a: { x: 200, y: 0 }, member: { x: 295, y: 100 } });
  });

  it('are held inside a clamp their slots cross, all by the same step', () => {
    const f = fixture();
    const handle = f.start(f.snap.clone, clampMove<RectPose>({ bounds: box(0, 0, 300, 300) }).clone);
    handle.onMove!(f.at(10));
    expect(handle.previewPose!(f.a)).toMatchObject({ x: 195, y: 0 });
    expect(handle.previewPose!(f.member)).toMatchObject({ x: 290, y: 100 });
    handle.onEnd!(f.at(10), 'commit');
    expect(f.copied()).toMatchObject({ a: { x: 195, y: 0 }, member: { x: 290, y: 100 } });
  });

  it('land where a behavior posed them when none claims the commit', () => {
    const f = fixture();
    const handle = f.start({ onMove: () => ({ poses: new Map([[f.group as string, box(40, 40)]]) }) });
    handle.onMove!(f.at(10));
    expect(handle.previewPose!(f.member)).toMatchObject({ x: 40, y: 40 });
    handle.onEnd!(f.at(10), 'commit');
    expect(f.copied()).toMatchObject({ parents: [null, null], a: { x: 10, y: 0 }, member: { x: 40, y: 40 } });
  });

  it('turn with the group a behavior turns, as a move of it does', () => {
    const f = fixture();
    f.addMember(box(20, 50));
    const turned = { ...box(40, 40, 30, 10), rotation: Math.PI / 2 };
    const handle = f.start({ onMove: () => ({ poses: new Map([[f.group as string, turned]]) }) });
    handle.onMove!(f.at(10));
    const shown = handle.previewPose!(f.member) as RectPose;
    expect(shown.x).toBeCloseTo(50);
    expect(shown.y).toBeCloseTo(30);
    expect(shown.rotation).toBeCloseTo(Math.PI / 2);
    handle.onEnd!(f.at(10), 'commit');
    expect(f.copied().member).toEqual(shown);
  });
});
