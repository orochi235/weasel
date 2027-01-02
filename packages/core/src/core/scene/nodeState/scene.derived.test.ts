import { describe, it, expect } from 'vitest';
import { createScene, loadScene } from '../scene';
import { asNodeId, type RectPose, type Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';
import { derivedDepOf, effectivePose } from '../posing/effectivePose';
import { nodeMemo } from './nodeMemo';
import { nodeAsShown } from './nodeAsShown';
import { PATH_L, PATH_M, type PolygonPath } from '@weasel-js/geom';

const LAYERS = [{ id: 'main' as const }];

/** A derivePath that draws a line between the centers of its two dependencies. */
const connectCenters = (
  _node: unknown,
  deps: readonly ({ pose: RectPose } | undefined)[],
): PolygonPath | null => {
  const from = deps[0]?.pose;
  const to = deps[1]?.pose;
  if (!from || !to) return null;
  return {
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_L]),
    coords: new Float32Array([
      from.x + from.width / 2, from.y + from.height / 2,
      to.x + to.width / 2, to.y + to.height / 2,
    ]),
    fillRule: 'nonzero',
  };
};

const registry = { derivePath: { 'test:connect': connectCenters } };

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
  const edge = scene.add({
    kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
    dependsOn: [a, b], derivePath: connectCenters,
  });
  return { scene, a, b, edge };
}

/** Nothing depends on `box`, but it moves `a`'s world pose — which is what
 *  `derivePath` reads under a non-identity pose composition. */
function setupNested() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
  const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
  const a = scene.add({ kind: 'mark', parent: box, layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
  const edge = scene.add({
    kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
    dependsOn: [a, b], derivePath: connectCenters,
  });
  return { scene, box, a, b, edge };
}

describe('derived geometry — serialization', () => {
  it('round-trips dependsOn and the derivePath registry key', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [a, b], derivePath: connectCenters,
    });

    const json = scene.toJSON();
    const node = json.nodes.find((n) => n.id === edge)!;
    expect(node.dependsOn).toEqual([a, b]);
    expect(node.derivePathKey).toBe('test:connect');

    // loadScene reads systemLayers out of the JSON — it takes no such option.
    const restored = loadScene(json, { registry });
    const live = restored.get(asNodeId(edge))!;
    expect(live.dependsOn).toEqual([a, b]);
    expect(live.derivePath).toBe(connectCenters);
  });

  it('a node with no dependsOn serializes without the fields', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const json = scene.toJSON();
    expect(json.nodes[0]!.dependsOn).toBeUndefined();
    expect(json.nodes[0]!.derivePathKey).toBeUndefined();
  });

  it('keeps derivePath attached across undo then redo', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [a, b], derivePath: connectCenters,
    });
    scene.undo();
    scene.redo();
    // kit:add replays without the spec — without a redo cache this is undefined.
    expect(scene.get(asNodeId(edge))!.derivePath).toBe(connectCenters);
  });

  it('warns rather than throwing when a derivePath key is missing at replay', () => {
    // The redo cache makes site 4's registry lookup unreachable in-process, so
    // this goes through a serialized history restored into a registry-less scene.
    const a = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const dep = a.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    a.add({
      id: asNodeId('edge'), kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [dep], derivePath: connectCenters,
    });
    a.undo();   // head state: the edge is absent; its add entry carries the derivePathKey
    const snap = a.serializeHistory();

    const b = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry: {} });
    b.loadState(a.toJSON());
    b.restoreHistory(snap);
    expect(() => b.redo()).not.toThrow();
    const node = b.get(asNodeId('edge'))!;
    expect(node.dependsOn).toEqual([dep]);
    expect(node.derivePath).toBeUndefined();
  });

  it('restores derivePath from the registry when a persisted remove is undone', () => {
    const a = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const dep = a.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    a.add({
      id: asNodeId('edge'), kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [dep], derivePath: connectCenters,
    });
    a.remove(asNodeId('edge'));

    // The round-trip is the point: JSON drops the function off the snapshot,
    // which is what leaves a restored node inert.
    const snap = JSON.parse(JSON.stringify(a.serializeHistory()));
    const b = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    b.loadState(JSON.parse(JSON.stringify(a.toJSON())));
    b.restoreHistory(snap);
    b.undo();

    const node = b.get(asNodeId('edge'))!;
    expect(node.dependsOn).toEqual([dep]);
    expect(node.derivePath).toBe(connectCenters);
  });

  it('warns rather than throwing when a removed node\'s derivePath key is unregistered', () => {
    const a = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const dep = a.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    a.add({
      id: asNodeId('edge'), kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [dep], derivePath: connectCenters,
    });
    a.remove(asNodeId('edge'));
    const snap = JSON.parse(JSON.stringify(a.serializeHistory()));

    const b = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry: {} });
    b.loadState(JSON.parse(JSON.stringify(a.toJSON())));
    b.restoreHistory(snap);
    expect(() => b.undo()).not.toThrow();
    expect(b.get(asNodeId('edge'))!.derivePath).toBeUndefined();
  });

  it('throws from toJSON when derivePath is not in the registry', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [a], derivePath: () => null,   // never registered
    });
    expect(() => scene.toJSON()).toThrow(/no matching registry key/);
  });
});

describe('derived geometry — construction-path nodes', () => {
  it('restores derivePath on undo of a remove, with no kit:add to replay', () => {
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: LAYERS,
      registry,
      initial: [
        { id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} },
        {
          id: asNodeId('edge'), kind: 'mark', layer: 'main',
          pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
          dependsOn: [asNodeId('a')], derivePath: connectCenters,
        },
      ],
    });
    expect(scene.get(asNodeId('edge'))!.derivePath).toBe(connectCenters);

    scene.remove(asNodeId('edge'));
    scene.undo();
    expect(scene.get(asNodeId('edge'))!.derivePath).toBe(connectCenters);
  });
});

describe('derived geometry — invalidation', () => {
  /** Memoize a counter against a node the way the paint path will, so a
   *  surviving cache entry is observable as a call that did not happen. */
  function derivedCount(
    scene: Scene<object, 'main', RectPose>,
    id: NodeId,
    counter: { n: number },
  ): number {
    const node = scene.get(id)!;
    return nodeMemo(node, 'test:derived', node.pose, () => ++counter.n);
  }

  it('drops the dependent memo when a dependency pose is set', () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);           // cached, as it should be

    scene.setPose(a, { x: 50, y: 0, width: 10, height: 10 });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);           // dependency moved -> recomputed
  });

  it('drops the dependent memo when a dependency pose OVERRIDE commits', () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    scene.overrides.set(a, { pose: { x: 0, y: 0, width: 10, height: 10 } });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    // This is what a drag does: mutate the entry's own pose buffer, then
    // commit. The pose REFERENCE never changes, so `set`'s invalidation is not
    // in play and a reference-keyed memo cannot see the move.
    scene.overrides.get(a)!.pose!.x = 50;
    scene.overrides.commit();

    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  // A `derivePath` reads its dependencies' nodes, not only their poses — a
  // connector that thickens with a node's weight, or draws only for nodes on a
  // given layer, is answering off `data` and `layer`. Both ops used to leave the
  // dependent's memo standing, so the geometry kept the old answer with nothing
  // to show it was stale.
  it("drops the dependent memo when a dependency's data is set", () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.update(a, { data: { weight: 3 } });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it('drops it again when a data change is undone', () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    scene.update(a, { data: { weight: 3 } });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.undo();
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it("drops the dependent memo when a dependency's layer is set", () => {
    const scene = createScene<object, 'main' | 'other', RectPose>({
      systemLayers: [{ id: 'main' as const }, { id: 'other' as const }],
      registry,
    });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [a, b], derivePath: connectCenters,
    });
    const counter = { n: 0 };
    const count = () => {
      const node = scene.get(edge)!;
      return nodeMemo(node, 'test:derived', node.pose, () => ++counter.n);
    };
    count();
    expect(counter.n).toBe(1);

    scene.setLayer(a, 'other');
    count();
    expect(counter.n).toBe(2);
  });

  it('invalidates transitively — a label on an edge on a node', () => {
    const { scene, a, edge } = setup();
    const label = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [edge], derivePath: connectCenters,
    });
    const counter = { n: 0 };
    derivedCount(scene, label, counter);
    expect(counter.n).toBe(1);

    scene.setPose(a, { x: 50, y: 0, width: 10, height: 10 });
    derivedCount(scene, label, counter);
    expect(counter.n).toBe(2);
  });

  it("restores a removed dependent's links when the removal is undone", () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    // kit:remove's apply detaches the edge's own declarations; only its revert
    // re-declares them, and the restored node is a clone with a fresh memo.
    scene.remove(edge);
    scene.undo();
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.setPose(a, { x: 50, y: 0, width: 10, height: 10 });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  /** `dependsOn` is unvalidated and `derivePath` hands `undefined` to a dependency
   *  that isn't there, so naming an id that does not exist yet is legal. */
  function setupLateDependency() {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const later = asNodeId('later');
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [later, b], derivePath: connectCenters,
    });
    const addLater = () => scene.add({
      id: later, kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 10, height: 10 }, data: {},
    });
    return { scene, edge, addLater };
  }

  it('invalidates when a declared-but-absent dependency appears', () => {
    const { scene, edge, addLater } = setupLateDependency();
    const counter = { n: 0 };
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    addLater();
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it('invalidates when a dependency vanishes on undo of its add', () => {
    const { scene, edge, addLater } = setupLateDependency();
    addLater();
    const counter = { n: 0 };
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.undo();
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it('invalidates when an ancestor of a dependency is posed', () => {
    const { scene, box, edge } = setupNested();
    const counter = { n: 0 };
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.setPose(box, { x: 50, y: 0, width: 100, height: 100 });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it('invalidates when an ancestor of a dependency is OVERRIDE-dragged', () => {
    const { scene, box, edge } = setupNested();
    const counter = { n: 0 };
    scene.overrides.set(box, { pose: { x: 0, y: 0, width: 100, height: 100 } });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.overrides.get(box)!.pose!.x = 50;
    scene.overrides.commit();

    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it('invalidates when an ancestor of a dependency is reparented', () => {
    const { scene, box, edge } = setupNested();
    const outer = scene.add({ kind: 'group', layer: 'main', pose: { x: 50, y: 0, width: 200, height: 200 }, data: {} });
    const counter = { n: 0 };
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    // No pose is written at all — the frame `a` resolves against is what moved.
    scene.move(box, outer, 0);
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });

  it('undo of a dependency move also invalidates dependents', () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    scene.setPose(a, { x: 50, y: 0, width: 10, height: 10 });
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(1);

    scene.undo();
    derivedCount(scene, edge, counter);
    expect(counter.n).toBe(2);
  });
});

describe('derived geometry — cascade delete', () => {
  const leaf = { kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} } as const;

  /** Houses the edge under a container with a sibling on each side, so a
   *  re-attach at the wrong index is visible rather than incidentally right. */
  function setupHoused() {
    const { scene, a, b, edge } = setup();
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
    const before = scene.add({ ...leaf, parent: box });
    const after = scene.add({ ...leaf, parent: box });
    scene.move(edge, box, 1);
    return { scene, a, b, edge, box, before, after };
  }

  it('removes dependents along with the node they depend on', () => {
    const { scene, a, b, edge } = setup();
    scene.remove(a);
    expect(scene.get(a)).toBeUndefined();
    expect(scene.get(edge)).toBeUndefined();
    expect(scene.get(b)).toBeDefined();
  });

  it('is a single undo entry — one undo restores both, one redo removes both', () => {
    const { scene, a, edge } = setup();
    scene.remove(a);
    scene.undo();
    expect(scene.get(a)).toBeDefined();
    expect(scene.get(edge)).toBeDefined();
    scene.redo();
    expect(scene.get(a)).toBeUndefined();
    expect(scene.get(edge)).toBeUndefined();
  });

  it('cascades transitively to a label on the edge', () => {
    const { scene, a, edge } = setup();
    const label = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [edge], derivePath: connectCenters,
    });
    scene.remove(a);
    expect(scene.get(label)).toBeUndefined();
  });

  it("cascades to a dependent of a removed container's descendant", () => {
    const { scene, box, a, edge } = setupNested();
    scene.remove(box);
    expect(scene.get(a)).toBeUndefined();
    expect(scene.get(edge)).toBeUndefined();
    scene.undo();
    expect(scene.get(edge)).toBeDefined();
  });

  it('restores a cascaded node with its dependsOn and derivePath intact', () => {
    const { scene, a, b, edge } = setup();
    scene.remove(a);
    expect(scene.get(edge)).toBeUndefined();   // else the assertions below read the original
    scene.undo();
    const live = scene.get(edge)!;
    expect(live.dependsOn).toHaveLength(2);
    expect(live.dependsOn).toEqual([a, b]);
    expect(live.derivePath).toBe(connectCenters);
  });

  it('unlinks a cascaded root from the root list, and restores its order', () => {
    const { scene, a, b, edge } = setup();
    scene.remove(a);
    expect(scene.roots).toEqual([b]);
    scene.undo();
    expect(scene.roots).toEqual([a, b, edge]);
  });

  it("unlinks a cascaded dependent from its parent's children", () => {
    const { scene, a, box, before, after } = setupHoused();
    scene.remove(a);
    expect(scene.childrenOf(box)).toEqual([before, after]);
  });

  it('restores a cascaded dependent at its original index among its siblings', () => {
    const { scene, a, edge, box, before, after } = setupHoused();
    scene.remove(a);
    expect(scene.get(edge)).toBeUndefined();   // else it never left the index it is checked at
    scene.undo();
    expect(scene.childrenOf(box)).toEqual([before, edge, after]);
  });

  it('restores two cascaded siblings at their own indices', () => {
    const { scene, a, b } = setup();
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
    const s0 = scene.add({ ...leaf, parent: box });
    const e1 = scene.add({ ...leaf, parent: box, dependsOn: [a, b], derivePath: connectCenters });
    const s2 = scene.add({ ...leaf, parent: box });
    const e3 = scene.add({ ...leaf, parent: box, dependsOn: [a, b], derivePath: connectCenters });
    const s4 = scene.add({ ...leaf, parent: box });

    scene.remove(a);
    expect(scene.childrenOf(box)).toEqual([s0, s2, s4]);
    scene.undo();
    expect(scene.childrenOf(box)).toEqual([s0, e1, s2, e3, s4]);
  });

  it("takes a cascaded dependent's own children with it", () => {
    const { scene, a, b } = setup();
    const group = scene.add({
      kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {},
      dependsOn: [a, b], derivePath: connectCenters,
    });
    const child = scene.add({ ...leaf, parent: group });

    scene.remove(a);
    expect(scene.get(group)).toBeUndefined();
    expect(scene.get(child)).toBeUndefined();
    scene.undo();
    expect(scene.childrenOf(group)).toEqual([child]);
  });

  it('clears the pose override of a cascaded node', () => {
    const { scene, a, edge } = setup();
    scene.overrides.set(edge, { pose: { x: 7, y: 7, width: 1, height: 1 } });
    scene.remove(a);
    expect(scene.overrides.get(edge)).toBeUndefined();
  });

  it('terminates on a dependency cycle', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const edge = asNodeId('edge');
    const a = scene.add({ ...leaf, dependsOn: [edge], derivePath: connectCenters });
    scene.add({ ...leaf, id: edge, dependsOn: [a], derivePath: connectCenters });

    scene.remove(a);
    expect(scene.roots).toEqual([]);
  });

  it('absorbs an id that another id in a removeMany already cascades away', () => {
    const { scene, a, b, edge } = setup();
    // The ordinary Cmd+A shape: the selection names both the node and its edge.
    expect(() => scene.removeMany([a, edge])).not.toThrow();
    expect(scene.roots).toEqual([b]);
    scene.undo();
    expect(scene.roots).toEqual([a, b, edge]);
  });

  it('removes a dependent on a surviving layer when its dependency\'s layer is dropped', () => {
    const scene = createScene<object, 'main' | 'base' | 'notes', RectPose>({
      systemLayers: [{ id: 'main' as const }],
      registry,
    });
    scene.addLayer({ id: 'base', name: 'Base' });
    scene.addLayer({ id: 'notes', name: 'Notes' });
    const a = scene.add({ ...leaf, layer: 'base' });
    const label = scene.add({
      ...leaf, layer: 'notes', dependsOn: [a], derivePath: connectCenters,
    });

    scene.removeLayer('base');
    expect(scene.get(a)).toBeUndefined();
    // `label` is tagged to a layer that still exists; it goes because `a` did.
    expect(scene.get(label)).toBeUndefined();
  });

  it('restores a node that cascaded through its own parent without duplicating it', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS, registry });
    const a = scene.add(leaf);
    // A container deriving from its own child. The removed node is a descendant
    // of the node that cascades, so the tree loses the parent, not the child.
    const box = scene.add({
      kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {},
      dependsOn: [a], derivePath: connectCenters,
    });
    scene.move(a, box, 0);

    scene.remove(a);
    expect(scene.get(box)).toBeUndefined();
    expect(scene.roots).toEqual([]);
    scene.undo();
    expect(scene.roots).toEqual([box]);
    expect(scene.childrenOf(box)).toEqual([a]);
  });
});

describe('setDependsOn', () => {
  /** Memoize against the node the way the paint path does, so a surviving
   *  cache entry shows up as a call that did not happen. */
  function countRecomputes(scene: Scene<object, 'main', RectPose>, id: NodeId) {
    const counter = { n: 0 };
    const read = () => {
      const node = scene.get(id)!;
      nodeMemo(node, 'test:derived', node.pose, () => ++counter.n);
      return counter.n;
    };
    read();
    return read;
  }

  it('retargets an edge from one node to another', () => {
    const { scene, a, b, edge } = setup();
    const c = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 200, width: 10, height: 10 }, data: {},
    });
    scene.setDependsOn(edge, [a, c]);
    expect(scene.get(edge)!.dependsOn).toEqual([a, c]);

    const recomputes = countRecomputes(scene, edge);
    scene.setPose(b, { x: 500, y: 0, width: 10, height: 10 });
    expect(recomputes()).toBe(1);        // dropped -> no longer a dependency
    scene.setPose(c, { x: 0, y: 400, width: 10, height: 10 });
    expect(recomputes()).toBe(2);        // named now, so it invalidates
  });

  it('drops the retargeted node\'s own memo', () => {
    const { scene, a, edge } = setup();
    const counter = { n: 0 };
    const node = () => scene.get(edge)!;
    nodeMemo(node(), 'test:derived', node().pose, () => ++counter.n);
    expect(counter.n).toBe(1);
    scene.setDependsOn(edge, [a]);
    nodeMemo(node(), 'test:derived', node().pose, () => ++counter.n);
    expect(counter.n).toBe(2);
  });

  it('invalidates what derives from the retargeted node', () => {
    const { scene, a, edge } = setup();
    const label = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
      dependsOn: [edge],
    });
    const counter = { n: 0 };
    const node = () => scene.get(label)!;
    nodeMemo(node(), 'test:derived', node().pose, () => ++counter.n);
    expect(counter.n).toBe(1);
    scene.setDependsOn(edge, [a]);
    nodeMemo(node(), 'test:derived', node().pose, () => ++counter.n);
    expect(counter.n).toBe(2);
  });

  it('moves the cascade with the dependency — the old one no longer takes it', () => {
    const { scene, a, b, edge } = setup();
    scene.setDependsOn(edge, [a]);
    scene.remove(b);
    expect(scene.get(edge)).toBeDefined();
    scene.remove(a);
    expect(scene.get(edge)).toBeUndefined();
  });

  it('undoes back to the original dependencies, cascade included', () => {
    const { scene, a, b, edge } = setup();
    scene.setDependsOn(edge, [a]);
    scene.undo();
    expect(scene.get(edge)!.dependsOn).toEqual([a, b]);
    scene.remove(b);
    expect(scene.get(edge)).toBeUndefined();
  });

  it('switches a container between an id list and \'children\'', () => {
    const { scene, a, b } = setup();
    const box = scene.add({
      kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
      dependsOn: [a, b],
    });
    scene.setDependsOn(box, 'children');
    expect(scene.get(box)!.dependsOn).toBe('children');
    // A 'children' container is not a dependent, so removing what it used to
    // name no longer cascades it away.
    scene.remove(a);
    expect(scene.get(box)).toBeDefined();
  });

  it('elides a no-op and records no history entry', () => {
    const { scene, a, b, edge } = setup();
    const at = scene.historyIndex();
    scene.setDependsOn(edge, [a, b]);
    expect(scene.historyIndex()).toBe(at);
  });

  it('drops dependsOn entirely when given undefined', () => {
    const { scene, a, edge } = setup();
    scene.setDependsOn(edge, undefined);
    expect(scene.get(edge)!.dependsOn).toBeUndefined();
    scene.remove(a);
    expect(scene.get(edge)).toBeDefined();
  });

  it('throws on an unknown id', () => {
    const { scene } = setup();
    expect(() => scene.setDependsOn(asNodeId('nope'), []))
      .toThrow('Scene: unknown node id "nope"');
  });
});

describe('a derivation reading its whole node', () => {
  type N = { layer?: string; hidden?: boolean; locked?: boolean; parent?: NodeId | null; clip?: unknown };
  const edits: [string, (s: Scene<object, 'main' | 'top', RectPose>, id: NodeId, group: NodeId) => void][] = [
    ['setLayer', (s, id) => s.setLayer(id, 'top')],
    ['setHidden', (s, id) => s.setHidden(id, true)],
    ['setLocked', (s, id) => s.setLocked(id, true)],
    ['setClip', (s, id) => s.setClip(id, 'outline')],
    ['move', (s, id, group) => s.move(id, group)],
  ];
  const seen = (n: N) => [n.layer === 'top', n.hidden, n.locked, n.parent != null, n.clip !== undefined].filter(Boolean).length;

  it.each(edits)('derives again after %s on itself or a dependency, and after its undo', (_name, edit) => {
    const scene = createScene<object, 'main' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'top' }] });
    const at = (x: number): RectPose => ({ x, y: 0, width: 1, height: 1 });
    const group = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: {} });
    const source = scene.add({ kind: 'group', layer: 'main', pose: at(0), data: {} });
    const mark = scene.add({
      kind: 'group', layer: 'main', pose: at(0), data: {}, dependsOn: [source],
      derivePose: (node, deps) => at(seen(node as N) + 10 * seen(deps[0]!.node as N)),
    });
    const x = () => effectivePose(scene, scene.get(mark)!).x;
    expect(x()).toBe(0);
    edit(scene, mark, group);
    expect(x()).toBe(1);
    scene.undo();
    expect(x()).toBe(0);
    edit(scene, source, group);
    expect(x()).toBe(10);
    scene.undo();
    expect(x()).toBe(0);
  });
});

describe('a derivation reading a flag', () => {
  type Flag = 'hidden' | 'locked';
  const at = (x: number): RectPose => ({ x, y: 0, width: 1, height: 1 });
  const set = (scene: Scene<object, 'main', RectPose>, flag: Flag, id: NodeId, to: boolean) =>
    flag === 'hidden' ? scene.setHidden(id, to) : scene.setLocked(id, to);
  const flagged = (node: unknown, flag: Flag) => ((node as Record<Flag, boolean | undefined>)[flag] === true ? 1 : 0);

  /** `x()` reads 1 while the flag is set and 0 while it is clear, through set, clear, undo, and redo, ending clear. */
  function cycle(scene: Scene<object, 'main', RectPose>, flag: Flag, id: NodeId, x: () => number) {
    expect(x()).toBe(0);
    set(scene, flag, id, true);
    expect(x()).toBe(1);
    set(scene, flag, id, false);
    expect(x()).toBe(0);
    scene.undo();
    expect(x()).toBe(1);
    scene.undo();
    expect(x()).toBe(0);
    scene.redo();
    expect(x()).toBe(1);
    scene.undo();
    expect(x()).toBe(0);
  }

  it.each(['hidden', 'locked'] as const)('derives its pose and path again from its own %s flag, as stored and as shown', (flag) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
    const dep = scene.add({ kind: 'mark', layer: 'main', pose: at(0), data: {} });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: at(0), data: {}, dependsOn: [dep],
      derivePose: (node) => at(flagged(node, flag)),
      derivePath: (node, deps) => (flagged(node, flag) === 1 ? connectCenters(node, [deps[0], deps[0]]) : null),
    });
    const path = () => (derivedDepOf(scene, id)!.path === null ? 0 : 1);
    cycle(scene, flag, id, () => effectivePose(scene, scene.get(id)!).x);
    cycle(scene, flag, id, path);
    scene.overrides.set(id, { data: () => ({ previewed: true }) });
    cycle(scene, flag, id, () => effectivePose(scene, nodeAsShown(scene.overrides, scene.get(id)!)).x);
  });

  it.each(['hidden', 'locked'] as const)('derives again from a dependency\'s %s flag under a data override', (flag) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
    const dep = scene.add({ kind: 'mark', layer: 'main', pose: at(0), data: {} });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: at(0), data: {}, dependsOn: [dep],
      derivePose: (_node, [d]) => at(flagged(d!.node, flag)),
    });
    scene.overrides.set(id, { data: () => ({ previewed: true }) });
    cycle(scene, flag, dep, () => effectivePose(scene, nodeAsShown(scene.overrides, scene.get(id)!)).x);
  });

  it.each(['hidden', 'locked'] as const)('derives a container hugging its children again from a child\'s %s flag', (flag) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
    const box = scene.add({
      kind: 'group', layer: 'main', pose: at(0), data: {}, dependsOn: 'children',
      derivePose: (_node, deps) => at(deps.reduce((n, d) => n + flagged(d!.node, flag), 0)),
    });
    const kid = scene.add({ kind: 'mark', layer: 'main', parent: box, pose: at(0), data: {} });
    cycle(scene, flag, kid, () => effectivePose(scene, scene.get(box)!).x);
  });
});

function childListFixture() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: LAYERS });
  const spec = { layer: 'main' as const, pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} };
  const group = (dependsOn?: 'children') => scene.add({ ...spec, kind: 'group', dependsOn });
  const mark = (parent?: NodeId) => scene.add({ ...spec, kind: 'mark', parent });
  const read = (id: NodeId, value: (children: readonly NodeId[]) => number) => {
    const reader = scene.add({
      ...spec, kind: 'mark', dependsOn: [id],
      derivePose: (node, deps) => ({ ...node.pose, x: value(deps[0]?.node.children ?? []) }),
    });
    return () => effectivePose(scene, scene.get(reader)!).x;
  };
  return { scene, group, mark, read };
}

it('refreshes explicit readers after child membership and order change', () => {
  const { scene, group, mark, read } = childListFixture();
  const a = group();
  const b = group();
  const child = mark(a);
  const readA = read(a, (children) => children.length + (children[0] === child ? 10 : 0));
  const readB = read(b, (children) => children.length);
  expect([readA(), readB()]).toEqual([11, 0]);
  scene.move(child, b, 0);
  expect([readA(), readB()]).toEqual([0, 1]);
  scene.undo();
  expect([readA(), readB()]).toEqual([11, 0]);
  scene.redo();
  expect([readA(), readB()]).toEqual([0, 1]);
  const other = mark(a);
  expect(readA()).toBe(1);
  scene.move(child, a, 0);
  expect(readA()).toBe(12);
  scene.move(other, a, 0);
  expect(readA()).toBe(2);
  scene.removeMany([other, child]);
  expect(readA()).toBe(0);
  scene.undo();
  expect(readA()).toBe(2);
});

it('undoing an add refreshes readers of its actual parent after an untracked move', () => {
  const { scene, group, mark, read } = childListFixture();
  const parent = group('children');
  mark(parent);
  const count = read(parent, (children) => children.length);
  const child = mark();
  scene.untracked(() => scene.move(child, parent, 0));
  expect(count()).toBe(2);
  scene.undo();
  expect(count()).toBe(1);
});
