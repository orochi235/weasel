import { describe, it, expect } from 'vitest';
import { copyOps } from './copySubtree';
import { createScene } from 'core/scene/scene';
import type { Node, RectPose } from 'core/scene/types';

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

  it('points at the copy of each dependency copied with it, and at the original of the rest', () => {
    const { scene, a, b, edge } = makeScene();
    const copies = copy(scene, [edge, a]);
    expect(copies.get('edge')!.dependsOn).toEqual([copies.get('a')!.id, b]);
  });

  it('keeps following the originals when none of them was copied', () => {
    const { scene, a, b, edge } = makeScene();
    const copies = copy(scene, [edge]);
    expect(copies.get('edge')!.dependsOn).toEqual([a, b]);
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
