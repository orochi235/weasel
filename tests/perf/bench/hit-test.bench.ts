/**
 * Area hit-testing against node count and query-rect size.
 *
 * `hitTestRect` asks the scene's BVH pick index for the nodes the query's box
 * can reach, then runs the per-node kernel (O(silhouette verts x area verts)
 * for path-shaped poses) on those alone. The "full walk" groups run the same
 * query through `pickWalk` with no index, which visits every node. The index
 * builds on the second pick to find the scene unchanged, so the first pick of
 * every bench below walks; vitest's warmup absorbs it.
 */
import { group } from './group';
import { hitTestRect } from 'canvas/deps/hitTestArea';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { rectRegion } from 'core/geometry/regionHit';
import { regionPickQuery } from 'canvas/deps/hitTestArea';
import { pickWalk, scenePickSource } from 'canvas/picking/pickWalk';
import { scenePickIndex } from 'canvas/pickIndex/scenePickIndex';
import { scenePointQuery } from 'canvas/SceneCanvas/scenePointQuery';
import { aabbOfPose } from 'canvas/SceneCanvas/poseGeometry';
import { defaultDrawOne } from 'canvas/nodeDraw/defaultDrawOne';
import { splitOverChildren } from 'canvas/sceneSlot/overChildren';
import { createLodState } from 'canvas/lod/lodState';
import { createScene } from 'core/scene/scene';
import type { RectPose, Scene } from 'core/scene/types';
import { loadFontOutlines, registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { pathContainsPoint, translate, type Affine } from '@weasel-js/geom';
import { curvyPath, polygonPath, scatterScene } from './fixtures';

const NODE_COUNTS = [100, 1000, 10000];
const SPAN = 4000;

// Query rects as a fraction of the populated world, all centered. The 100%
// case is "select all" — every node reaches the kernel.
const RECTS = [
  { label: '1% area', f: 0.1 },
  { label: '25% area', f: 0.5 },
  { label: '100% area', f: 1 },
];

function rectFor(f: number) {
  const size = SPAN * f;
  const off = (SPAN - size) / 2;
  return { x: off, y: off, width: size, height: size };
}

const rectScenes = new Map(NODE_COUNTS.map((n) => [n, scatterScene(n, { shape: 'rect' })]));
const polyScenes = new Map(
  NODE_COUNTS.map((n) => [n, scatterScene(n, { shape: 'polygon', sides: 24 })]),
);

const asAny = (s: unknown) => s as Scene<unknown, string, unknown>;

group('hitTestRect — rect poses, node count (25% query rect)', (bench) => {
  const bounds = rectFor(0.5);
  for (const n of NODE_COUNTS) {
    const scene = asAny(rectScenes.get(n));
    bench(`${n} nodes`, () => {
      hitTestRect(scene, bounds);
    });
  }
});

group('hitTestRect — rect poses, query-rect size (1000 nodes)', (bench) => {
  const scene = asAny(rectScenes.get(1000));
  for (const { label, f } of RECTS) {
    const bounds = rectFor(f);
    // Hit count in the label so a flat curve across this axis reads as "the
    // scan does the same work regardless", not as "the fixture never varied".
    const hits = hitTestRect(scene, bounds).length;
    bench(`${label} (${hits} hits)`, () => {
      hitTestRect(scene, bounds);
    });
  }
});

group('hitTestRect — 24-gon silhouettes, node count (25% query rect)', (bench) => {
  const bounds = rectFor(0.5);
  for (const n of NODE_COUNTS) {
    const scene = asAny(polyScenes.get(n));
    bench(`${n} nodes`, () => {
      hitTestRect(scene, bounds);
    });
  }
});

group('hitTestRect — 24-gon silhouettes, query-rect size (1000 nodes)', (bench) => {
  const scene = asAny(polyScenes.get(1000));
  for (const { label, f } of RECTS) {
    const bounds = rectFor(f);
    const hits = hitTestRect(scene, bounds).length;
    bench(`${label} (${hits} hits)`, () => {
      hitTestRect(scene, bounds);
    });
  }
});

group('aabbOfPose — the per-node fast-reject itself', (bench) => {
  // Why query-rect size barely moves the silhouette numbers above: the
  // fast-reject walks a path pose's whole command stream, so a rejected
  // path node costs its own vertex count.
  const rect = { x: 0, y: 0, width: 40, height: 40 };
  bench('rect pose', () => {
    aabbOfPose(rect);
  });
  for (const sides of [4, 24, 256]) {
    const path = polygonPath(sides, 20, 0, 0);
    bench(`${sides}-gon pose`, () => {
      aabbOfPose(path);
    });
  }
});

group('pathContainsPoint — per-node kernel, by vertex count', (bench) => {
  // The point-pick path (`poseContains`) reaches this once per candidate.
  for (const sides of [4, 24, 256]) {
    const path = polygonPath(sides, 100, 0, 0);
    bench(`${sides}-gon`, () => {
      pathContainsPoint(path, 10, 10);
    });
  }
  for (const curves of [8, 64]) {
    const path = curvyPath(curves);
    bench(`${curves} cubics (flattened per call)`, () => {
      pathContainsPoint(path, 10, 10);
    });
  }
});

const areaQuery = (f: number) => regionPickQuery(rectRegion(rectFor(f)), 'intersect', AUTO_POSE_DESCRIPTOR, {});

group('area pick — BVH index vs full walk, node count (1% query rect)', (bench) => {
  const query = areaQuery(0.1);
  for (const n of NODE_COUNTS) {
    const scene = asAny(rectScenes.get(n));
    bench(`indexed, ${n} nodes`, () => {
      pickWalk(scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } }), query);
    });
    bench(`full walk, ${n} nodes`, () => {
      pickWalk(scenePickSource(scene), query);
    });
  }
});

group('area pick — BVH index vs full walk, 10000 nodes by query-rect size', (bench) => {
  const scene = asAny(rectScenes.get(10000));
  for (const { label, f } of RECTS) {
    const query = areaQuery(f);
    bench(`indexed, ${label}`, () => {
      pickWalk(scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } }), query);
    });
    bench(`full walk, ${label}`, () => {
      pickWalk(scenePickSource(scene), query);
    });
  }
});

group('point pick — BVH index vs full walk, node count', (bench) => {
  const query = scenePointQuery<unknown>(AUTO_POSE_DESCRIPTOR, true, 4)(SPAN / 2, SPAN / 2, { x: 1, y: 1 });
  for (const n of NODE_COUNTS) {
    const scene = asAny(rectScenes.get(n));
    bench(`indexed, ${n} nodes`, () => {
      pickWalk(scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } }), query);
    });
    bench(`full walk, ${n} nodes`, () => {
      pickWalk(scenePickSource(scene), query);
    });
  }
});

group('pick index — rebuild after one pose change, node count', (bench) => {
  for (const n of NODE_COUNTS) {
    const scene = scatterScene(n, { shape: 'rect' });
    const [id] = [...scene.renderOrder()];
    let i = 0;
    bench(`${n} nodes`, () => {
      scene.setPose(id, { x: i++ % 100, y: 0, width: 40, height: 40 });
      // The first pick after a change only records it; the second builds.
      scenePickIndex(asAny(scene), AUTO_POSE_DESCRIPTOR);
      scenePickIndex(asAny(scene), AUTO_POSE_DESCRIPTOR);
    });
  }
});

group('area pick after every pose change (25% query rect), 10000 nodes', (bench) => {
  // An animation's case: the indexed pick walks, since the scene is never still twice.
  const query = areaQuery(0.5);
  for (const indexed of [true, false]) {
    const scene = scatterScene(10000, { shape: 'rect' });
    const [id] = [...scene.renderOrder()];
    const src = () => scenePickSource(asAny(scene), indexed ? { index: { descriptor: AUTO_POSE_DESCRIPTOR } } : {});
    let i = 0;
    bench(indexed ? 'indexed' : 'full walk', () => {
      scene.setPose(id, { x: i++ % 100, y: 0, width: 40, height: 40 });
      pickWalk(src(), query);
    });
  }
});

/** 100 rects of 10 at a pitch of 20 in one group, which draws them 64 times over at a pitch of 250. */
function copiedScene() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const copies: Affine[] = Array.from({ length: 64 }, (_, k) => translate(250 * ((k + 1) % 13), 250 * Math.floor((k + 1) / 13)));
  const parent = scene.add({
    kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 200, height: 200 }, data: null,
    copiesFromPose: () => copies, clipFromPose: () => null,
  });
  for (let i = 0; i < 100; i++) {
    scene.add({
      kind: 'mark', layer: 'main', parent, pose: { x: 20 * (i % 10), y: 20 * Math.floor(i / 10), width: 10, height: 10 },
      data: { shape: 'rect', fill: { paint: { kind: 'solid', color: '#336699' } } },
    });
  }
  return scene;
}

group('point pick under 64 copies, 100 nodes', (bench) => {
  const scene = asAny(copiedScene());
  const at = scenePointQuery<unknown>(AUTO_POSE_DESCRIPTOR, true, 4);
  for (const { label, x, y } of [{ label: 'on a copy', x: 250 * 7 + 105, y: 250 * 2 + 105 }, { label: 'on the original', x: 105, y: 105 }]) {
    const query = at(x, y, { x: 1, y: 1 });
    const hits = pickWalk(scenePickSource(scene), query).length;
    bench(`${label} (${hits} hits)`, () => {
      pickWalk(scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } }), query);
    });
  }
});

/** Every glyph half an em wide: with no face to measure by, a label has no box and costs a pick nothing. */
const FACE: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => '' };
registerFontOutlines('sans-serif', {}, new ArrayBuffer(4), { parser: () => FACE });
await loadFontOutlines('sans-serif');

/** `n` labeled groups of one child each, and the record of a frame that painted every label: the kit's own, or as a
 *  painter's own titles, which the pick index knows nothing of. */
function labeledScene(n: number, titles = false) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const pose = { x: 200 * (i % 100), y: 60 * Math.floor(i / 100), width: 180, height: 40 };
    const parent = scene.add({ kind: 'group', layer: 'main', pose, data: { label: `Group ${i}` } });
    scene.add({ kind: 'mark', layer: 'main', parent, pose, data: { shape: 'rect' } });
    ids.push(parent);
  }
  const state = createLodState();
  /** A new frame: every label drawn afresh, as the scene walk draws it. */
  const frame = () => {
    const walk = state.begin('scene');
    for (const id of ids) {
      const node = scene.get(id as never)!;
      const { over } = splitOverChildren(defaultDrawOne(node, node.pose));
      walk.recordOver!(id, over, !titles);
    }
    walk.end();
    return state;
  };
  return { scene: asAny(scene), frame };
}

group('point pick among labeled groups', (bench) => {
  const query = scenePointQuery<unknown>(AUTO_POSE_DESCRIPTOR, true, 4)(150, 20, { x: 1, y: 1 });
  const index = { descriptor: AUTO_POSE_DESCRIPTOR };
  for (const n of [100, 1000]) {
    const { scene, frame } = labeledScene(n);
    const held = labeledScene(n);
    const still = held.frame();
    bench(`${n} groups, the frame unchanged`, () => {
      pickWalk(scenePickSource(held.scene, { index, lod: still }), query);
    });
    bench(`${n} groups, a new frame each pick`, () => {
      pickWalk(scenePickSource(scene, { index, lod: frame() }), query);
    });
    bench(`${n} groups, recording the frame alone`, () => {
      frame();
    });
    const titled = labeledScene(n, true);
    bench(`${n} groups titled by a painter, a new frame each pick`, () => {
      pickWalk(scenePickSource(titled.scene, { index, lod: titled.frame() }), query);
    });
  }
});
