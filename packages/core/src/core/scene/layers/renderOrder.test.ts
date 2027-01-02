/**
 * Differential test for `renderOrder()` and `renderOrderNodes()`.
 *
 * `legacyRenderOrder` below is a transcription of the original layer-major
 * implementation — one full DFS of the tree per layer, yielding only the nodes
 * whose layer matched that pass. The live implementation buckets in a single
 * pass instead, and takes a separate branch when there is exactly one layer.
 * This file exists to hold all of them to the same sequence forever, because
 * render order drives painting and hit-testing: a divergence surfaces as a
 * z-order bug or a node that cannot be clicked, not as a crash.
 */
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createRenderOrder } from './renderOrder';
import { IDENTITY_POSE_COMPOSITION } from '../posing/composeFrame';
import { createScene } from '../scene';
import { asNodeId } from '../types';
import type { NodeId, Scene } from '../types';

type Data = { n: number };
type AnyScene = Scene<Data, string, unknown>;

const POSE = { x: 0, y: 0, width: 10, height: 10 };

it('keeps cached render order intact when an array consumer tries to reorder it', () => {
  const scene = createScene({ systemLayers: [{ id: 'ink' }] });
  const first = scene.add({ kind: 'mark', layer: 'ink', pose: POSE, data: null });
  const second = scene.add({ kind: 'mark', layer: 'ink', pose: POSE, data: null });
  for (const order of [scene.renderOrder(), scene.renderOrderNodes(), scene.nodesOnLayer('ink')]) {
    if (Array.isArray(order)) expect(() => order.reverse()).toThrow(TypeError);
  }
  expect([...scene.renderOrder()]).toEqual([first, second]);
});

/** The pre-2026-08 implementation: one whole-tree DFS per layer. */
function legacyRenderOrder(scene: AnyScene): NodeId[] {
  const out: NodeId[] = [];
  for (const layer of scene.layers) {
    const stack: NodeId[] = [...scene.roots].reverse();
    while (stack.length > 0) {
      const id = stack.pop()!;
      const node = scene.get(id);
      if (!node) continue;
      if (node.layer === layer.id) out.push(id);
      if (node.kind === 'group') {
        const kids = scene.childrenOf(id);
        for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
      }
    }
  }
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sceneWithLayers(count: number): AnyScene {
  return createScene<Data, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: Array.from({ length: count }, (_, i) => ({ id: `L${i}` })),
  });
}

function agree(scene: AnyScene, what: string): NodeId[] {
  const actual = [...scene.renderOrder()];
  expect(actual, what).toEqual(legacyRenderOrder(scene));
  expect(scene.renderOrderNodes().map((n) => n.id), `${what} (nodes)`).toEqual(actual);
  return actual;
}

/**
 * A scene of `nodes` nodes over `layers` layers, grown by repeatedly attaching
 * to a randomly chosen existing container (or a root). A child may never sit
 * below its parent's layer, so each node's layer is drawn from the range at or
 * above its parent's — which is exactly the case where layer-major order and
 * tree order disagree, and therefore the case worth generating.
 */
function randomScene(seed: number, layers: number, nodes: number): AnyScene {
  const rnd = mulberry32(seed);
  const scene = sceneWithLayers(layers);
  const containers: Array<{ id: NodeId | null; layerIndex: number }> = [
    { id: null, layerIndex: 0 },
  ];
  for (let n = 0; n < nodes; n++) {
    const slot = containers[Math.floor(rnd() * containers.length)];
    const layerIndex = slot.layerIndex
      + Math.floor(rnd() * (layers - slot.layerIndex));
    const kind = rnd() < 0.3 ? 'group' : 'mark';
    const id = scene.add({
      kind,
      layer: `L${layerIndex}`,
      pose: POSE,
      data: { n },
      ...(slot.id !== null ? { parent: slot.id } : {}),
    });
    if (kind === 'group') containers.push({ id, layerIndex });
  }
  return scene;
}

describe('renderOrder — single-pass bucketing matches the layer-major walk', () => {
  it('empty scene', () => {
    expect(agree(sceneWithLayers(3), 'empty')).toEqual([]);
  });

  it('single node', () => {
    const s = sceneWithLayers(1);
    const a = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 0 } });
    expect(agree(s, 'single')).toEqual([a]);
  });

  it('multiple roots on one layer keep insertion order', () => {
    const s = sceneWithLayers(1);
    const ids = [0, 1, 2, 3].map((n) =>
      s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n } }));
    expect(agree(s, 'multi-root')).toEqual(ids);
  });

  it('empty layers contribute nothing', () => {
    const s = sceneWithLayers(8);
    const a = s.add({ kind: 'mark', layer: 'L7', pose: POSE, data: { n: 0 } });
    const b = s.add({ kind: 'mark', layer: 'L3', pose: POSE, data: { n: 1 } });
    expect(agree(s, 'sparse layers')).toEqual([b, a]);
  });

  it('a child on a higher layer than its container sorts after it', () => {
    const s = sceneWithLayers(3);
    const box = s.add({ kind: 'group', layer: 'L0', pose: POSE, data: { n: 0 } });
    const high = s.add({ kind: 'mark', layer: 'L2', pose: POSE, data: { n: 1 }, parent: box });
    const low = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 2 }, parent: box });
    const after = s.add({ kind: 'mark', layer: 'L1', pose: POSE, data: { n: 3 } });
    expect(agree(s, 'child above parent')).toEqual([box, low, after, high]);
  });

  it('deep container nesting stays preorder within its layer', () => {
    const s = sceneWithLayers(2);
    const ids: NodeId[] = [];
    let parent: NodeId | null = null;
    for (let d = 0; d < 40; d++) {
      const id: NodeId = s.add({
        kind: 'group', layer: 'L0', pose: POSE, data: { n: d },
        ...(parent !== null ? { parent } : {}),
      });
      ids.push(id);
      parent = id;
    }
    expect(agree(s, 'deep chain')).toEqual(ids);
  });

  it('a dangling child id is skipped, and stops its subtree', () => {
    const s = sceneWithLayers(2);
    const box = s.add({ kind: 'group', layer: 'L0', pose: POSE, data: { n: 0 } });
    const inner = s.add({ kind: 'group', layer: 'L0', pose: POSE, data: { n: 1 }, parent: box });
    s.add({ kind: 'mark', layer: 'L1', pose: POSE, data: { n: 2 }, parent: inner });
    const tail = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 3 } });
    // `nodes` and `roots` are live views onto scene state; drop the record
    // without unlinking it so the traversal meets an id it cannot resolve.
    (s.nodes as Map<NodeId, unknown>).delete(inner);
    (s.roots as NodeId[]).push(asNodeId('ghost'));
    expect(agree(s, 'dangling child')).toEqual([box, tail]);
  });

  it('agrees across 200 generated scenes', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const layers = 1 + (seed % 8);
      const nodes = 1 + (seed * 7) % 120;
      const scene = randomScene(seed, layers, nodes);
      agree(scene, `seed ${seed} (${layers} layers, ${nodes} nodes)`);
      expect([...scene.renderOrder()], `seed ${seed} yields every node`)
        .toHaveLength(nodes);
    }
  });

  it('agrees after removals, reparenting, reordering and setLayer', () => {
    for (let seed = 500; seed < 540; seed++) {
      const rnd = mulberry32(seed);
      const scene = randomScene(seed, 1 + (seed % 5), 60);
      for (let step = 0; step < 25; step++) {
        const live = [...scene.renderOrder()];
        if (live.length === 0) break;
        const id = live[Math.floor(rnd() * live.length)];
        const roll = rnd();
        if (roll < 0.25) {
          scene.remove(id);
        } else if (roll < 0.5) {
          scene.move(id, null);
        } else if (roll < 0.75) {
          scene.reorder(id, Math.floor(rnd() * 4));
        } else {
          scene.undo();
        }
        agree(scene, `seed ${seed} step ${step}`);
      }
    }
  });

  it('agrees after a layer is added, reordered and removed', () => {
    const s = sceneWithLayers(2);
    s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 0 } });
    s.add({ kind: 'mark', layer: 'L1', pose: POSE, data: { n: 1 } });
    s.addLayer({ id: 'extra', name: 'Extra' });
    s.add({ kind: 'mark', layer: 'extra', pose: POSE, data: { n: 2 } });
    agree(s, 'after addLayer');
    s.moveLayer('extra', 0);
    agree(s, 'after moveLayer');
    s.removeLayer('extra');
    agree(s, 'after removeLayer');
    s.undo();
    agree(s, 'after undo of removeLayer');
    expect(s.layers.map((l) => l.id)).toContain('extra');
  });
});

/**
 * Both walks are cached against a structural-generation counter. A structural
 * edit that forgets to bump it serves a stale order — nodes painted in the
 * wrong z-order, or unpickable — so every structural op gets checked against
 * the live-tree walk, and the two non-structural ones are held to *not*
 * invalidating, which is the whole point of the cache.
 */
describe('renderOrder — caching invalidates on exactly the structural edits', () => {
  function twoLayerScene(): { s: AnyScene; a: NodeId; b: NodeId } {
    const s = sceneWithLayers(2);
    const a = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 0 } });
    const b = s.add({ kind: 'mark', layer: 'L1', pose: POSE, data: { n: 1 } });
    return { s, a, b };
  }

  it('reuses the array while nothing structural changes', () => {
    const { s } = twoLayerScene();
    expect(s.renderOrderNodes()).toBe(s.renderOrderNodes());
    expect(s.renderOrder()).toBe(s.renderOrder());
  });

  it('setPose and setData do not invalidate — they fire per frame during a drag', () => {
    const { s, a } = twoLayerScene();
    const before = s.renderOrderNodes();
    s.setPose(a, { x: 99, y: 99, width: 1, height: 1 });
    s.update(a, { data: { n: 42 } });
    expect(s.renderOrderNodes()).toBe(before);
    agree(s, 'after pose/data edits');
  });

  it('setLayer invalidates', () => {
    // `a` is added first but sits on the upper layer, so layer-major order
    // puts it last. Moving it down to L0 flips the pair — a fixture where both
    // nodes share a layer would reorder to the same sequence and prove nothing.
    const s = sceneWithLayers(2);
    const a = s.add({ kind: 'mark', layer: 'L1', pose: POSE, data: { n: 0 } });
    const b = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 1 } });
    expect([...s.renderOrder()]).toEqual([b, a]);

    s.setLayer(a, 'L0');
    expect([...s.renderOrder()]).toEqual([a, b]);
    agree(s, 'after setLayer');

    s.undo();
    expect([...s.renderOrder()]).toEqual([b, a]);
    agree(s, 'after undo of setLayer');
  });

  it('add and remove invalidate', () => {
    const { s } = twoLayerScene();
    agree(s, 'seeded');
    const c = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 2 } });
    agree(s, 'after add');
    s.remove(c);
    agree(s, 'after remove');
    s.undo();
    agree(s, 'after undo of remove');
    s.redo();
    agree(s, 'after redo of remove');
  });

  it('reparenting and reordering invalidate', () => {
    const s = sceneWithLayers(1);
    const box = s.add({ kind: 'group', layer: 'L0', pose: POSE, data: { n: 0 } });
    const leaf = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 1 } });
    s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 2 } });
    agree(s, 'seeded');
    s.move(leaf, box);
    agree(s, 'after reparent');
    s.move(leaf, null);
    agree(s, 'after unparent');
    s.reorder(leaf, 0);
    agree(s, 'after reorder');
  });

  it('renameLayer and setLayerVisible leave the order alone', () => {
    const { s } = twoLayerScene();
    s.addLayer({ id: 'extra', name: 'Extra' });
    const before = s.renderOrderNodes();
    s.renameLayer('extra', 'Renamed');
    s.setLayerVisible('L0', false);
    // renderOrder is visibility-blind by design; painters filter, not the walk.
    expect(s.renderOrderNodes()).toBe(before);
    agree(s, 'after rename/visibility');
  });

  it('loadState invalidates', () => {
    const { s } = twoLayerScene();
    const snapshot = s.toJSON();
    s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 9 } });
    expect([...s.renderOrder()]).toHaveLength(3);
    s.loadState(snapshot);
    expect([...s.renderOrder()]).toHaveLength(2);
    agree(s, 'after loadState');
  });

  it('loading an empty snapshot invalidates', () => {
    // Reloading a populated snapshot re-adds nodes, and each `add` bumps the
    // counter on its own — so only an empty snapshot proves `loadState` clears
    // the cache itself. Without that, the walk would keep serving deleted nodes.
    const empty = sceneWithLayers(2).toJSON();
    const { s } = twoLayerScene();
    expect([...s.renderOrder()]).toHaveLength(2);

    s.loadState(empty);

    expect([...s.renderOrder()]).toEqual([]);
    expect(s.renderOrderNodes()).toEqual([]);
    agree(s, 'after loading an empty snapshot');
  });
});

describe('nodesOnLayer', () => {
  it('matches filtering renderOrderNodes, on a random scene', () => {
    for (const seed of [1, 7, 23]) {
      const s = randomScene(seed, 4, 60);
      for (const layer of s.layers) {
        expect(s.nodesOnLayer(layer.id).map((n) => n.id), `seed ${seed} / ${layer.id}`).toEqual(
          s.renderOrderNodes().filter((n) => n.layer === layer.id).map((n) => n.id),
        );
      }
    }
  });

  it('yields an empty array for a layer with no nodes, and for an unknown one', () => {
    const s = sceneWithLayers(2);
    s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 0 } });
    expect(s.nodesOnLayer('L1')).toEqual([]);
    expect(s.nodesOnLayer('nope')).toEqual([]);
  });

  it('survives a pose edit and invalidates on a structural one', () => {
    const s = sceneWithLayers(2);
    const a = s.add({ kind: 'mark', layer: 'L0', pose: POSE, data: { n: 0 } });
    const before = s.nodesOnLayer('L0');
    s.setPose(a, { x: 5, y: 5, width: 1, height: 1 });
    expect(s.nodesOnLayer('L0')).toBe(before);

    s.setLayer(a, 'L1');
    expect(s.nodesOnLayer('L0')).toEqual([]);
    expect(s.nodesOnLayer('L1').map((n) => n.id)).toEqual([a]);

    s.remove(a);
    expect(s.nodesOnLayer('L1')).toEqual([]);
  });
});

describe('invalidate', () => {
  it('lets go of the nodes it cached at once, before any read', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    type N = { id: NodeId; layer: string; data: object };
    const state = {
      nodes: new Map<NodeId, N>(),
      roots: [] as NodeId[],
      layers: [{ id: 'a' }, { id: 'b' }],
      layerIndex: new Map([['a', 0], ['b', 1]]),
    };
    // The cast: the walks read only id, layer and children of a node.
    const order = createRenderOrder(state as never);
    const fill = (): WeakRef<object> => {
      const data = {};
      for (const [i, layer] of ['a', 'b'].entries()) {
        const id = asNodeId(`n${i}`);
        state.nodes.set(id, { id, layer, data });
        state.roots.push(id);
      }
      expect(order.ids()).toHaveLength(2);
      expect(order.nodes()).toHaveLength(2);
      expect(order.nodesOnLayer('a')).toHaveLength(1);
      return new WeakRef(data);
    };
    const ref = fill();
    state.nodes.clear();
    state.roots.length = 0;
    order.invalidate();
    for (let i = 0; i < 10 && ref.deref(); i++) {
      await new Promise((r) => setTimeout(r, 0));
      gc();
    }
    expect(ref.deref()).toBeUndefined();
    expect(order.nodes()).toEqual([]);
  });
});
