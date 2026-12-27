/** Marks dropped from the foreground into a container on a parallax plane land where the preview drew them, slot or none, moved or cloned. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, planeToPlane, rectToPlane, scenePoseFrame, type RectPose } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { moveAction } from './action';
import { cloneAction } from '../clone/action';
import { snapToContainer } from './behaviors/snapToContainer';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const FAR = { scale: { x: 0.5, y: 0.5 }, offset: { x: 30, y: 10 } };
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function fixture() {
  const scene = createScene<object, 'far' | 'near', RectPose>({ systemLayers: [{ id: 'far' }, { id: 'near' }] });
  const bin = scene.add({ kind: 'group', layer: 'far', data: {}, pose: box(100, 0, 100, 100) });
  const slotted = scene.add({ kind: 'mark', layer: 'near', data: {}, pose: box(0, 0) });
  const riding = scene.add({ kind: 'mark', layer: 'near', data: {}, pose: box(20, 40) });
  const view = { get: () => null, planeOf: (layer: string) => (layer === 'far' ? FAR : null) };
  // Drawn 10 by 10 in the edited plane.
  const slot = box(110, 20, 5, 5);
  const behavior = snapToContainer<RectPose>({
    dwellMs: 0, isInstant: () => true, findTarget: (id) => (id === slotted ? { parentId: bin, slotPose: slot } : null),
  });
  let selected: NodeId[] = [slotted, riding];
  const operands = { get: () => selected, set: (ids: NodeId[]) => { selected = ids; } };
  const at = (x: number): InvocationCtx => ({
    world: { x, y: 5 }, screen: { x, y: 5 }, modifiers: MODS, deps: { operands, scene, view },
    drag: { start: { x: 5, y: 5 }, current: { x, y: 5 }, delta: { x: x - 5, y: 0 } },
  }) as unknown as InvocationCtx;
  /** `id`'s world box as the edited plane draws it. */
  const drawn = (id: NodeId, local?: RectPose) => {
    const world = local ?? scenePoseFrame(scene as never).world(id) as RectPose;
    return scene.get(id)!.layer === 'far' ? rectToPlane(planeToPlane(FAR, null)!, world) : { ...world };
  };
  return { scene, bin, slotted, riding, behavior, at, drawn, selected: () => selected };
}

const SLOT_DRAWN = { x: 160, y: 20, width: 10, height: 10 };
const RIDING_DRAWN = { x: 180, y: 60, width: 10, height: 10 };

describe('snapToContainer into a container on another parallax plane', () => {
  it('moves both marks to where the preview showed them', () => {
    const { scene, bin, slotted, riding, behavior, at, drawn } = fixture();
    const h = (moveAction.invoker as OngoingInvoker).start(at(5), { behaviors: [behavior] } as BindingOptions) as OngoingHandle;
    h.onMove!(at(150));
    expect([drawn(slotted), drawn(riding)]).toEqual([SLOT_DRAWN, RIDING_DRAWN]);
    h.onEnd!(at(150), 'commit');
    expect([slotted, riding].map((id) => [scene.get(id)!.parent, scene.get(id)!.layer])).toEqual([[bin, 'far'], [bin, 'far']]);
    expect([drawn(slotted), drawn(riding)]).toEqual([SLOT_DRAWN, RIDING_DRAWN]);
  });

  it('lands both copies of a clone where the preview showed them', () => {
    const { scene, bin, slotted, riding, behavior, at, drawn, selected } = fixture();
    const h = (cloneAction.invoker as OngoingInvoker).start(at(5), { behaviors: [behavior.clone!] } as BindingOptions) as OngoingHandle;
    h.onMove!(at(150));
    expect(h.previewPose!(slotted)).toMatchObject({ x: 160, y: 20 });
    expect(h.previewPose!(riding)).toMatchObject({ x: 180, y: 60 });
    h.onEnd!(at(150), 'commit');
    expect(selected().map((id) => scene.get(id)!.parent)).toEqual([bin, bin]);
    expect(selected().map((id) => drawn(id))).toEqual([SLOT_DRAWN, RIDING_DRAWN]);
  });
});
