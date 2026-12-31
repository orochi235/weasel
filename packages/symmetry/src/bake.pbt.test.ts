/**
 * Property tests of baking: `carryPose` lands a box where the copy's transform takes it, and a baked group holds
 * exactly the shapes its live copies drew, each where it drew, as one undo step that puts the scene back; and a group
 * holding a symmetry group bakes both, each copy of a copy where the two drew it, and leaves no symmetry group behind.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { boxFrameOf, multiply, rotate, translate, type Affine } from '@weasel-js/geom';
import { asNodeId, createScene, worldPoseOf, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { carryPose, bakeSymmetry, type BoxPose } from './bake';
import { createSymmetry } from './controller';
import { isSymmetryGroup, symmetryOf, symmetryRegistry } from './group';
import { symmetryTransforms } from './kinds';
import { ID, angle, coord, near, point, runs, spec, tally, timeoutFor } from './pbt.fixture';

const RUNS = 150;

const linear = fc.tuple(
  fc.double({ min: 0.3, max: 3, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }),
  fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: 0.3, max: 3, noNaN: true }), fc.boolean(),
).map(([a, b, c, d, flip]) => [flip ? -a : a, b, c, d] as const);

const boxPose: fc.Arbitrary<BoxPose> = fc.record({
  x: coord(500), y: coord(500),
  width: fc.double({ min: 0, max: 200, noNaN: true }), height: fc.double({ min: 0, max: 200, noNaN: true }),
  rotation: fc.option(angle, { nil: undefined }),
  transform: fc.option(linear, { nil: undefined, freq: 2 }),
}).map(({ rotation, transform, ...b }) => ({
  ...b, ...(rotation !== undefined ? { rotation } : {}), ...(transform !== undefined ? { transform } : {}),
}));

/** A rigid motion: a turn, mirrored or not, then a move. */
const rigid: fc.Arbitrary<Affine> = fc.tuple(angle, fc.boolean(), point()).map(([t, flip, v]) =>
  multiply(translate(v.x, v.y), multiply(rotate(t), flip ? [1, 0, 0, -1, 0, 0] : [1, 0, 0, 1, 0, 0])));

describe('carryPose', () => {
  it("lands the box where `m` takes it: the carried pose's frame is `m` after the pose's own", async () => {
    const t = tally();
    await fc.assert(fc.property(boxPose, rigid, (pose, m) => {
      const out = carryPose(pose, m);
      expect(out.width).toBe(pose.width);
      expect(out.height).toBe(pose.height);
      expect(near(boxFrameOf(out)!, multiply(m, boxFrameOf(pose)!), 1e-9)).toBe(true);
      t.count(out.rotation === undefined ? 'unturned' : out.transform ? 'turned and framed' : 'turned');
    }), runs(RUNS * 2));
    t.atLeast('unturned', 5);
    t.atLeast('turned', 30);
    t.atLeast('turned and framed', 30);
  }, timeoutFor(RUNS * 2, 2));
});

/** Each leaf's drawn frame, as a sortable key and its affine. */
function frames(scene: ReturnType<typeof setupScene>, ids: readonly NodeId[]): Affine[] {
  return ids.map((id) => boxFrameOf(worldPoseOf(scene, id, 'document'))!);
}

function setupScene() {
  return createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
}

function leavesUnder(scene: ReturnType<typeof setupScene>, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const walk = (n: NodeId) => {
    for (const c of scene.childrenOf(n)) {
      if (scene.childrenOf(c).length === 0) out.push(c);
      walk(c);
    }
  };
  walk(id);
  return out;
}

/** Whether `got` and `want` hold the same affines, each matched once. */
function sameSet(got: Affine[], want: Affine[]): boolean {
  if (got.length !== want.length) return false;
  const left = [...got];
  for (const w of want) {
    const i = left.findIndex((g) => near(g, w, 1e-6));
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

describe('bakeSymmetry', () => {
  const world = fc.record({
    s: spec({ maxCount: 6 }).filter((s) => symmetryTransforms(s, { x: 0, y: 0 }).length <= 40),
    center: point(300),
    parent: fc.option(point(300), { nil: null }),
    leaves: fc.array(boxPose, { minLength: 1, maxLength: 3 }),
    nest: fc.boolean(),
  });

  it('holds every shape the live copies drew, where they drew it, and one undo puts the scene back', async () => {
    const t = tally();
    await fc.assert(fc.property(world, ({ s, center, parent, leaves, nest }) => {
      const scene = setupScene();
      const sym = createSymmetry(scene as never);
      const host = parent === null ? null : scene.add({
        kind: 'group', layer: 'main', pose: { x: parent.x, y: parent.y, width: 0, height: 0 }, data: {},
      });
      const group = sym.create({ center, symmetry: s, parent: host });
      let into: NodeId = group;
      if (nest) {
        into = scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 5, y: -5, width: 20, height: 20 }, data: { path: null } });
      }
      leaves.forEach((pose, k) => {
        scene.add({ kind: 'mark', layer: 'main', parent: into, id: asNodeId(`leaf${k}`), pose: pose as RectPose, data: { k } });
      });
      const live = symmetryOf(scene as never, group)!;
      const copies = symmetryTransforms(live.spec, live.center);
      const before = leavesUnder(scene, group);
      const drawn = frames(scene, before);
      const want = [...drawn, ...copies.flatMap((m) => drawn.map((f) => multiply(m, f)))];
      const saved = JSON.stringify(scene.toJSON());

      const out = bakeSymmetry(scene as never, group)!;
      expect(out.skipped).toEqual([]);
      expect(scene.get(group)).toBeUndefined();
      const after = leavesUnder(scene, out.group);
      expect(sameSet(frames(scene, after), want)).toBe(true);
      for (const id of before) expect(near(boxFrameOf(worldPoseOf(scene, id, 'document'))!, drawn[before.indexOf(id)]!, 1e-9)).toBe(true);
      t.count(s.kind);
      if (copies.length > 0) t.count('copies');
      if (host !== null) t.count('in a frame');

      scene.undo();
      expect(JSON.stringify(scene.toJSON())).toBe(saved);
    }), runs(RUNS));
    for (const k of ['mirror', 'radial', 'repeat', 'kaleidoscope', 'wallpaper']) t.atLeast(k, 6);
    t.atLeast('copies', 60);
    t.atLeast('in a frame', 30);
  }, timeoutFor(RUNS, 40));
});

describe('bakeSymmetry of a symmetry group inside another', () => {
  const small = spec({ maxCount: 4 }).filter((s) => symmetryTransforms(s, { x: 0, y: 0 }).length <= 6);
  const world = fc.record({ outer: small, inner: small, co: point(300), ci: point(300), leaves: fc.array(boxPose, { minLength: 1, maxLength: 2 }) });

  it('draws every copy of a copy where the outer copy took the inner one, and leaves no symmetry group to bake again', async () => {
    const t = tally();
    await fc.assert(fc.property(world, ({ outer, inner, co, ci, leaves }) => {
      const scene = setupScene();
      const sym = createSymmetry(scene as never);
      const g = sym.create({ center: co, symmetry: outer });
      const h = sym.create({ center: ci, symmetry: inner, parent: g });
      leaves.forEach((pose, k) => {
        scene.add({ kind: 'mark', layer: 'main', parent: h, id: asNodeId(`leaf${k}`), pose: pose as RectPose, data: { k } });
      });
      const o = symmetryOf(scene as never, g)!;
      const i = symmetryOf(scene as never, h)!;
      const drawn = frames(scene, leavesUnder(scene, g));
      const outerCopies = [ID, ...symmetryTransforms(o.spec, o.center)];
      const innerCopies = [ID, ...symmetryTransforms(i.spec, i.center)];
      const want = outerCopies.flatMap((a) => innerCopies.flatMap((b) => drawn.map((f) => multiply(a, multiply(b, f)))));

      const out = bakeSymmetry(scene as never, g)!;
      expect(out.skipped).toEqual([]);
      expect(scene.get(h)).toBeUndefined();
      expect(sameSet(frames(scene, leavesUnder(scene, out.group)), want)).toBe(true);
      const all: NodeId[] = [];
      const walk = (n: NodeId): void => { all.push(n); scene.childrenOf(n).forEach(walk); };
      walk(out.group);
      expect(all.filter((n) => isSymmetryGroup(scene as never, n))).toEqual([]);
      expect(bakeSymmetry(scene as never, out.group)).toBeNull();
      if (outerCopies.length > 1 && innerCopies.length > 1) t.count('copies of copies');
    }), runs(RUNS));
    t.atLeast('copies of copies', 40);
  }, timeoutFor(RUNS, 40));
});
