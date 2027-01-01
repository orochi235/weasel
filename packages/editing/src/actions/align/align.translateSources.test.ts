/**
 * Align and distribute translate their members the way a move does: a node
 * whose pose derives from others moves through what it derives from, and
 * data-held geometry moves with the pose.
 */
import { describe, expect, it } from 'vitest';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { createScene, effectivePose } from '@weasel-js/core';
import type { DerivedDep, NodeId, RectPose, SelectionApi, GeometryProjection } from '@weasel-js/core';
import { stubDepsForTests as stubDeps } from '@weasel-js/core/test-seams';
import { alignLeftAction } from './action';
import { flipAction } from '../flip/action';
import { distributeHorizontalAction } from '../distribute/action';

interface Data { pts?: { x: number; y: number }[] }

const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

const around = (_n: unknown, deps: readonly (DerivedDep<RectPose> | undefined)[]): RectPose | null => {
  const ps = deps.filter((d) => d !== undefined).map((d) => d.pose);
  if (ps.length === 0) return null;
  const x = Math.min(...ps.map((p) => p.x));
  const y = Math.min(...ps.map((p) => p.y));
  return box(x, y, Math.max(...ps.map((p) => p.x + p.width)) - x, Math.max(...ps.map((p) => p.y + p.height)) - y);
};

/** Points held in data, translated by the pose's affine. */
const POINTS: GeometryProjection = {
  transform: (node, m) => {
    const pts = (node.data as Data).pts;
    if (!pts) return null;
    return { pts: pts.map((p) => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] })) };
  },
};

function scene() {
  return createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
}

function run(action: typeof alignLeftAction, s: ReturnType<typeof scene>, ids: NodeId[], extra = {}) {
  const selection = { get: () => ids } as unknown as SelectionApi;
  (action.invoker as ImmediateInvoker).run(stubDeps({ scene: s, operands: selection, ...extra }));
}

describe('align and distribute over derived and data-held geometry', () => {
  it('align moves what a derived node derives from', () => {
    const s = scene();
    const a = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(100, 0) });
    const b = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(150, 0) });
    const derived = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0), dependsOn: [a, b], derivePose: around as never });
    const free = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 50) });
    run(alignLeftAction, s, [derived, free]);
    expect(effectivePose(s, s.get(a)!)).toEqual(box(0, 0));
    expect(effectivePose(s, s.get(b)!)).toEqual(box(50, 0));
    expect(effectivePose(s, s.get(derived)!)).toEqual(box(0, 0, 60, 10));
  });

  it('align carries data-held geometry with the pose', () => {
    const s = scene();
    const a = s.add({ kind: 'mark', layer: 'main', data: { pts: [{ x: 100, y: 0 }] }, pose: box(100, 0) });
    const b = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 50) });
    run(alignLeftAction, s, [a, b], { geometryProjection: POINTS });
    expect(s.get(a)!.pose).toEqual(box(0, 0));
    expect(s.get(a)!.data.pts).toEqual([{ x: 0, y: 0 }]);
  });

  it('distribute carries data-held geometry with the pose, as one undo step', () => {
    const s = scene();
    const a = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
    const b = s.add({ kind: 'mark', layer: 'main', data: { pts: [{ x: 20, y: 0 }] }, pose: box(20, 0) });
    const c = s.add({ kind: 'mark', layer: 'main', data: {}, pose: box(100, 0) });
    run(distributeHorizontalAction, s, [a, b, c], { geometryProjection: POINTS });
    expect(s.get(b)!.pose).toEqual(box(50, 0));
    expect(s.get(b)!.data.pts).toEqual([{ x: 50, y: 0 }]);
    s.undo();
    expect(s.get(b)!.pose).toEqual(box(20, 0));
    expect(s.get(b)!.data.pts).toEqual([{ x: 20, y: 0 }]);
  });
});

describe('arrangement across parallax planes', () => {
  function across() {
    const scene = createScene<Data, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far' }] });
    const view = { planeOf: (layer: string) => layer === 'far' ? { scale: { x: 0.5, y: 0.5 }, offset: { x: -25, y: 0 } } : null };
    const at = (layer: 'main' | 'far', x: number) => scene.add({ kind: 'mark', layer, data: {}, pose: box(x, 0) });
    const run = (action: typeof alignLeftAction, ids: NodeId[], params?: Record<string, unknown>) =>
      (action.invoker as ImmediateInvoker).run(stubDeps({ scene, operands: { get: () => ids }, view }), params);
    return { scene, at, run };
  }

  it('aligns a subject to the pointer and to a key in camera world', () => {
    const { scene, at, run } = across();
    const key = at('far', 50);
    const subject = at('main', 0);
    run(alignLeftAction, [subject], { to: { node: key } });
    expect(scene.get(subject)!.pose.x).toBe(150);
    run(alignLeftAction, [key], { to: 'pointer', world: { x: 140, y: 0 } });
    expect(scene.get(key)!.pose.x).toBe(45);
  });

  it('distributes centers at equal visual distances', () => {
    const { scene, at, run } = across();
    const left = at('main', 0);
    const middle = at('far', 0);
    const right = at('main', 100);
    run(distributeHorizontalAction, [left, middle, right]);
    expect(scene.get(middle)!.pose.x).toBe(-2.5);
  });

  it('flips around a camera-world reference in each subject plane', () => {
    const { scene, at, run } = across();
    const subject = at('far', 0);
    run(flipAction, [subject], { axis: 'x', pivot: { x: 100, y: 0 } });
    expect(scene.get(subject)!.pose.x).toBe(40);
  });
});
