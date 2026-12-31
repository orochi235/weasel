import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import {
  intersectRayAabb, invert, normalize, quatFromAxisAngle, sub, transformPoint, type Aabb, type Ray,
} from '@weasel-js/geom/3d';
import { createCamera } from '../orbit/camera';
import { createAreaSelect3dDep, createNodeAtPoint3dDep, createPickNearest, screenBoxOf } from '../world/deps';
import { worldPickIndex } from './pickIndex';
import { aabbOfPose as aabbOf, pose3, poseMatrix, type Pose3 } from '../projection/pose3';
import { projectPoint, rayAt, type Viewport3d } from '../projection/project';
import type { ScreenRect } from '../projection/screen';
import { boundsOfTestNode, type TestData, type TestLayer, type TestNode, type TestScene } from '../testScene';
import { withDescendants, type World3d } from '../world/world';

const WIDTH = 800;
const HEIGHT = 600;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const between = (r: Rand, lo: number, hi: number) => lo + (hi - lo) * r();

/** Some nodes carry a box the BVH must refuse: NaN, infinite or inverted. */
interface FuzzData extends TestData {
  odd?: 'nan' | 'inf' | 'inverted';
}

function fuzzBounds(node: TestNode): Aabb | null {
  const box = boundsOfTestNode(node);
  if (box === null) return null;
  const odd = (node.data as FuzzData).odd;
  if (odd === 'nan') return { min: { ...box.min, x: NaN }, max: box.max };
  if (odd === 'inf') return { min: { ...box.min, y: -Infinity }, max: { ...box.max, y: Infinity } };
  if (odd === 'inverted') return { min: box.max, max: box.min };
  return box;
}

function randomPose(r: Rand): Pose3 {
  const axis = normalize({ x: between(r, -1, 1), y: between(r, -1, 1), z: between(r, -1, 1) });
  const s = () => between(r, 0.2, 3);
  return pose3(
    { x: between(r, -20, 20), y: between(r, -20, 20), z: between(r, -20, 20) },
    { x: s(), y: s(), z: s() },
    r() < 0.5 ? quatFromAxisAngle(axis, between(r, 0, Math.PI)) : undefined,
  );
}

function randomScene(r: Rand, n: number): TestScene {
  const initial = [];
  for (let i = 0; i < n; i++) {
    const roll = r();
    const data: FuzzData = { round: r() < 0.3 };
    if (roll < 0.01) data.odd = 'nan';
    else if (roll < 0.02) data.odd = 'inf';
    else if (roll < 0.03) data.odd = 'inverted';
    initial.push({ kind: 'mark' as const, layer: 'solids' as const, pose: randomPose(r), data });
  }
  return createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }], initial });
}

/** Cameras far outside the cloud, and inside it, where boxes straddle and sit behind the eye. */
function randomViewport(r: Rand): Viewport3d {
  return {
    camera: createCamera({
      target: { x: between(r, -10, 10), y: between(r, -10, 10), z: between(r, -10, 10) },
      yaw: between(r, -Math.PI, Math.PI),
      pitch: between(r, -1.4, 1.4),
      distance: r() < 0.5 ? between(r, 1, 15) : between(r, 30, 80),
      fov: between(r, 0.3, 1.6),
    }),
    width: WIDTH,
    height: HEIGHT,
    originX: r() < 0.3 ? 40 : 0,
    originY: r() < 0.3 ? 25 : 0,
  };
}

const randomPoint = (r: Rand) => ({ x: between(r, -100, WIDTH + 100), y: between(r, -100, HEIGHT + 100) });

function randomRect(r: Rand): ScreenRect {
  const x = between(r, -200, WIDTH);
  const y = between(r, -200, HEIGHT);
  const zero = r() < 0.05;
  return { x, y, width: zero ? 0 : between(r, 1, 400), height: zero ? 0 : between(r, 1, 300) };
}

// The scans the index replaced, kept as the reference it must agree with.
function scanNearest(world: World3d<TestData, TestLayer>, point: { x: number; y: number }, exclude?: readonly NodeId[]) {
  const excluded = exclude ? new Set(exclude) : null;
  const ray = rayAt(world.viewport(), point);
  if (!ray) return null;
  let best: NodeId | null = null;
  let bestT = Infinity;
  for (const node of world.scene.renderOrderNodes()) {
    if (excluded?.has(node.id)) continue;
    const box = world.bounds!(node);
    if (!box) continue;
    const t = intersectRayAabb(ray, box);
    if (t !== null && t < bestT) {
      bestT = t;
      best = node.id;
    }
  }
  return best;
}

function scanArea(world: World3d<TestData, TestLayer>, b: ScreenRect): NodeId[] {
  const vp = world.viewport();
  const hits: NodeId[] = [];
  for (const node of world.scene.renderOrderNodes()) {
    const a = screenBoxOf(world, node.id, vp);
    if (a && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) {
      hits.push(node.id);
    }
  }
  return hits;
}

/** A world whose nodes are the given boxes, in render order. */
function boxWorld(boxes: readonly Aabb[]): { world: World3d<TestData, TestLayer>; ids: NodeId[] } {
  const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'solids' }],
    initial: boxes.map(() => ({ kind: 'mark' as const, layer: 'solids' as const, pose: pose3({ x: 0, y: 0, z: 0 }), data: {} })),
  });
  const ids = [...scene.renderOrder()];
  const byId = new Map(ids.map((id, i) => [id, boxes[i]!]));
  const vp: Viewport3d = { camera: createCamera({ distance: 10 }), width: WIDTH, height: HEIGHT };
  return { world: { scene, viewport: () => vp, bounds: (node) => byId.get(node.id)! }, ids };
}

/** The ray scan: nearest box entered, a tie going to the first in render order. */
function scanRay(world: World3d<TestData, TestLayer>, ray: Ray, excluded: ReadonlySet<NodeId> | null = null) {
  let best: NodeId | null = null;
  let bestT = Infinity;
  for (const node of world.scene.renderOrderNodes()) {
    if (excluded?.has(node.id)) continue;
    const box = world.bounds!(node);
    if (!box) continue;
    const t = intersectRayAabb(ray, box);
    if (t !== null && t < bestT) {
      bestT = t;
      best = node.id;
    }
  }
  return best;
}

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Aabb =>
  ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });

/** Boxes well clear of every ray these tests cast, to fill the tree out. */
const filler = (n: number) => Array.from({ length: n }, (_, i) => box(100 + i * 3, 100, 100, 101 + i * 3, 101, 101));

const noSelection = { get: () => [], set: () => {} };

describe('worldPickIndex', () => {
  it('answers what the full scan answers, for rays and marquees', () => {
    const r = mulberry32(0x5eed);
    for (let s = 0; s < 4; s++) {
      const scene = randomScene(r, 500);
      let vp = randomViewport(r);
      const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: fuzzBounds };
      const atPoint = createNodeAtPoint3dDep(world);
      const area = createAreaSelect3dDep(world, noSelection);
      const ids = [...scene.renderOrder()];
      let hits = 0;
      for (let q = 0; q < 200; q++) {
        if (q % 50 === 0) vp = randomViewport(r);
        const point = randomPoint(r);
        const exclude = r() < 0.3 ? ids.filter(() => r() < 0.2) : undefined;
        const expected = scanNearest(world, point, exclude);
        if (expected !== null) hits++;
        expect(atPoint(point, exclude)).toBe(expected);
        const rect = randomRect(r);
        expect(area.hitTestArea(rect)).toEqual(scanArea(world, rect));
      }
      expect(hits).toBeGreaterThan(20);
    }
    // 1.6 s idle, 4.9 s and 12.7 s on fleet nodes busy with the rest of the suite.
  }, 30_000);

  it('stays in step with pose edits, adds and removals', () => {
    const r = mulberry32(7);
    const scene = randomScene(r, 200);
    const vp = randomViewport(r);
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: fuzzBounds };
    const atPoint = createNodeAtPoint3dDep(world);
    const area = createAreaSelect3dDep(world, noSelection);
    for (let round = 0; round < 20; round++) {
      const ids = [...scene.renderOrder()];
      const id = ids[Math.floor(r() * ids.length)]!;
      if (round % 3 === 0) scene.setPose(id, randomPose(r));
      else if (round % 3 === 1) scene.remove(id);
      else scene.add({ kind: 'mark', layer: 'solids', pose: randomPose(r), data: {} });
      for (let q = 0; q < 20; q++) {
        const point = randomPoint(r);
        expect(atPoint(point)).toBe(scanNearest(world, point));
        const rect = randomRect(r);
        expect(area.hitTestArea(rect)).toEqual(scanArea(world, rect));
      }
    }
  });

  it('gives a tie on t to the first node in render order', () => {
    const box = pose3({ x: 0, y: 0, z: 0 });
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [
        { kind: 'mark', layer: 'solids', pose: box, data: {} },
        { kind: 'mark', layer: 'solids', pose: box, data: {} },
        { kind: 'mark', layer: 'solids', pose: box, data: {} },
      ],
    });
    const vp: Viewport3d = { camera: createCamera({ distance: 10 }), width: WIDTH, height: HEIGHT };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    const [first, second] = [...scene.renderOrder()];
    const center = { x: WIDTH / 2, y: HEIGHT / 2 };
    expect(createNodeAtPoint3dDep(world)(center)).toBe(first);
    expect(createNodeAtPoint3dDep(world)(center, [first!])).toBe(second);
  });

  it('takes a ray through a box edge, as the scan does', () => {
    const origin = { x: 9.125, y: 7.375, z: -5 };
    const ray: Ray = { origin, direction: { x: 0.7 - origin.x, y: 0.3 - origin.y, z: 1.3 - origin.z } };
    const { world, ids } = boxWorld([...filler(20), box(0, 0, 0, 0.7, 0.6, 1.3)]);
    expect(scanRay(world, ray)).toBe(ids[20]);
    expect(worldPickIndex(world).nearestOnRay(ray, null)).toBe(ids[20]);
  });

  it('takes a ray with a denormal direction component, as the scan does', () => {
    const ray: Ray = { origin: { x: -1e-310, y: -10, z: 0 }, direction: { x: 5e-324, y: 1, z: 0 } };
    const { world, ids } = boxWorld([...filler(20), box(0, 0, -1, 1, 3e13, 1)]);
    expect(scanRay(world, ray)).toBe(ids[20]);
    expect(worldPickIndex(world).nearestOnRay(ray, null)).toBe(ids[20]);
  });

  it('gives a tie spread across leaves to the first node in render order', () => {
    // 120 coincident boxes fill many leaves; the filler sits between them in render order.
    const tied = box(-1, -1, -1, 1, 1, 1);
    const boxes = [...filler(40), ...Array.from({ length: 120 }, () => tied), ...filler(40)];
    // A box of its own that the ray enters at the same t, last in render order.
    boxes.push(box(-0.5, -0.5, -1, 0.5, 0.5, 5));
    const { world, ids } = boxWorld(boxes);
    const ray: Ray = { origin: { x: 0, y: 0, z: -10 }, direction: { x: 0, y: 0, z: 1 } };
    const index = worldPickIndex(world);
    expect(index.nearestOnRay(ray, null)).toBe(ids[40]);
    const excluded = new Set(ids.slice(40, 150));
    expect(index.nearestOnRay(ray, excluded)).toBe(ids[150]);
    expect(index.nearestOnRay(ray, new Set(ids.slice(40, 160)))).toBe(ids[200]);
    for (const ex of [null, excluded]) expect(index.nearestOnRay(ray, ex)).toBe(scanRay(world, ray, ex));
  });

  it('gives a tie at t = 0, with the eye inside two boxes, to the first in render order', () => {
    const outer = box(-5, -5, -5, 5, 5, 5);
    const inner = box(-1, -1, -1, 1, 1, 1);
    const ray: Ray = { origin: { x: 0, y: 0, z: 0 }, direction: { x: 0.3, y: -0.2, z: 1 } };
    for (const [a, b] of [[outer, inner], [inner, outer]] as const) {
      const { world, ids } = boxWorld([...filler(60), a, ...filler(60), b]);
      const index = worldPickIndex(world);
      expect(index.nearestOnRay(ray, null)).toBe(ids[60]);
      expect(index.nearestOnRay(ray, new Set([ids[60]!]))).toBe(ids[121]);
      expect(index.nearestOnRay(ray, null)).toBe(scanRay(world, ray));
    }
  });

  it('agrees with the scan for marquees a million units from the origin', () => {
    const r = mulberry32(0xfa2);
    const far = 1e6;
    const scene = randomScene(r, 300);
    for (const node of scene.renderOrderNodes()) {
      const { position: p, scale, rotation } = node.pose;
      scene.setPose(node.id, pose3({ x: p.x + far, y: p.y - far, z: p.z + far }, scale, rotation));
    }
    let vp = randomViewport(r);
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: fuzzBounds };
    const area = createAreaSelect3dDep(world, noSelection);
    let hits = 0;
    for (let q = 0; q < 200; q++) {
      if (q % 20 === 0) {
        const base = randomViewport(r);
        const t = base.camera.target;
        vp = { ...base, camera: { ...base.camera, target: { x: t.x + far, y: t.y - far, z: t.z + far } } };
      }
      // Half the rects start a hair inside a node's screen box, where a plane set too tight shows.
      const ids = [...scene.renderOrder()];
      const edge = q % 2 === 1 ? screenBoxOf(world, ids[Math.floor(r() * ids.length)]!, vp) : null;
      const rect = edge
        ? { x: edge.x + edge.width - 1e-13 * (1 + Math.abs(edge.x + edge.width)), y: edge.y, width: 50, height: 50 }
        : randomRect(r);
      const want = scanArea(world, rect);
      hits += want.length;
      expect(area.hitTestArea(rect)).toEqual(want);
    }
    expect(hits).toBeGreaterThan(200);
  });

  it('reads each node box once, and after an edit only the boxes it touched', () => {
    const r = mulberry32(11);
    const scene = randomScene(r, 100);
    const vp = randomViewport(r);
    let reads = 0;
    const world: World3d<TestData, TestLayer> = {
      scene,
      viewport: () => vp,
      bounds: (node) => {
        reads++;
        return boundsOfTestNode(node);
      },
    };
    const index = worldPickIndex(world);
    const ray = rayAt(vp, { x: WIDTH / 2, y: HEIGHT / 2 })!;
    index.nearestOnRay(ray, null);
    const afterBuild = reads;
    expect(afterBuild).toBe(100);
    worldPickIndex(world).nearestOnRay(ray, null);
    createNodeAtPoint3dDep(world)({ x: 10, y: 20 });
    expect(reads).toBe(afterBuild);
    expect(worldPickIndex(world)).toBe(index);
    const [id] = [...scene.renderOrder()];
    scene.setPose(id!, randomPose(r));
    worldPickIndex(world).nearestOnRay(ray, null);
    expect(worldPickIndex(world)).toBe(index);
    expect(reads - afterBuild).toBe(withDescendants(scene, [id!]).size);
  });

  it('rebuilds when the world takes a new bounds function', () => {
    const scene = randomScene(mulberry32(3), 10);
    const vp = randomViewport(mulberry32(4));
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    const index = worldPickIndex(world);
    world.bounds = (node) => boundsOfTestNode(node);
    expect(worldPickIndex(world)).not.toBe(index);
  });

  it('rebuilds when the world takes a new scene, keeping its bounds function', () => {
    const vp = randomViewport(mulberry32(4));
    const world: World3d<TestData, TestLayer> = { scene: randomScene(mulberry32(3), 10), viewport: () => vp, bounds: boundsOfTestNode };
    worldPickIndex(world);
    world.scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [{ kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {} }],
    });
    const [id] = [...world.scene.renderOrder()];
    const ray: Ray = { origin: { x: 0, y: 0, z: -100 }, direction: { x: 0, y: 0, z: 1 } };
    expect(worldPickIndex(world).nearestOnRay(ray, null)).toBe(id);
  });

  it('holds an exact box only for the nodes still in the scene', () => {
    const scene = randomScene(mulberry32(5), 10);
    const vp = randomViewport(mulberry32(6));
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    const index = worldPickIndex(world);
    const held = () => (index as unknown as { exact: Map<string, unknown> }).exact.size;
    expect(held()).toBe(10);
    for (let i = 0; i < 50; i++) {
      const id = scene.add({ kind: 'mark', layer: 'solids', pose: pose3({ x: i, y: 0, z: 0 }), data: {} });
      worldPickIndex(world);
      scene.remove(id);
      worldPickIndex(world);
    }
    expect(held()).toBe(10);
  });

  it('boxes a node with the data its override shows it with', () => {
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [{ kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 4 }), data: {} }],
    });
    const [id] = [...scene.renderOrder()];
    const vp: Viewport3d = { camera: createCamera({ distance: 10 }), width: WIDTH, height: HEIGHT };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    // Along +x past the stored box's half-width, inside the round one's radius of 2.
    const ray: Ray = { origin: { x: 1.5, y: 0, z: -10 }, direction: { x: 0, y: 0, z: 1 } };
    expect(worldPickIndex(world).nearestOnRay(ray, null)).toBeNull();
    scene.overrides.set(id!, { data: (d: TestData) => ({ ...d, round: true }) } as never);
    expect(worldPickIndex(world).nearestOnRay(ray, null)).toBe(id);
    scene.overrides.clear(id!);
    expect(worldPickIndex(world).nearestOnRay(ray, null)).toBeNull();
  });

  it('visits only the nodes near a ray or a small marquee, not the whole scene', () => {
    const initial = Array.from({ length: 200 }, (_, i) => ({
      kind: 'mark' as const, layer: 'solids' as const, pose: pose3({ x: (i % 20) * 10, y: Math.floor(i / 20) * 10, z: 0 }), data: {},
    }));
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }], initial });
    const vp: Viewport3d = { camera: createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 30 }), width: WIDTH, height: HEIGHT };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    let visited = 0;
    const gate = () => { visited++; return true; };
    worldPickIndex(world).nearestOnRay({ origin: { x: 0, y: 0, z: -50 }, direction: { x: 0, y: 0, z: 1 } }, null, Infinity, gate);
    expect(visited).toBeLessThan(20);
    visited = 0;
    worldPickIndex(world).inScreenRect(vp, { x: WIDTH / 2 - 2, y: HEIGHT / 2 - 2, width: 4, height: 4 }, gate);
    expect(visited).toBeLessThan(20);
  });

  it('projects a node’s screen box with the data its override shows it with', () => {
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [{ kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 4 }), data: {} }],
    });
    const [id] = [...scene.renderOrder()];
    const vp: Viewport3d = { camera: createCamera({ distance: 10 }), width: WIDTH, height: HEIGHT };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    const stored = screenBoxOf(world, id!, vp)!;
    scene.overrides.set(id!, { data: (d: TestData) => ({ ...d, round: true }) } as never);
    expect(screenBoxOf(world, id!, vp)!.width).toBeGreaterThan(stored.width);
  });
});

describe('the pick gates', () => {
  function gatedWorld() {
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }] });
    const at = (z: number, extra: object = {}) => scene.add({ kind: 'mark', layer: 'solids', pose: pose3({ x: 0, y: 0, z }), data: {}, ...extra });
    const vp: Viewport3d = { camera: createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 30 }), width: WIDTH, height: HEIGHT };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp, bounds: boundsOfTestNode };
    return { scene, at, vp, world };
  }
  const RAY: Ray = { origin: { x: 0, y: 0, z: -50 }, direction: { x: 0, y: 0, z: 1 } };
  const WHOLE = { x: 0, y: 0, width: WIDTH, height: HEIGHT };

  it('lets a ray through a hidden solid, by its own flag or its parent’s, to the one behind it', () => {
    const { scene, at, vp, world } = gatedWorld();
    const group = scene.add({ kind: 'group', layer: 'solids', pose: pose3({ x: 0, y: 0, z: 0 }), data: {}, hidden: true });
    const back = at(4);
    at(-4, { hidden: true });
    at(-2, { parent: group });
    expect(worldPickIndex(world).nearestOnRay(RAY, null)).toBe(back);
    expect(worldPickIndex(world).inScreenRect(vp, WHOLE)).toEqual([back]);
  });

  it('passes over a locked solid in a ray and a marquee', () => {
    const { at, vp, world } = gatedWorld();
    const back = at(4);
    at(-4, { locked: true });
    expect(worldPickIndex(world).nearestOnRay(RAY, null)).toBe(back);
    expect(worldPickIndex(world).inScreenRect(vp, WHOLE)).toEqual([back]);
  });
});

describe('a mark in a world with no bounds', () => {
  /** The oracle: where a ray enters the unit cube a pose carries, by the inverse of its matrix. */
  function entersCube(ray: Ray, pose: Pose3): number | null {
    const inverse = invert(poseMatrix(pose))!;
    const origin = transformPoint(inverse, ray.origin);
    const ahead = transformPoint(inverse, {
      x: ray.origin.x + ray.direction.x, y: ray.origin.y + ray.direction.y, z: ray.origin.z + ray.direction.z,
    });
    return intersectRayAabb(
      { origin, direction: sub(ahead, origin) }, { min: { x: -0.5, y: -0.5, z: -0.5 }, max: { x: 0.5, y: 0.5, z: 0.5 } },
    );
  }

  function cubeWorld(poses: readonly Pose3[]) {
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: poses.map((pose) => ({ kind: 'mark' as const, layer: 'solids' as const, pose, data: {} })),
    });
    const vp: Viewport3d = { camera: createCamera({ distance: 10 }), width: WIDTH, height: HEIGHT };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp };
    return { scene, world, ids: [...scene.renderOrder()] };
  }

  it('is picked where a ray enters its turned and scaled cube, not the corners of its world box', () => {
    const r = mulberry32(0xc0be);
    let missedBox = 0;
    let hits = 0;
    for (let round = 0; round < 40; round++) {
      const poses = Array.from({ length: 12 }, () => {
        const axis = normalize({ x: between(r, -1, 1), y: between(r, -1, 1), z: between(r, -1, 1) });
        const s = () => between(r, 0.2, 4) * (r() < 0.15 ? -1 : 1);
        return pose3(
          { x: between(r, -4, 4), y: between(r, -4, 4), z: between(r, -4, 4) },
          { x: s(), y: s(), z: s() },
          quatFromAxisAngle(axis, between(r, 0, Math.PI)),
        );
      });
      const { world, ids } = cubeWorld(poses);
      const index = worldPickIndex(world);
      for (let q = 0; q < 60; q++) {
        const origin = normalize({ x: between(r, -1, 1), y: between(r, -1, 1), z: between(r, -1, 1) });
        const from = { x: origin.x * 40, y: origin.y * 40, z: origin.z * 40 };
        const near = poses[q % poses.length]!.position;
        const aim = { x: near.x + between(r, -2, 2), y: near.y + between(r, -2, 2), z: near.z + between(r, -2, 2) };
        const ray: Ray = { origin: from, direction: sub(aim, from) };
        const met = poses
          .map((pose, i) => ({ id: ids[i]!, t: entersCube(ray, pose) }))
          .filter((m): m is { id: NodeId; t: number } => m.t !== null)
          .sort((a, b) => b.t - a.t);
        expect(index.nearestOnRay(ray, null), `round ${round}, ray ${q}`).toBe(met.at(-1)?.id ?? null);
        expect(index.onRay(ray, null)).toEqual(met.map((m) => m.id));
        if (met.length > 0) hits++;
        missedBox += poses.filter((pose) => intersectRayAabb(ray, aabbOf(pose)) !== null && entersCube(ray, pose) === null)
          .length;
      }
    }
    // The rays met cubes, and passed through world boxes outside the cubes in them.
    expect(Math.min(hits, missedBox)).toBeGreaterThan(200);
  });

  it('misses the empty corner of a box turned about the up axis, and is met inside it', () => {
    // A box like the room's Green: turned a twelfth of a turn about +y.
    const green = pose3({ x: 2, y: 0.4, z: 1.2 }, { x: 1.2, y: 0.8, z: 1.2 }, quatFromAxisAngle({ x: 0, y: 1, z: 0 }, Math.PI / 6));
    const { world, ids } = cubeWorld([green]);
    const index = worldPickIndex(world);
    const down = (x: number, z: number): Ray => ({ origin: { x, y: 5, z }, direction: { x: 0, y: -1, z: 0 } });
    const corner = aabbOf(green).max;
    expect(intersectRayAabb(down(corner.x - 0.02, corner.z - 0.02), aabbOf(green))).not.toBeNull();
    expect(index.nearestOnRay(down(corner.x - 0.02, corner.z - 0.02), null)).toBeNull();
    expect(index.nearestOnRay(down(2, 1.2), null)).toBe(ids[0]);
  });

  it('is met through a flat cube, and follows a move\'s preview pose', () => {
    const flat = pose3({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 2 }, quatFromAxisAngle({ x: 0, y: 1, z: 0 }, Math.PI / 4));
    const { scene, world, ids } = cubeWorld([flat]);
    const down = (x: number, z: number): Ray => ({ origin: { x, y: 5, z }, direction: { x: 0, y: -1, z: 0 } });
    expect(worldPickIndex(world).nearestOnRay(down(0.9, 0), null)).toBe(ids[0]);
    // Inside the world box of a square turned an eighth of a turn, outside the square.
    expect(worldPickIndex(world).nearestOnRay(down(0.9, 0.9), null)).toBeNull();
    const hold = scene.overrides.hold();
    hold.set([[ids[0]!, pose3({ x: 0.9, y: 0, z: 0.9 }, flat.scale, flat.rotation)]]);
    expect(worldPickIndex(world).nearestOnRay(down(0.9, 0.9), null)).toBe(ids[0]);
    hold.set([]);
    expect(worldPickIndex(world).nearestOnRay(down(0.9, 0.9), null)).toBeNull();
  });
});

describe('a ray stopped by a node that blocks it', () => {
  /** A floor that takes no press, its top at height 0, and boxes buried in it, half sunk, flush, and standing on it. */
  function floorWorld(floor: { hidden?: boolean } = {}) {
    const scene = createScene<TestData, TestLayer, Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
    });
    const mark = (pose: Pose3, extra: object = {}) => scene.add({ kind: 'mark', layer: 'solids', pose, data: {}, ...extra });
    const ground = mark(pose3({ x: 0, y: -0.05, z: 0 }, { x: 8, y: 0.1, z: 6 }), { pickable: false, ...floor });
    const buried = mark(pose3({ x: 0, y: -1, z: 0 }));
    const sunk = mark(pose3({ x: 2, y: 0, z: 0 }));
    const flush = mark(pose3({ x: 0, y: -0.5, z: 2 }));
    const standing = mark(pose3({ x: -2, y: 0.5, z: 0 }));
    const vp: Viewport3d = {
      camera: createCamera({ target: { x: 0, y: 0, z: 0 }, pitch: 1.2, distance: 12 }), width: WIDTH, height: HEIGHT,
    };
    const world: World3d<TestData, TestLayer> = { scene, viewport: () => vp };
    const blocks = (node: TestNode) => node.id === ground;
    return { scene, world, vp, blocks, ground, buried, sunk, flush, standing };
  }
  const down = (x: number, z: number): Ray => ({ origin: { x, y: 5, z }, direction: { x: 0, y: -1, z: 0 } });
  // Meets the floor's top beside the sunk box at x = 2.7, then its side below the floor at x = 2.5.
  const underSunk: Ray = { origin: { x: 7.7, y: 5, z: 0 }, direction: { x: -1, y: -1, z: 0 } };

  it('does not pick a box wholly under the floor from above, though a ray with nothing blocking it does', () => {
    const { world, blocks, buried } = floorWorld();
    const index = worldPickIndex(world);
    expect(index.nearestOnRay(down(0, 0), null)).toBe(buried);
    expect(index.nearestOnRay(down(0, 0), null, Infinity, undefined, undefined, blocks as never)).toBeNull();
    expect(index.onRay(down(0, 0), null, Infinity, undefined, undefined, blocks as never)).toEqual([]);
  });

  it('picks a half-sunk box only on the part above the floor', () => {
    const { world, blocks, sunk } = floorWorld();
    const index = worldPickIndex(world);
    expect(index.nearestOnRay(down(2, 0), null, Infinity, undefined, undefined, blocks as never)).toBe(sunk);
    expect(index.nearestOnRay(underSunk, null)).toBe(sunk);
    expect(index.nearestOnRay(underSunk, null, Infinity, undefined, undefined, blocks as never)).toBeNull();
  });

  it('still picks a box standing on the floor, and gives a box flush with it the tie', () => {
    const { world, blocks, standing, flush } = floorWorld();
    const index = worldPickIndex(world);
    expect(index.nearestOnRay(down(-2, 0), null, Infinity, undefined, undefined, blocks as never)).toBe(standing);
    expect(index.nearestOnRay(down(0, 2), null, Infinity, undefined, undefined, blocks as never)).toBe(flush);
  });

  it('is not stopped by a blocker the view does not show', () => {
    const { world, blocks, buried } = floorWorld({ hidden: true });
    expect(worldPickIndex(world).nearestOnRay(down(0, 0), null, Infinity, undefined, undefined, blocks as never)).toBe(buried);
  });

  it('is stopped in createPickNearest and createNodeAtPoint3dDep given `blocks`, and only then', () => {
    const { world, vp, blocks, buried, standing } = floorWorld();
    const overBuried = projectPoint({ x: 0, y: 0, z: 0 }, vp)!;
    const overStanding = projectPoint({ x: -2, y: 1, z: 0 }, vp)!;
    expect(createPickNearest(world)(overBuried)).toEqual([buried]);
    expect(createPickNearest(world, { blocks })(overBuried)).toEqual([]);
    expect(createNodeAtPoint3dDep(world)(overBuried)).toBe(buried);
    expect(createNodeAtPoint3dDep(world, null, { blocks })(overBuried)).toBeNull();
    expect(createPickNearest(world, { blocks })(overStanding).at(-1)).toBe(standing);
    expect(createNodeAtPoint3dDep(world, null, { blocks })(overStanding)).toBe(standing);
  });
});
