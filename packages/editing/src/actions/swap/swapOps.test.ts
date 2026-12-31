import { describe, expect, it } from 'vitest';
import { createScene, IDENTITY_POSE_COMPOSITION, PATH_GEOMETRY_PROJECTION, RIGID_POSE_COMPOSITION, scenePoseFrame } from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import { PAGE_AForTests as PAGE_A, ON_PAGEForTests as ON_PAGE, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { defaultCommitAdapter, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { boundsOfPath, rectPath, type Path } from '@weasel-js/geom';
import { swapOps } from './swapOps';

const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function sceneWith(composed: boolean) {
  return createScene<object, 'main' | 'top', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'top' }],
    composition: composed ? RIGID_POSE_COMPOSITION : IDENTITY_POSE_COMPOSITION,
  });
}
type S = ReturnType<typeof sceneWith>;

const worldOf = (scene: S, id: string): RectPose => scenePoseFrame(scene as never).world(id as NodeId) as RectPose;
const swap = (scene: S, a: string, b: string): void => {
  const ops = swapOps(scene as never, a, b);
  expect(ops).not.toBeNull();
  scene.applyBatch(ops!, 'Swap', defaultCommitAdapter(scene as never));
};

describe('swapOps', () => {
  it('trades two siblings’ places and stacking order', () => {
    const scene = sceneWith(false);
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
    const m = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(20, 0) });
    const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(50, 0) });
    swap(scene, a, b);
    expect(scene.get(a)!.pose).toEqual(box(50, 0));
    expect(scene.get(b)!.pose).toEqual(box(0, 0));
    expect(scene.roots).toEqual([b, m, a]);
  });

  it('keeps data-held geometry with the pose when the two cross parents, a turned one included', () => {
    type Pt = { x: number; y: number };
    const projection = {
      transform: (node: { data: unknown }, m: readonly number[]) => {
        const p = (node.data as { pt: Pt }).pt;
        return { pt: { x: m[0]! * p.x + m[2]! * p.y + m[4]!, y: m[1]! * p.x + m[3]! * p.y + m[5]! } };
      },
    };
    const scene = sceneWith(true);
    const g1 = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 100, 100, 100) });
    const g2 = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { ...box(300, 0, 100, 100), rotation: Math.PI / 2 } });
    const a = scene.add({ kind: 'mark', layer: 'main', parent: g1, data: { pt: { x: 10, y: 10 } }, pose: box(10, 10, 20, 20) });
    const b = scene.add({ kind: 'mark', layer: 'main', parent: g2, data: { pt: { x: 40, y: 50 } }, pose: box(40, 50, 20, 20) });
    const ops = swapOps(scene as never, a, b, { geometryProjection: projection as never });
    scene.applyBatch(ops!, 'Swap', defaultCommitAdapter(scene as never));
    // Each point sat on its pose's top-left corner in its parent's frame; it lands on the corner it is carried to.
    const corner = (id: string): Pt => {
      const n = scene.get(id as NodeId)! as unknown as { pose: RectPose & { rotation?: number } };
      const r = n.pose.rotation ?? 0;
      const cx = n.pose.x + n.pose.width / 2, cy = n.pose.y + n.pose.height / 2;
      const hx = -n.pose.width / 2, hy = -n.pose.height / 2;
      return { x: cx + Math.cos(r) * hx - Math.sin(r) * hy, y: cy + Math.sin(r) * hx + Math.cos(r) * hy };
    };
    for (const id of [a, b]) {
      const pt = (scene.get(id)!.data as { pt: Pt }).pt;
      const c = corner(id);
      expect(pt.x).toBeCloseTo(c.x, 6);
      expect(pt.y).toBeCloseTo(c.y, 6);
    }
  });

  it('moves each into the other’s parent and slot under composed frames, children riding along', () => {
    const scene = sceneWith(true);
    const g1 = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 100, 100, 100) });
    const g2 = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(300, 0, 100, 100) });
    const a = scene.add({ kind: 'group', layer: 'main', parent: g1, data: {}, pose: box(10, 10, 20, 20) });
    const inA = scene.add({ kind: 'mark', layer: 'main', parent: a, data: {}, pose: box(2, 2, 4, 4) });
    const x = scene.add({ kind: 'mark', layer: 'main', parent: g2, data: {}, pose: box(0, 0) });
    const b = scene.add({ kind: 'group', layer: 'main', parent: g2, data: {}, pose: box(40, 50, 20, 20) });
    const y = scene.add({ kind: 'mark', layer: 'main', parent: g2, data: {}, pose: box(0, 0) });
    const aWorld = worldOf(scene, a);
    const bWorld = worldOf(scene, b);
    const inWorld = worldOf(scene, inA);
    swap(scene, a, b);
    expect(scene.get(a)!.parent).toBe(g2);
    expect(scene.get(b)!.parent).toBe(g1);
    expect(scene.childrenOf(g2)).toEqual([x, a, y]);
    expectSamePose(worldOf(scene, a), bWorld);
    expectSamePose(worldOf(scene, b), aWorld);
    expectSamePose(worldOf(scene, inA), { ...inWorld, x: inWorld.x + bWorld.x - aWorld.x, y: inWorld.y + bWorld.y - aWorld.y });
    scene.undo();
    expect(scene.get(a)!.parent).toBe(g1);
    expect(scene.childrenOf(g2)).toEqual([x, b, y]);
    expectSamePose(worldOf(scene, a), aWorld);
  });

  it('trades layers along with places', () => {
    const scene = sceneWith(false);
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0) });
    const b = scene.add({ kind: 'mark', layer: 'top', data: {}, pose: box(50, 0) });
    swap(scene, a, b);
    expect(scene.get(a)!.layer).toBe('top');
    expect(scene.get(b)!.layer).toBe('main');
  });
});

describe('swapOps in a paged scene', () => {
  it('leaves a node following one of the pair on its page when the swap keeps that one on the page', () => {
    const { scene } = pagedScene();
    const rect = (x: number) => ({ x, y: 10, width: 10, height: 10 });
    const g = scene.add({ kind: 'group', layer: 'ink', parent: PAGE_A, data: {}, pose: rect(30) });
    const b = scene.add({ kind: 'mark', layer: 'ink', parent: g, data: {}, pose: rect(30) });
    const f = scene.add({ kind: 'mark', layer: 'ink', parent: PAGE_A, data: {}, pose: rect(0), dependsOn: [ON_PAGE] });
    const ops = swapOps(scene as never, ON_PAGE, b);
    expect(ops).not.toBeNull();
    scene.applyBatch(ops!, 'Swap', defaultCommitAdapter(scene as never));
    expect(scene.get(ON_PAGE)!.parent).toBe(g);
    expect(scene.get(f)!.parent).toBe(PAGE_A);
  });
});

describe('swapOps with geometry held in data', () => {
  it('leaves each path where its node lands, in its new parent’s frame', () => {
    const scene = createScene<{ path?: Path }, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const inBox = (x: number, y: number) => ({ path: rectPath(x, y, 10, 10) });
    const g1 = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 100, 100, 100) });
    const g2 = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(300, 0, 100, 100) });
    const a = scene.add({ kind: 'mark', layer: 'main', parent: g1, data: inBox(10, 10), pose: box(10, 10) });
    const b = scene.add({ kind: 'mark', layer: 'main', parent: g2, data: inBox(40, 50), pose: box(40, 50) });
    const ops = swapOps(scene as never, a, b, { geometryProjection: PATH_GEOMETRY_PROJECTION });
    scene.applyBatch(ops!, 'Swap', defaultCommitAdapter(scene as never));
    for (const [id, x, y] of [[a, 40, 50], [b, 10, 10]] as const) {
      expect(scene.get(id)!.pose).toMatchObject({ x, y });
      expect(boundsOfPath(scene.get(id)!.data.path!)).toMatchObject({ x, y });
    }
  });
});
