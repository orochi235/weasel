import { act, render } from '@testing-library/react';
import { type Animator, type Skeleton, type Skin } from '@weasel-js/animator';
import { useAnimator } from '@weasel-js/animator/react';
import type { Path } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import type { Rig } from './bindRig';
import { useRigNode, type UseRigNodeOptions } from './rigNode';

/** Test-only: a mounted `useRigNode` and an animator to step. */

export type Data = { skeleton?: Skeleton; skin?: Skin; joint?: string; path?: Path; outline?: Path };

export const ARM: Skeleton = {
  joints: [
    { name: 'upper', parent: null, bind: { x: 0, y: 50, rotation: 0, scaleX: 1, scaleY: 1 } },
    { name: 'lower', parent: 'upper', bind: { x: 50, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } },
  ],
};
const BOX: RectPose = { x: 100, y: 50, width: 100, height: 100 };

/** A rig node with one skinned sleeve, a mounted `useRigNode`, and an animator the test steps. */
export function mounted(more: Partial<UseRigNodeOptions<RectPose>> = {}) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const node = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: { skeleton: ARM } });
  const sleeve = scene.add({
    kind: 'mark', layer: 'main', parent: node, pose: { x: 0, y: 45, width: 100, height: 10 },
    data: { path: { kind: 'rect', x: 100, y: 95, width: 100, height: 10 }, skin: { upper: [1, 0, 0, 1], lower: [0, 1, 1, 0] } },
  });
  let now = 0;
  const cbs: ((t: number) => void)[] = [];
  const rigs: Rig[] = [];
  let animator!: Animator;
  function Probe() {
    animator = useAnimator({
      now: () => now,
      requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
      cancelFrame: () => {},
    });
    rigs.push(useRigNode({ scene, node, ...more }));
    return null;
  }
  render(<Probe />);
  return {
    scene, node, sleeve, rigs,
    animator,
    rig: () => rigs[rigs.length - 1],
    step: (ms: number) => act(() => { now += ms; for (const cb of cbs.splice(0)) cb(now); }),
    /** How far the lower joint has turned on screen. */
    turn: () => {
      const m = rigs[rigs.length - 1].world().get('lower')!;
      return Math.atan2(m[1], m[0]);
    },
    /** Put root joints ahead of the arm's, which moves every axis the arm had. */
    rejoint: (names = ['base']) => act(() => {
      const roots = names.map((name) => ({ name, parent: null, bind: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }));
      scene.update(node, { data: { skeleton: { joints: [...roots, ...ARM.joints] } } });
    }),
    reweigh: () => act(() => {
      scene.update(sleeve, { data: { ...scene.get(sleeve)!.data, skin: { upper: [1, 1, 0, 1], lower: [0, 0, 1, 0] } } });
    }),
  };
}
