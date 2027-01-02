import { describe, expect, it } from 'vitest';
import { multiply, rotate, translate } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import type { NodeId, Scene } from 'core/scene/types';
import { sceneContentBounds } from './contentBounds';

const BOX: RectPose = { x: 0, y: 0, width: 0, height: 0 };
const box = (x: number, y: number, w: number, h: number): RectPose => ({ x, y, width: w, height: h });

/** Each node's box: a mark's own pose, a group's the union of what is under it. */
function boxOf(scene: Scene<unknown, 'main', RectPose>) {
  const of = (id: NodeId): RectPose | null => {
    const n = scene.get(id)!;
    const parts = [n.kind === 'mark' ? n.pose : null, ...scene.childrenOf(id).map(of)].filter((b): b is RectPose => b !== null);
    if (parts.length === 0) return null;
    const x0 = Math.min(...parts.map((b) => b.x));
    const y0 = Math.min(...parts.map((b) => b.y));
    const x1 = Math.max(...parts.map((b) => b.x + b.width));
    const y1 = Math.max(...parts.map((b) => b.y + b.height));
    return box(x0, y0, x1 - x0, y1 - y0);
  };
  return of;
}

const make = () => createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });

describe('sceneContentBounds', () => {
  it('is the union of the shown roots, null for an empty scene', () => {
    const scene = make();
    expect(sceneContentBounds(scene, boxOf(scene))).toBeNull();
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {} });
    scene.add({ kind: 'mark', layer: 'main', pose: box(20, 5, 10, 10), data: {} });
    scene.add({ kind: 'mark', layer: 'main', pose: box(500, 500, 10, 10), data: {}, hidden: true });
    expect(sceneContentBounds(scene, boxOf(scene))).toEqual(box(0, 0, 30, 15));
  });

  it('measures a selection with deeply nested groups', () => {
    const scene = make();
    const root = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {} });
    const group = scene.get(root)!;
    const depth = 20_000;
    const ids = Array.from({ length: depth }, (_, i) => `nested-${i}` as NodeId);
    const next = new Map(ids.map((id, i) => [id, ids.slice(i + 1, i + 2)]));
    next.set(root, ids.slice(0, 1));
    const nested: typeof scene = {
      ...scene,
      get: (id) => id === root ? group : { ...group, id },
      childrenOf: (id) => id === null ? [root] : next.get(id) ?? [],
    };
    const bounds = box(0, 0, 10, 10);
    expect(sceneContentBounds(nested, () => bounds, undefined, { of: [root] })).toEqual(bounds);
  });

  it('reaches every copy a group draws, and the copies of a group inside it', () => {
    const scene = make();
    const outer = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, copiesFromPose: () => [translate(100, 0)] });
    const inner = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: outer, copiesFromPose: () => [translate(0, 50)] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: inner });
    expect(sceneContentBounds(scene, boxOf(scene))).toEqual(box(0, 0, 110, 60));
  });

  it('carries separated children individually through a rotated copy', () => {
    const scene = make();
    const group = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {},
      copiesFromPose: () => [rotate(-Math.PI / 4)] });
    for (const center of [-100, 100]) {
      scene.add({ kind: 'mark', layer: 'main', pose: box(center - 1, center - 1, 2, 2), data: {}, parent: group });
    }
    const bounds = sceneContentBounds(scene, boxOf(scene))!;
    expect(bounds.y).toBeCloseTo(-101);
    expect(bounds.height).toBeCloseTo(202);
    expect(bounds.width).toBeCloseTo(202 * Math.SQRT2);
  });

  it('leaves out the copies of a hidden group', () => {
    const scene = make();
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {} });
    const g = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, hidden: true, copiesFromPose: () => [translate(100, 0)] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: g });
    expect(sceneContentBounds(scene, boxOf(scene))).toEqual(box(0, 0, 10, 10));
  });

  it('leaves out the copies of a group a node consumes as an operand', () => {
    const scene = make();
    const b = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, consumesChildren: true });
    const g = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: b, copiesFromPose: () => [translate(100, 0)] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: g });
    expect(sceneContentBounds(scene, boxOf(scene))).toEqual(box(0, 0, 10, 10));
  });

  it('leaves out the operands of a node on a hidden layer that consumes them', () => {
    const scene = createScene<unknown, 'off' | 'main', RectPose>({ systemLayers: [{ id: 'off', visible: false }, { id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {} });
    const b = scene.add({ kind: 'mark', layer: 'off', pose: box(0, 0, 10, 10), data: {}, consumesChildren: true });
    scene.add({ kind: 'mark', layer: 'main', pose: box(200, 0, 10, 10), data: {}, parent: b });
    expect(sceneContentBounds(scene, boxOf(scene as never))).toEqual(box(0, 0, 10, 10));
  });

  it('computes copies from the pose `poseOf` answers', () => {
    const scene = make();
    const g = scene.add({
      kind: 'group', layer: 'main', pose: BOX, data: {},
      copiesFromPose: (pose) => [translate((pose as RectPose).x, 0)],
    });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: g });
    expect(sceneContentBounds(scene, boxOf(scene), () => box(40, 0, 0, 0))).toEqual(box(0, 0, 50, 10));
  });
  it('counts what a root on a hidden layer holds on a shown one, and a hidden-layer group\'s copies of it', () => {
    const scene = createScene<unknown, 'main' | 'off', RectPose>({ systemLayers: [{ id: 'off', visible: false }, { id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'off', pose: BOX, data: {}, copiesFromPose: () => [translate(100, 0)] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: g });
    scene.add({ kind: 'mark', layer: 'off', pose: box(500, 500, 10, 10), data: {}, parent: g });
    scene.add({ kind: 'mark', layer: 'off', pose: box(-500, 0, 10, 10), data: {} });
    const of = boxOf(scene as never) as (id: NodeId) => RectPose | null;
    expect(sceneContentBounds(scene, (id) => (scene.get(id)!.layer === 'off' && scene.get(id)!.kind === 'mark' ? null : of(id)))).toEqual(box(0, 0, 110, 10));
  });
  it('carries only a copying group\'s children through its copies, not its own paint', () => {
    const scene = make();
    const g = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 50, 10), data: {}, copiesFromPose: () => [translate(100, 0)] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: g });
    expect(sceneContentBounds(scene, boxOf(scene))).toEqual(box(0, 0, 110, 10));
  });

  it('leaves out the copies of a group under a hidden ancestor', () => {
    const scene = make();
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {} });
    const h = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, hidden: true });
    const g = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: h, copiesFromPose: () => [translate(100, 0)] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: g });
    expect(sceneContentBounds(scene, boxOf(scene))).toEqual(box(0, 0, 10, 10));
  });

  it('draws no copies of the operands of a copying node on a hidden layer that consumes them', () => {
    const scene = createScene<unknown, 'off' | 'main', RectPose>({ systemLayers: [{ id: 'off', visible: false }, { id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {} });
    const b = scene.add({
      kind: 'mark', layer: 'off', pose: box(0, 0, 10, 10), data: {}, consumesChildren: true, copiesFromPose: () => [translate(100, 0)],
    });
    scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: b });
    expect(sceneContentBounds(scene, boxOf(scene as never))).toEqual(box(0, 0, 10, 10));
  });
});

describe('sceneContentBounds of some nodes', () => {
  const copier = (by: number) => ({ copiesFromPose: () => [translate(by, 0)] });

  it('boxes them where the containers above them draw them, and what they hold in its own copies', () => {
    const scene = make();
    const outer = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, ...copier(100) });
    const inner = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: outer, copiesFromPose: () => [translate(0, 50)] });
    const leaf = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: inner });
    const beside = scene.add({ kind: 'mark', layer: 'main', pose: box(20, 0, 10, 10), data: {}, parent: outer });
    const of = (...ids: NodeId[]) => sceneContentBounds(scene, boxOf(scene), undefined, { of: ids });
    expect(of(leaf)).toEqual(box(0, 0, 110, 60));
    expect(of(inner)).toEqual(box(0, 0, 110, 60));
    expect(of(beside)).toEqual(box(20, 0, 110, 10));
    expect(of(leaf, beside)).toEqual(box(0, 0, 130, 60));
    expect(of()).toBeNull();
  });

  it('carries a turned selection through a copy that cancels its turn', () => {
    const scene = make();
    const turn = Math.PI / 4;
    const group = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {},
      copiesFromPose: () => [multiply(translate(200, 0), rotate(-turn))] });
    const pose = { ...box(-50, -5, 100, 10), rotation: turn };
    const child = scene.add({ kind: 'mark', layer: 'main', pose, data: {}, parent: group });
    const bounds = sceneContentBounds(scene, () => pose, undefined, { of: [child] })!;
    expect(bounds.x + bounds.width).toBeCloseTo(250);
    expect(bounds.height).toBeCloseTo(110 / Math.SQRT2);
  });

  it('answers null for an operand, and for what is under a hidden node', () => {
    const scene = make();
    const b = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, consumesChildren: true });
    const operand = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: b });
    const h = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, hidden: true });
    const under = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent: h });
    expect(sceneContentBounds(scene, boxOf(scene), undefined, { of: [operand, under] })).toBeNull();
  });

  it('takes the layers that count from `layerDraws`, whatever the scene shows', () => {
    const scene = createScene<unknown, 'off' | 'main', RectPose>({ systemLayers: [{ id: 'off', visible: false }, { id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'off', pose: box(0, 0, 10, 10), data: {} });
    scene.add({ kind: 'mark', layer: 'main', pose: box(50, 0, 10, 10), data: {} });
    expect(sceneContentBounds(scene, boxOf(scene as never), undefined, { layerDraws: (l) => l === 'off' })).toEqual(box(0, 0, 10, 10));
  });

  it('past 4,096 composed copies answers a box no smaller, without composing them', () => {
    const scene = make();
    // 100 copies at each of five levels: ten thousand million places.
    let parent: NodeId | null = null;
    for (let i = 0; i < 5; i++) {
      parent = scene.add({
        kind: 'group', layer: 'main', pose: BOX, data: {}, parent,
        copiesFromPose: () => Array.from({ length: 100 }, (_, k) => translate((k + 1) * (i % 2), (k + 1) * ((i + 1) % 2))),
      });
    }
    const leaf = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 10, 10), data: {}, parent });
    for (const opts of [{}, { of: [leaf] }]) {
      // Moves alone, so carrying the box a level at a time loses nothing: three levels down by 100 each, two across.
      expect(sceneContentBounds(scene, boxOf(scene), undefined, opts)).toEqual(box(0, 0, 210, 310));
    }
  });
});
