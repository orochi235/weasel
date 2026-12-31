import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import { createScene } from '../core/scene/scene';
import { IDENTITY_POSE_COMPOSITION } from '../core/scene/posing/composeFrame';
import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import { sceneToAdapter } from '../canvas/sceneAdapter/sceneAdapter';
import { springPose, tweenPose, type PoseAnimationAdapter } from './poseHelpers';

/** A pose with a `lerp` and no axes, which no target can move. */
type Nested = { at: { x: number } };
const nested: PoseDescriptor<Nested> = {
  getBounds: (p) => ({ x: p.at.x, y: 0, width: 1, height: 1 }),
  remapBounds: (p) => p,
  fromBounds: (_b, p) => p,
  lerp: (p, q, t) => ({ at: { x: p.at.x + (q.at.x - p.at.x) * t } }),
};

function run(kind: 'tween' | 'spring', recordOp: boolean, opts: { undoAt?: number; useAdapterGeometry?: boolean } = {}) {
  const { undoAt, useAdapterGeometry } = opts;
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; }, cancelFrame: () => {}, now: () => clock,
  }));
  const scene = createScene<object, 'main', Nested>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { at: { x: 0 } }, data: {} });
  const adapter = sceneToAdapter(scene, { poseDescriptor: nested }) as unknown as PoseAnimationAdapter<Nested>;
  const entries = scene.historyEntries().length;
  const shared = { id: a, to: { at: { x: 100 } }, recordOp, geometry: useAdapterGeometry ? undefined : nested };
  act(() => {
    if (kind === 'tween') tweenPose(result.current, adapter, { ...shared, ms: 100, easing: linear });
    else springPose(result.current, adapter, { ...shared, stiffness: 100, damping: 20 });
  });
  if (undoAt === undefined) expect(scene.get(a)!.pose.at.x).toBe(0);
  const seen: number[] = [];
  for (let t = 0; t <= 4000; t += 16) {
    if (t === undoAt) act(() => { scene.undo(); });
    clock = t;
    act(() => { for (const cb of cbs.splice(0)) cb(t); });
    seen.push(scene.get(a)!.pose.at.x);
  }
  expect(seen.some((x) => x > 5 && x < 95)).toBe(true);
  expect(seen.at(-1)).toBeCloseTo(undoAt === undefined ? 100 : 0);
  return { scene, a, added: scene.historyEntries().length - entries };
}

describe('a move of a pose with no axes', () => {
  for (const kind of ['tween', 'spring'] as const) {
    it(`yields to undo during a ${kind}`, () => {
      run(kind, true, { undoAt: 64 });
    });

    it(`uses the adapter geometry for a ${kind} without axes`, () => {
      run(kind, false, { useAdapterGeometry: true });
    });

    it(`is one undo entry for a ${kind}, or none without recordOp`, () => {
      const { scene, a, added } = run(kind, true);
      expect(added).toBe(1);
      scene.undo();
      expect(scene.get(a)!.pose.at.x).toBe(0);
      expect(run(kind, false).added).toBe(0);
    });
  }
});
