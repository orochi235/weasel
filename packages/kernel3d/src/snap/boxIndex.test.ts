/**
 * The box and alignment-plane sources narrowed by the box index offer exactly
 * what they offer reading every box: the same candidates, in the same order,
 * with the same marks, over randomized worlds.
 */
import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene, type SnapCollect, type SnapSource } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Aabb, Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from '../orbit/camera';
import { aabbOfPose, pose3, type Pose3 } from '../projection/pose3';
import { boxIndexable, type Node3d, type World3d } from '../world/world';
import { viewProjectionOf, rectOf } from '../projection/project';
import { createSnapReach3d } from './reach3d';
import { snapBoxIndexBuildCount, snapBoxes } from './boxIndex';
import { ballReach } from './reach.fixture';
import { alignPlaneSource, boxSnapSource } from './sources';

type Data = { odd?: 'nan' | 'inverted' | 'flat' };

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Boxes on a coarse grid, so many share a side or center plane, plus a few the tree refuses. */
function boundsOf(node: Node3d<Data, 'solids'>): Aabb {
  const box = aabbOfPose(node.pose);
  if (node.data.odd === 'nan') return { min: { ...box.min, x: NaN }, max: box.max };
  if (node.data.odd === 'inverted') return { min: box.max, max: box.min };
  if (node.data.odd === 'flat') return { min: box.min, max: { ...box.max, y: box.min.y } };
  return box;
}

function world(seed: number): World3d<Data, 'solids'> {
  const r = rng(seed);
  const grid = () => Math.round(r() * 40 - 20) / 2;
  const initial = Array.from({ length: 300 }, (_, i) => ({
    kind: 'mark' as const,
    layer: 'solids' as const,
    pose: pose3({ x: grid(), y: grid(), z: grid() }, { x: 0.5 + Math.round(r() * 4) / 2, y: 1, z: 0.5 + r() }),
    data: (i % 61 === 7 ? { odd: 'nan' } : i % 67 === 9 ? { odd: 'inverted' } : i % 13 === 4 ? { odd: 'flat' } : {}) as Data,
  }));
  const scene = createScene<Data, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }], initial });
  return { scene, viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }), bounds: boundsOf };
}

/** The same world over a scene whose version never repeats, so every collect reads every box. */
function unindexed(w: World3d<Data, 'solids'>): World3d<Data, 'solids'> {
  let v = 0;
  return { ...w, scene: Object.assign(Object.create(w.scene), { getVersion: () => --v }) };
}

const DELTA: Vec3 = { x: 0.03, y: -0.02, z: 0.01 };

/** A source's candidates with each mark drawn at one delta, so the two runs compare as data. */
function offered(src: SnapSource<Vec3>, q: SnapCollect<Vec3>): unknown[] {
  return [...src.collect(q)].map((c) => ({ ...c, mark: typeof c.mark === 'function' ? c.mark(DELTA) : c.mark }));
}

function queries(seed: number, ids: readonly NodeId[]): SnapCollect<Vec3>[] {
  const r = rng(seed);
  const out: SnapCollect<Vec3>[] = [];
  for (let i = 0; i < 60; i++) {
    const probes = Array.from({ length: 1 + (i % 3) }, (_, k) => ({
      id: `p${k}`,
      at: { x: r() * 24 - 12, y: r() * 24 - 12, z: r() * 24 - 12 },
      role: (k % 2 ? 'box' : 'pointer') as 'box' | 'pointer',
    }));
    const reach = i % 10 === 9 ? Infinity : r() * 1.5;
    out.push({
      gesture: 'move', probes, delta0: { x: 0, y: 0, z: 0 },
      exclude: i % 4 === 0 ? [ids[Math.floor(r() * ids.length)]!, ids[0]!] : [],
      ...ballReach(reach),
    });
  }
  return out;
}

describe('snap sources through the box index', () => {
  for (const seed of [1, 2, 3, 4]) {
    it(`offer what reading every box offers (seed ${seed})`, () => {
      const w = world(seed);
      const linear = unindexed(w);
      const ids = w.scene.renderOrderNodes().map((n) => n.id);
      const before = snapBoxIndexBuildCount();
      let total = 0;
      for (const make of [boxSnapSource, alignPlaneSource]) {
        for (const q of queries(seed * 17, ids)) {
          const want = offered(make(linear), q);
          total += want.length;
          expect(offered(make(w), q)).toEqual(want);
        }
      }
      expect(snapBoxIndexBuildCount()).toBe(before + 1);
      expect(total).toBeGreaterThan(200);
    });
  }

  it('answers a query the same before its key is indexed as after', () => {
    for (const near of [[], [[0, 0, 0, 1, 1, 1]]]) {
      const w = world(11);
      const first = snapBoxes(w, [], near);
      expect(snapBoxes(w, [], near)).toEqual(first);
      expect(snapBoxes(w, [], near)).toEqual(first);
    }
    // With no query box, only the boxes the index cannot hold, which every query reads.
    expect(snapBoxes(world(11), [], []).every((b) => !boxIndexable(b))).toBe(true);
  });

  it('rebuilds after a scene change, and reads the change', () => {
    const w = world(9);
    const q = queries(5, [])[0]!;
    const at = q.probes[0]!.at;
    offered(boxSnapSource(w), q);
    offered(boxSnapSource(w), q);
    const before = snapBoxIndexBuildCount();
    const id = w.scene.renderOrderNodes()[3]!.id;
    w.scene.setPose(id, pose3(at));
    const want = offered(boxSnapSource(unindexed(w)), q);
    expect(offered(boxSnapSource(w), q)).toEqual(want);
    expect(offered(boxSnapSource(w), q)).toEqual(want);
    expect(snapBoxIndexBuildCount()).toBe(before + 1);
    expect(want.length).toBeGreaterThan(0);
  });

  it('reads the boxes of a scene put in place of another at the same version', () => {
    const w = world(3);
    const near = [[-20, -20, -20, 20, 20, 20]];
    snapBoxes(w, [], near);
    snapBoxes(w, [], near);
    const other = world(4);
    w.scene = other.scene;
    expect(w.scene.getVersion()).toBe(world(3).scene.getVersion());
    expect(snapBoxes(w, [], near)).toEqual(snapBoxes(other, [], near));
  });

  it('leaves out what a refilled exclusion list holds now', () => {
    const w = world(3);
    const near = [[-20, -20, -20, 20, 20, 20]];
    const [a, b] = w.scene.renderOrderNodes().map((n) => n.id) as [NodeId, NodeId];
    const exclude = [a];
    snapBoxes(w, exclude, near);
    exclude[0] = b;
    expect(snapBoxes(w, exclude, near)).toEqual(snapBoxes(w, [b], near));
    expect(snapBoxes(w, exclude, near)).not.toEqual(snapBoxes(w, [a], near));
  });
});

describe('snap boxes of a hidden node', () => {
  const EVERYWHERE = [[-1e3, -1e3, -1e3, 1e3, 1e3, 1e3]];
  type L = 'solids' | 'frames';
  function framed() {
    const scene = createScene<object, L, Pose3>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'frames' }, { id: 'solids' }],
    });
    const add = (x: number, layer: L, parent?: NodeId) => scene.add({
      kind: parent ? 'mark' : 'group', layer, pose: pose3({ x, y: 0, z: 0 }), data: {}, ...(parent ? { parent } : {}),
    });
    const frame = add(0, 'frames');
    const child = add(5, 'solids', frame);
    const w: World3d<object, L> = { scene, viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }), bounds: (n) => aabbOfPose(n.pose) };
    // Asked twice, so both the scan and the index answer.
    const xs = () => {
      const [scan, indexed] = [snapBoxes(w, [], EVERYWHERE), snapBoxes(w, [], EVERYWHERE)];
      expect(indexed).toEqual(scan);
      return scan.map((b) => (b.min.x + b.max.x) / 2);
    };
    return { scene, frame, child, xs };
  }

  it('are not offered, whether its own flag, its parent, or its layer hides it, and are once it shows again', () => {
    const { scene, frame, child, xs } = framed();
    expect(xs()).toEqual([0, 5]);
    scene.setHidden(child, true);
    expect(xs()).toEqual([0]);
    scene.setHidden(child, false);
    scene.setHidden(frame, true);
    expect(xs()).toEqual([]);
    scene.setHidden(frame, false);
    scene.setLayerVisible('frames', false);
    // A layer hides only the nodes on it, so the child on another still shows.
    expect(xs()).toEqual([5]);
    scene.setLayerVisible('frames', true);
    expect(xs()).toEqual([0, 5]);
  });
});

it('offers a visible corner to a probe just past the far plane', () => {
  const vp = { camera: createCamera({ distance: 10, far: 10, target: { x: 0, y: 2, z: 0 } }), width: 800, height: 600 };
  const target = { x: 0.5, y: 0.5, z: 0.01 };
  const scene = createScene<Data, 'solids', Pose3>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }],
    initial: [{ kind: 'mark', layer: 'solids', pose: pose3(target), data: {} }],
  });
  const reach = createSnapReach3d({ viewProjection: viewProjectionOf(vp), rect: rectOf(vp) },
    [{ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }], 8);
  const q: SnapCollect<Vec3> = {
    gesture: 'move', exclude: [], delta0: { x: 0, y: 0, z: 0 },
    probes: [{ id: 'corner', at: { ...target, z: -0.01 }, role: 'geometry' }], ...reach,
  };
  const source = boxSnapSource({ scene, viewport: () => vp, bounds: () => ({ min: target, max: target }) });
  expect([...source.collect(q)]).toContainEqual(expect.objectContaining({ probe: 'corner', locus: { at: target, dirs: [] } }));
});

it('reads shown visibility for both scan and cached snap boxes', () => {
  const parent = 'parent' as NodeId;
  const child = 'child' as NodeId;
  const scene = createScene<Data, 'solids', Pose3>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }],
    initial: [
      { id: parent, kind: 'group', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {} },
      { id: child, parent, kind: 'mark', layer: 'solids', pose: pose3({ x: 1, y: 0, z: 0 }), data: {}, hidden: true },
    ],
  });
  const w: World3d<Data, 'solids'> = { scene, viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }) };
  const scan = unindexed(w);
  const near = [[-10, -10, -10, 10, 10, 10]];
  const count = (world: typeof w) => snapBoxes(world, [], near).length;
  expect(count(w)).toBe(0);
  expect(count(w)).toBe(0);
  const builds = snapBoxIndexBuildCount();
  scene.overrides.set(child, { hidden: false });
  expect([count(scan), count(w)]).toEqual([1, 1]);
  scene.overrides.set(parent, { hidden: true });
  expect([count(scan), count(w)]).toEqual([0, 0]);
  scene.overrides.set(parent, { hidden: false });
  expect([count(scan), count(w)]).toEqual([1, 1]);
  scene.overrides.set(child, { hidden: true });
  expect([count(scan), count(w)]).toEqual([0, 0]);
  expect(snapBoxIndexBuildCount()).toBe(builds);
});

it.each([
  [{ x: 1, y: 0, z: 1 }, [5, 4, 1]],
  [{ x: 1, y: 0, z: 0 }, [3, 1, 0]],
  [{ x: 0, y: 0, z: 0 }, [1, 0, 0]],
] as const)('offers distinct loci from a flat box of extent %j', (max, counts) => {
  const w = world(11);
  const scene = createScene<Data, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }] });
  scene.add({ kind: 'mark', layer: 'solids', data: {}, pose: pose3({ x: 0, y: 0, z: 0 }) });
  const at = { x: 0, y: 0, z: 0 };
  const source = boxSnapSource({ ...w, scene, bounds: () => ({ min: at, max }) });
  const loci = [...source.collect({
    gesture: 'point', exclude: [], delta0: at,
    probes: [{ id: 'p', at, role: 'pointer' }], ...ballReach(10),
  })];
  expect([0, 1, 2].map((n) => loci.filter(({ locus }) => locus.dirs.length === n).length)).toEqual(counts);
});
