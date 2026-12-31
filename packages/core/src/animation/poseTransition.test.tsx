import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import { createInsertOp, createSetPoseOp } from '../core/ops';
import { sceneToAdapter } from '../canvas/sceneAdapter/sceneAdapter';
import { createScene } from '../core/scene/scene';
import { effectivePose } from '../core/scene/posing/effectivePose';
import { asNodeId, type RectPose } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { createDepartures } from './departures';
import { bindPoseTransition, usePoseTransition, type PoseTransitionSeat } from './poseTransition';
import { createReflowTransition } from './reflow';

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const G = asNodeId('g');
const K = asNodeId('k');
const exit = (p: RectPose): RectPose => ({ ...p, x: p.x + 100 });

/** A group `g` holding `k`, and a transition on a manual clock. */
function setup() {
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => clock,
  }));
  const frame = (t: number) => {
    clock = t;
    act(() => { for (const cb of cbs.splice(0)) cb(t); });
  };
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      { id: G, kind: 'group', layer: 'main', pose: at(0), data: {} },
      { id: K, kind: 'mark', layer: 'main', parent: G, pose: at(0), data: {} },
    ],
  });
  const transition = createReflowTransition(scene, result.current, { ms: 100, easing: linear });
  const where = (id: NodeId) => effectivePose(scene, scene.get(id)!).x;
  const commit = (id: NodeId, from: RectPose, to: RectPose) => act(() => {
    scene.applyBatch([createSetPoseOp<RectPose>({ id, from, to })], 'Align', {
      setPose: (i: string, p: RectPose) => scene.setPose(asNodeId(i), p),
      getPose: (i: string) => scene.get(asNodeId(i))!.pose,
    });
  });
  return { animator: result.current, scene, transition, frame, where, commit };
}

describe('a pose transition', () => {
  it("shows an action's commit at once over a glide toward the pose before it", () => {
    const { scene, transition, frame, where, commit } = setup();
    bindPoseTransition(scene, () => ({ transition }));
    act(() => { scene.setPose(K, at(100)); });
    frame(0);
    frame(50);
    expect(where(K)).toBeCloseTo(50);
    commit(K, at(100), at(300));
    expect(where(K)).toBe(300);
    expect(transition.poseOf(K)).toBeUndefined();
    frame(100);
    expect(where(K)).toBe(300);
  });

  it("leaves a drag's preview of a sibling to the drag when the drop commits", () => {
    const { scene, transition, frame, where, commit } = setup();
    bindPoseTransition(scene, () => ({ transition }));
    act(() => { transition.glide(K, at(100)); });
    frame(0);
    frame(50);
    commit(K, at(0), at(100));
    expect(where(K)).toBeCloseTo(50);
    act(() => { transition.settle(K); });
    frame(100);
    expect(where(K)).toBe(100);
    expect(scene.overrides.has(K)).toBe(false);
  });

  it('ends the glides of what a removed group took along', () => {
    const { animator, scene, transition, frame } = setup();
    bindPoseTransition(scene, () => ({ transition }));
    act(() => { transition.glide(K, at(100)); });
    frame(0);
    frame(50);
    act(() => { scene.remove(G); });
    expect(transition.poseOf(K)).toBeUndefined();
    expect(animator.isActive()).toBe(false);
  });

  it('drops its ghosts when its seat goes, so an undo shows its node alone', () => {
    const { scene, transition, frame } = setup();
    const { result, rerender } = renderHook(
      ({ seat }: { seat: PoseTransitionSeat<RectPose> | null }) => usePoseTransition(scene, seat),
      { initialProps: { seat: { transition, exit } as PoseTransitionSeat<RectPose> | null } },
    );
    act(() => { scene.remove(K); });
    frame(0);
    frame(50);
    expect(result.current.shown()).toHaveLength(1);
    rerender({ seat: null });
    expect(result.current.shown()).toEqual([]);

    rerender({ seat: { transition, exit } });
    act(() => { scene.undo(); });
    act(() => { scene.remove(K); });
    expect(result.current.shown()).toHaveLength(1);
  });

  it.each([true, false])('uses the entrance policy for action insertions (allowed: %s)', (allowed) => {
    const { scene, transition, where } = setup();
    const node = scene.get(K)!;
    scene.remove(K);
    bindPoseTransition(scene, () => ({
      transition,
      enter: (pose) => ({ ...pose, x: -100 }),
      enters: allowed ? undefined : () => false,
    }));
    sceneToAdapter(scene).applyOps!([createInsertOp({ node, index: 0, label: 'Insert' })], 'Insert');
    expect(where(K)).toBe(allowed ? -100 : 0);
  });

  it('drops departures when a snapshot replaces the document', () => {
    const { scene, transition, where } = setup();
    const saved = scene.toJSON();
    const departures = createDepartures<RectPose, unknown>();
    const unbind = bindPoseTransition(scene, () => ({ transition, exit }), departures);
    act(() => { scene.remove(K); });
    expect(departures.shown()).toHaveLength(1);
    act(() => { scene.loadState(saved); });
    expect(departures.shown()).toEqual([]);
    expect(where(K)).toBe(0);
    unbind();
  });

  it('recalls the ghost of a node that comes back while a binding has no seat', () => {
    const { scene, transition } = setup();
    let seat: PoseTransitionSeat<RectPose> | null = { transition, exit };
    const departures = createDepartures<RectPose, unknown>();
    bindPoseTransition(scene, () => seat, departures);
    act(() => { scene.remove(K); });
    expect(departures.shown()).toHaveLength(1);
    seat = null;
    act(() => { scene.undo(); });
    expect(departures.shown()).toEqual([]);
  });
});

it('ends a settling glide covered by a live preview when the document pose changes', () => {
  const { scene, transition, where } = setup();
  bindPoseTransition(scene, () => ({ transition }));
  scene.setPose(K, at(100));
  const preview = { pose: at(50) };
  scene.overrides.set(K, preview);
  scene.setPose(K, at(200));
  expect(where(K)).toBe(50);
  scene.overrides.clear(K, preview);
  expect(where(K)).toBe(200);
});

it('ends seat-owned glides when the seat changes transitions', () => {
  const { scene, animator, transition, where } = setup();
  const replacement = createReflowTransition(scene, animator, { ms: 100 });
  const { rerender } = renderHook(
    ({ seat }: { seat: PoseTransitionSeat<RectPose> | null }) => usePoseTransition(scene, seat),
    { initialProps: { seat: { transition } as PoseTransitionSeat<RectPose> | null } },
  );
  act(() => { scene.setPose(K, at(100)); });
  rerender({ seat: { transition } });
  expect(where(K)).toBe(0);
  rerender({ seat: { transition: replacement } });
  expect(where(K)).toBe(100);
  act(() => { scene.setPose(K, at(200)); });
  rerender({ seat: null });
  expect(where(K)).toBe(200);
});

it('leaves a replacement settle alone when the old seat unbinds', () => {
  const { scene, transition, where } = setup();
  const unbind = bindPoseTransition(scene, () => ({ transition }));
  scene.setPose(K, at(100));
  transition.settle(K, { from: at(50) });
  unbind();
  expect(where(K)).toBe(50);
});
