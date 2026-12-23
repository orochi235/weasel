/** A rig hook handed another scene, or another rig node, starts on that rig with nothing of the last one's. */
import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { createHostedAnimator, type Skeleton } from '@weasel-js/animator';
import { linear, mat3 } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import { asNodeId } from '../../core/scene/types';
import type { RectPose } from '../../core/scene/types';
import type { Rig } from './bindRig';
import { useRig } from './useRig';
import { useRigNode } from './rigNode';

type Data = { skeleton?: Skeleton; joint?: string };
const ROOT: Skeleton = { joints: [{ name: 'root', parent: null, bind: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }] };
const BOX: RectPose = { x: 0, y: 0, width: 10, height: 10 };
const [A, B] = [asNodeId('a'), asNodeId('b')];
const [HAND_A, HAND_B] = [asNodeId('hand-a'), asNodeId('hand-b')];

function twoRigs() {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const [id, hand] of [[A, HAND_A], [B, HAND_B]] as const) {
    scene.add({ id, kind: 'group', layer: 'main', pose: BOX, data: { skeleton: ROOT } });
    scene.add({ id: hand, kind: 'mark', layer: 'main', parent: id, pose: BOX, data: { joint: 'root' } });
  }
  return scene;
}
type TestScene = ReturnType<typeof twoRigs>;

function clocked() {
  let now = 0;
  const host = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: host.animator, step: (ms: number) => act(() => { now += ms; host.tick(now); }) };
}

const BINDINGS = { root: HAND_A };
const useViaNode = ({ scene, node }: { scene: TestScene; node: typeof A }) => useRigNode({ scene, node });
const useViaRig = ({ scene }: { scene: TestScene; node: typeof A }) => useRig({ scene, skeleton: ROOT, bindings: BINDINGS });

describe.each([
  ['useRigNode given another scene', useViaNode, true, A, HAND_A],
  ['useRigNode given another node', useViaNode, false, B, HAND_B],
  ['useRig given another scene', useViaRig, true, A, HAND_A],
] as const)('%s', (_what, useIt, otherScene, node, hand) => {
  it('starts at the bind pose, unplaced, with the old animations stopped', () => {
    const first = twoRigs();
    const second = otherScene ? twoRigs() : first;
    const rigs: Rig[] = [];
    function Probe(props: { scene: TestScene; node: typeof A }) {
      rigs.push(useIt(props));
      return null;
    }
    const { rerender } = render(<Probe scene={first} node={A} />);
    const old = rigs[0]!;
    const { animator, step } = clocked();
    act(() => { old.place(mat3.translated(mat3.identity(), 20, 0)); });
    animator.tween({ target: old.target, to: { root: { x: 50 } }, ms: 100, easing: linear });
    step(0);
    step(50);
    expect(first.overrides.has(HAND_A)).toBe(true);

    rerender(<Probe scene={second} node={node} />);
    const rig = rigs[rigs.length - 1]!;
    expect(rig.target).not.toBe(old.target);
    expect(rig.target.read()).toEqual({});
    expect(rig.world().get('root')![6]).toBe(0);
    expect(old.target.active).toBe(false);
    step(25);
    step(100);
    act(() => { old.pose({ root: { x: 9 } }); });
    expect(first.overrides.ids()).toEqual([]);
    expect(second.overrides.ids()).toEqual([]);

    act(() => { rig.pose({ root: { x: 3 } }); });
    expect(second.overrides.read(hand)?.pose?.x).toBe(3);
  });
});

it('throws, as on mount, given a scene that lacks the rig node', () => {
  const empty = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  function Probe({ scene }: { scene: TestScene }) {
    useRigNode({ scene, node: A });
    return null;
  }
  const { rerender } = render(<Probe scene={twoRigs()} />);
  expect(() => rerender(<Probe scene={empty} />)).toThrow(/which the scene lacks/);
});
