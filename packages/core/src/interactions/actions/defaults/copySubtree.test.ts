import { describe, it, expect } from 'vitest';
import { copyOps } from './copySubtree';
import { createScene } from 'core/scene/scene';
import type { Node, RectPose } from 'core/scene/types';
import { boundsOfPath, polygonFromPoints, type Path } from '@weasel-js/geom';

type N = Node<{ label: string }, 'main', RectPose>;
const POSE: RectPose = { x: 0, y: 0, width: 10, height: 10 };

function makeScene() {
  const scene = createScene<{ label: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const leaf = (label: string, extra: object = {}) =>
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { label }, ...extra });
  const a = leaf('a');
  const b = leaf('b');
  const edge = leaf('edge', { dependsOn: [a, b], derivePath: () => null });
  return { scene, a, b, edge };
}

function copy(scene: ReturnType<typeof makeScene>['scene'], ids: string[]) {
  const { ops } = copyOps(scene as never, ids, (_id, node) => ({ pose: node.pose }), 'Copy');
  const nodes = ops.map((o) => (o.args as { node: N }).node);
  return new Map(nodes.map((n) => [n.data.label, n]));
}

describe('copyOps and a derived node', () => {
  it('points a copied edge at the copies of what it depends on', () => {
    const { scene, a, b, edge } = makeScene();
    const copies = copy(scene, [edge, a, b]);
    expect(copies.get('edge')!.dependsOn).toEqual([copies.get('a')!.id, copies.get('b')!.id]);
    expect(scene.get(edge)!.dependsOn).toEqual([a, b]);
  });

  it("names the copies in a copied path effect's record of the sources it found hidden", () => {
    const { scene, a, b, edge } = makeScene();
    const pathEffect = { kind: 'tween', steps: 1, hideSources: true, foundHidden: [b] };
    scene.update(edge, { data: { label: 'edge', pathEffect } as never });
    const copies = copy(scene, [edge, a, b]);
    expect(copies.get('edge')!.data).toMatchObject({ pathEffect: { foundHidden: [copies.get('b')!.id] } });
    expect(scene.get(edge)!.data).toMatchObject({ pathEffect });
  });

  it('stores an edge copied without all it depends on plain, with the path it showed, following only its copies', () => {
    const { scene, a, b, edge } = makeScene();
    const copies = copy(scene, [edge, a]);
    const plain = copies.get('edge')!;
    expect(plain.derivePath).toBeUndefined();
    expect(plain.dependsOn).toEqual([copies.get('a')!.id]);
    expect(scene.get(edge)!.dependsOn).toEqual([a, b]);
  });

  it('stores an edge copied alone plain at what it showed, following nothing', () => {
    const scene = createScene<{ label: string; path?: unknown }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { label: 'a' } });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 50, width: 10, height: 10 }, data: { label: 'b' } });
    const wire = scene.add({
      kind: 'mark', layer: 'main', pose: POSE, data: { label: 'edge' }, dependsOn: [a, b],
      derivePath: (_n, deps) => polygonFromPoints(deps.map((d) => ({ x: (d!.pose as RectPose).x, y: (d!.pose as RectPose).y }))),
    });
    const { ops } = copyOps(scene as never, [wire], (_id, node) => ({ pose: node.pose }), 'Copy');
    const plain = (ops[0]!.args as { node: N & { data: { path?: Path } } }).node;
    expect(plain.derivePath).toBeUndefined();
    expect(plain.dependsOn).toBeUndefined();
    // The path it drew, from (0, 0) to (100, 50), held in the box that fits it.
    expect(plain.pose).toMatchObject({ x: 0, y: 0, width: 100, height: 50 });
    expect(plain.data.path && boundsOfPath(plain.data.path)).toMatchObject({ x: 0, y: 0, width: 100, height: 50 });
    expect(plain.data.label).toBe('edge');
  });

  it('stores a pose-derived node copied alone plain at the pose it showed', () => {
    const scene = createScene<{ label: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 40, y: 20, width: 10, height: 10 }, data: { label: 'a' } });
    const link = scene.add({
      kind: 'mark', layer: 'main', pose: POSE, data: { label: 'link' }, dependsOn: [a],
      derivePose: (_n, deps) => (deps[0]?.pose as RectPose | undefined) ?? null,
    });
    const { ops } = copyOps(scene as never, [link], (_id, node) => ({ pose: node.pose }), 'Copy');
    expect(ops).toHaveLength(1);
    const plain = (ops[0]!.args as { node: N }).node;
    expect(plain.derivePose).toBeUndefined();
    expect(plain.dependsOn).toBeUndefined();
    expect(plain.pose).toEqual({ x: 40, y: 20, width: 10, height: 10 });
  });

  it('leaves the original deriving as it did', () => {
    const { scene, a, b, edge } = makeScene();
    copy(scene, [edge]);
    expect(scene.get(edge)!.dependsOn).toEqual([a, b]);
    expect(scene.get(edge)!.derivePath).toBeDefined();
  });
});

describe('copyOps under a container on another layer', () => {
  it('puts the copy, and what of its subtree shared its layer, on the container\'s layer', () => {
    const scene = createScene<{ label: string }, 'main' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'top' }] });
    const box = scene.add({ kind: 'group', layer: 'top', pose: POSE, data: { label: 'box' } });
    const g = scene.add({ kind: 'group', layer: 'main', pose: POSE, data: { label: 'g' } });
    scene.add({ kind: 'mark', layer: 'main', parent: g, pose: POSE, data: { label: 'child' } });
    const { ops } = copyOps(scene as never, [g], (_id, node) => ({ pose: node.pose }), 'Copy', box);
    const layers = ops.map((o) => (o.args as { node: { layer: string } }).node.layer);
    expect(layers).toEqual(['top', 'top']);
  });
});

it('raises nested copies to their parent layer and preserves higher layers', () => {
  const scene = createScene<null, 'base' | 'middle' | 'top' | 'overlay', RectPose>({
    systemLayers: [{ id: 'base' }, { id: 'middle' }, { id: 'top' }, { id: 'overlay' }],
  });
  const box = scene.add({ kind: 'group', layer: 'top', pose: POSE, data: null });
  const root = scene.add({ kind: 'group', layer: 'base', pose: POSE, data: null });
  const inner = scene.add({ kind: 'group', layer: 'middle', pose: POSE, data: null, parent: root });
  scene.add({ kind: 'mark', layer: 'middle', pose: POSE, data: null, parent: inner });
  scene.add({ kind: 'mark', layer: 'overlay', pose: POSE, data: null, parent: inner });
  const { ops } = copyOps(scene as never, [root], (_id, node) => ({ pose: node.pose }), 'Copy', box);
  expect(ops.map((op) => (op.args as { node: { layer: string } }).node.layer)).toEqual(['top', 'top', 'top', 'overlay']);
});
