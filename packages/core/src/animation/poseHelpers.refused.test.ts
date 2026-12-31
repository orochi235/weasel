import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAnimator } from '@weasel-js/animator/react';
import { createScene } from '../core/scene/scene';
import { sceneToAdapter } from '../canvas/sceneAdapter/sceneAdapter';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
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

  for (const rewind of [false, true]) {
    it(`leaves a target owned by another animator alone (rewind: ${rewind})`, () => {
      const { animator, scene, a, adapter } = setup(true);
      const { animator: other } = setup(true);
      tweenPose(animator, adapter, { id: a, to: at(50), ms: 100 });
      const entries = scene.historyEntries().length;
      const shown = adapter.getPose(a);
      const generation = scene.overrides.getGeneration();
      expect(() => tweenPose(other, adapter, { id: a, to: at(100), ms: 100, rewind })).toThrow(/another animator/);
      expect(scene.get(a)!.pose).toEqual(at(50));
      expect(() => springPose(other, adapter, { id: a, to: at(100), rewind })).toThrow(/another animator/);
      expect(scene.get(a)!.pose).toEqual(at(50));
      expect(scene.historyEntries()).toHaveLength(entries);
      expect(adapter.getPose(a)).toEqual(shown);
      expect(scene.overrides.getGeneration()).toBe(generation);
    });

    it(`leaves the document, history and overrides alone, whichever option is refused${rewind ? ', with `rewind`' : ''}`, () => {
      const { animator, scene, a, adapter, entries } = setup(true);
      const tween = (o: object) => () => tweenPose(animator, adapter, { id: a, to: at(100), ms: 100, rewind, ...o });
      const lerping = (lerp: PoseDescriptor<RectPose>['lerp']) => ({ geometry: { ...RECT_POSE_DESCRIPTOR, lerp } });
      expect(tween({ easing: 'nope' })).toThrow();
      expect(tween({ from: at(Number.NaN) })).toThrow(/from/);
      expect(tween(lerping(() => { throw new Error('lerp'); }))).toThrow('lerp');
      expect(tween(lerping(() => at(Number.NaN)))).toThrow(/shape/);
      expect(() => springPose(animator, adapter, { id: a, to: at(100), from: at(Number.NaN), rewind })).toThrow(/from/);
      expect(scene.get(a)!.pose).toEqual(at(0));
      expect(scene.historyEntries().length).toBe(entries);
      expect(scene.overrides.has(a)).toBe(false);
      expect(animator.isActive()).toBe(false);
    });
  }
});
