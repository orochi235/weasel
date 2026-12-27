/** What a snapped group holds is previewed where the release puts it, whatever the container does to its frame. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import {
  createScene, IDENTITY_POSE_COMPOSITION, RECT_POSE_COMPOSITION, RIGID_POSE_COMPOSITION, planeToPlane, rectToPlane, scenePoseFrame,
  unionOfChildren, type PoseComposition,
} from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import type { RectPose } from '@weasel-js/core';
import { moveAction } from './action';
import { snapToContainer } from './behaviors/snapToContainer';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const FAR = { scale: { x: 0.5, y: 0.5 }, offset: { x: 30, y: 10 } };
const box = (x: number, y: number, width = 10, height = 10): RectPose => ({ x, y, width, height });

interface Setup {
  composition: PoseComposition<RectPose>;
  bin: RectPose;
  /** The snapped group's slot, as the bin stores it. */
  slot: RectPose;
  layer?: 'near' | 'far';
  /** A group with a pose of its own, rather than one that is its members. */
  plain?: boolean;
}

/** Two marks in a group, snapped into `bin`: the second mark's world pose as the drag shows it and as it lands. */
function snapped({ composition, bin, slot, layer = 'near', plain }: Setup) {
  const scene = createScene<object, 'far' | 'near', RectPose>({ systemLayers: [{ id: 'far' }, { id: 'near' }], composition });
  const into = scene.add({ kind: 'group', layer, data: {}, pose: bin });
  const group = scene.add({
    kind: 'group', layer: 'near', data: {}, pose: box(30, 40, 25, 10), ...(plain ? {} : { dependsOn: 'children' as const, derivePose: unionOfChildren }),
  });
  scene.add({ kind: 'mark', layer: 'near', parent: group, data: {}, pose: box(30, 40) });
  const mark = scene.add({ kind: 'mark', layer: 'near', parent: group, data: {}, pose: box(45, 40) });
  const view = { get: () => null, planeOf: (l: string) => (l === 'far' ? FAR : null) };
  const behavior = snapToContainer<RectPose>({
    dwellMs: 0, isInstant: () => true, findTarget: () => ({ parentId: into, slotPose: composition.compose(bin, slot) }),
  });
  const at = (x: number, y: number) => ({
    world: { x, y }, screen: { x, y }, modifiers: MODS, deps: { operands: { get: () => [group] }, scene, view },
    drag: { start: { x: 40, y: 45 }, current: { x, y }, delta: { x: x - 40, y: y - 45 } },
  }) as unknown as InvocationCtx;
  const drawn = (): RectPose => {
    const world = scenePoseFrame(scene as never).world(mark) as RectPose;
    return scene.get(mark)!.layer === 'far' ? rectToPlane(planeToPlane(FAR, null)!, world) as RectPose : world;
  };
  const h = (moveAction.invoker as OngoingInvoker).start(at(40, 45), { behaviors: [behavior] } as BindingOptions) as OngoingHandle;
  h.onMove!(at(125, 200));
  const shown = drawn();
  h.onEnd!(at(125, 200), 'commit');
  expect(scene.get(group)!.parent).toBe(into);
  return { shown, landed: drawn() };
}

describe('snapToContainer — what the snapped group holds', () => {
  it('turns with a slot of a container turned a quarter, in the preview as at the release', () => {
    const bin: RectPose = { ...box(100, 100, 50, 200), rotation: Math.PI / 2 };
    const { shown, landed } = snapped({ composition: RIGID_POSE_COMPOSITION, bin, slot: box(15, 0, 25, 10) });
    expectSamePose(shown, RIGID_POSE_COMPOSITION.compose(bin, box(30, 0)));
    expectSamePose(shown, landed);
  });

  it('is drawn where it lands in a container on another parallax plane', () => {
    const { shown, landed } = snapped({ composition: RECT_POSE_COMPOSITION, bin: box(100, 0, 100, 100), slot: box(10, 20, 25, 10), layer: 'far' });
    expect(shown).toEqual(landed);
  });

  it.each([['a group that is its members', false], ['a group with a pose of its own', true]])('lands with %s in a scene of world poses', (_, plain) => {
    const { shown, landed } = snapped({ composition: IDENTITY_POSE_COMPOSITION, bin: box(100, 100, 100, 100), slot: box(110, 120, 25, 10), plain });
    expect(shown).toMatchObject(box(125, 120));
    expect(landed).toMatchObject(box(125, 120));
  });
});
