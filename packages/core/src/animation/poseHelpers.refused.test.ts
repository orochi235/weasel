import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAnimator } from '@weasel-js/animator/react';
import { createScene } from '../core/scene/scene';
import { sceneToAdapter } from '../canvas/sceneAdapter';
import type { RectPose } from '../core/scene/types';
import { springPose, tweenPose, type PoseAnimationAdapter } from './poseHelpers';

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

function setup(targets: boolean) {
  const { result } = renderHook(() => useAnimator({ requestFrame: () => 1, cancelFrame: () => {}, now: () => 0 }));
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: at(0), data: {} });
  const full = sceneToAdapter(scene) as unknown as PoseAnimationAdapter<RectPose>;
  const adapter = targets ? full : { ...full, poseTarget: undefined };
  return { animator: result.current, scene, a, adapter, entries: scene.historyEntries().length };
}

describe('a pose move the animator refuses', () => {
  for (const targets of [true, false]) {
    const over = targets ? 'on a pose target' : 'written each frame';
    it(`leaves the document and history alone, ${over}`, () => {
      const { animator, scene, a, adapter, entries } = setup(targets);
      expect(() => tweenPose(animator, adapter, { id: a, to: at(100), ms: Number.NaN })).toThrow();
      expect(() => springPose(animator, adapter, { id: a, to: at(100), mass: -1 })).toThrow();
      expect(() => tweenPose(animator, adapter, { id: a, to: at(100), ms: Number.NaN, rewind: true })).toThrow();
      expect(scene.get(a)!.pose).toEqual(at(0));
      expect(scene.historyEntries().length).toBe(entries);
      expect(animator.isActive()).toBe(false);
    });
  }
});
