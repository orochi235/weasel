import { expect, it } from 'vitest';
import { createScene, ownClipOf, RIGID_POSE_COMPOSITION, unionOfChildren, worldPoseOf, type RectPose } from '@weasel-js/core';
import { boundsOfPath, rectPath } from '@weasel-js/geom';
import { bakeSymmetry } from './bake';
import { symmetryGroupSpec, symmetryRegistry } from './group';
import { VERTICAL_AXIS, type SymmetrySpec } from './kinds';

const box = (x: number) => ({ x, y: 0, width: 10, height: 10 });
function setup(pan = 0.5, symmetry: Partial<SymmetrySpec> = { kind: 'mirror', angle: VERTICAL_AXIS }) {
  const scene = createScene<unknown, 'main' | 'near' | 'top', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'near', parallax: { pan } }, { id: 'top' }],
    registry: symmetryRegistry,
    composition: RIGID_POSE_COMPOSITION,
  });
  const group = scene.add(symmetryGroupSpec({ layer: 'main', center: { x: 0, y: 0 }, symmetry }) as never);
  const bake = () => bakeSymmetry(scene as never, group)!;
  const shown = (id: ReturnType<typeof scene.add>) => worldPoseOf(scene as never, id, 'shown') as RectPose;
  return { scene, group, bake, shown };
}

it.each([1, 2])('keeps scroll through %i derived envelopes', (depth) => {
  const { scene, group, bake, shown } = setup();
  let parent = group;
  for (let i = 0; i < depth; i++) {
    parent = scene.add({ kind: 'group', layer: 'main', parent, pose: box(0), data: {}, dependsOn: 'children', derivePose: unionOfChildren as never });
  }
  const mark = scene.add({ kind: 'mark', layer: 'main', parent, pose: box(20), data: {} });
  scene.scroll.set(group, { x: 0, y: 100 });
  const before = shown(mark);
  bake();
  const copy = [...scene.nodes.values()].find((n) => n.kind === 'mark' && n.id !== mark)!;
  expect(shown(mark).y).toBe(before.y);
  expect(shown(copy.id)).toMatchObject({ x: -30, y: before.y });
});

it('copies across equivalent parallax settings', () => {
  const { scene, group, bake } = setup(1);
  scene.add({ kind: 'mark', layer: 'near', parent: group, pose: box(20), data: {} });
  const result = bake();
  expect(result.skipped).toEqual([]);
  expect(scene.childrenOf(result.group)).toHaveLength(2);
});

it('copies through a structural group on a different plane', () => {
  const { scene, group, bake, shown } = setup();
  const parent = scene.add({ kind: 'group', layer: 'near', parent: group, pose: box(30), data: {} });
  const mark = scene.add({ kind: 'mark', layer: 'top', parent, pose: box(20), data: {} });
  expect(bake().skipped).toEqual([]);
  const copy = [...scene.nodes.values()].find((n) => n.kind === 'mark' && n.id !== mark)!;
  expect(shown(copy.id).x).toBe(-60);
});

it('reports paint cut by a clip on another plane', () => {
  const { scene, group, bake } = setup();
  const parent = scene.add({ kind: 'group', layer: 'near', parent: group, pose: box(30), data: {}, clip: 'outline' });
  const mark = scene.add({ kind: 'mark', layer: 'top', parent, pose: box(0), data: {} });
  const result = bake();
  expect(result.skipped).toEqual([mark]);
  expect(scene.childrenOf(result.group)).toEqual([parent]);
});

it('bakes a nested mark’s child copies without repeating its own paint', () => {
  const { scene, group, bake, shown } = setup();
  const mark = scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: box(20), data: { name: 'parent' },
    copiesFromPose: () => [[1, 0, 0, 1, 100, 0]],
  });
  scene.add({ kind: 'mark', layer: 'main', parent: mark, pose: box(5), data: { name: 'child' } });
  bake();
  const xs = (name: string) => [...scene.nodes.values()]
    .filter((n) => (n.data as { name?: string } | undefined)?.name === name)
    .map((n) => shown(n.id).x).sort((a, b) => a - b);
  expect(xs('parent')).toEqual([-30, 20]);
  expect(xs('child')).toEqual([-135, -35, 25, 125]);
});

it('stores a carried pose when its derivation follows an external source', () => {
  const { scene, group, bake, shown } = setup();
  const source = scene.add({ kind: 'mark', layer: 'main', pose: box(20), data: {} });
  const mark = scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: box(0), data: { derived: true },
    dependsOn: [source], derivePose: () => box(20),
  });
  bake();
  const copy = [...scene.nodes.values()].find((n) => n.id !== mark && (n.data as { derived?: boolean } | undefined)?.derived)!;
  expect(shown(copy.id).x).toBe(-30);
});

it('places a child in its parent’s final derived frame', () => {
  const { scene, group, bake, shown } = setup(0.5, { kind: 'repeat', angle: 0, spacing: 100, count: 2 });
  const source = scene.mintId();
  const parent = scene.add({
    kind: 'group', layer: 'main', parent: group, pose: box(0), data: {},
    dependsOn: [source], derivePose: (_, [input]) => input?.pose ?? null,
  });
  scene.add({ kind: 'mark', layer: 'main', parent: group, id: source, pose: box(20), data: {} });
  const mark = scene.add({ kind: 'mark', layer: 'main', parent, pose: box(5), data: { child: true } });
  bake();
  const copy = [...scene.nodes.values()].find((n) => n.id !== mark && (n.data as { child?: boolean } | undefined)?.child)!;
  expect(shown(copy.id).x).toBe(125);
});

it('stores a derived path when its source is outside the bake', () => {
  const { scene, group, bake, shown } = setup();
  const source = scene.add({ kind: 'mark', layer: 'main', pose: box(20), data: {} });
  const mark = scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: box(20), data: { route: true },
    dependsOn: [source], derivePath: () => rectPath(20, 0, 4, 10),
  });
  bake();
  const copy = [...scene.nodes.values()].find((n) => n.id !== mark && (n.data as { route?: boolean } | undefined)?.route)!;
  expect(copy.derivePath).toBeUndefined();
  expect(copy.dependsOn).toBeUndefined();
  expect(shown(copy.id)).toMatchObject({ x: -24, width: 4 });
  expect(copy.data).toMatchObject({ path: rectPath(0, 0, 4, 10) });
});

it('stores a nested clip factory’s reflected clip', () => {
  const { scene, group, bake, shown } = setup();
  const parent = scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: box(20), data: { path: rectPath(0, 0, 10, 10) },
    clipFromPose: (pose) => rectPath(pose.x, pose.y, 5, 10),
  });
  const mark = scene.add({ kind: 'mark', layer: 'main', parent, pose: box(0), data: {} });
  bake();
  const copy = [...scene.nodes.values()].find((n) => n.kind === 'mark' && n.id !== mark && n.id !== parent && scene.childrenOf(n.id).length > 0)!;
  const clip = scene.get(scene.childrenOf(copy.id)[0]!)!;
  expect(clip.clip).toBe('outline');
  expect(boundsOfPath(ownClipOf(clip, shown(clip.id))!).x).toBe(-25);
  expect(copy.data).toEqual({ path: rectPath(0, 0, 10, 10) });
});
