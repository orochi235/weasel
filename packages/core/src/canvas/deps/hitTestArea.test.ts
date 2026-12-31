/**
 * Silhouette-awareness tests for the shared area hit-test used by marquee
 * (`areaSelect`) and lasso (`lassoSelect`) dep sources.
 *
 * A right-triangle polygon pose fills the lower-left half of its AABB
 * [0,0]-[100,100]; the upper-right corner of that AABB is EMPTY (no
 * silhouette). A rect-only AABB test would (wrongly) select the triangle
 * when the marquee only overlaps that empty corner. `hitTestRect` consults
 * the silhouette via the kernel, so it must NOT.
 */
import { describe, it, expect } from 'vitest';
import { PATH_M, PATH_L, PATH_C, PATH_Z, type Path, type PolygonPath } from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import { hitTestRect, hitTestLassoPolygon } from './hitTestArea';
import { registerNodeShape } from 'canvas/shapeTrait/NodeShape';
import { pathFromParts } from 'core/scene/derived/derivedParts';
import { nodeOutline } from 'domains/paths/strokeOutline';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { createScene } from 'core/scene/scene';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { circle, CIRCLE_POSE_DESCRIPTOR, type CirclePose } from 'core/geometry/circlePose.fixture';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from 'core/geometry/poseDescriptor';

/** The hand-rolled scenes below stand in for a real `Scene`, which always
 *  carries an overrides map; `hitTestRect` resolves poses through it. */
const NO_OVERRIDES = { read: () => undefined };

/** Right triangle: (0,0) -> (100,0) -> (0,100), closed. AABB = [0,0,100,100].
 *  Hypotenuse from (100,0) to (0,100); the upper-right corner of the AABB
 *  (x+y > 100) is outside the silhouette. */
function triangleScene(): Scene<unknown, string, unknown> {
  const tri = {
    kind: 'polygon' as const,
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_Z),
    coords: Float32Array.of(0, 0, 100, 0, 0, 100),
    fillRule: 'nonzero' as const,
  };
  const nodes = new Map<string, { id: string; kind: 'mark'; pose: unknown; data: unknown }>();
  nodes.set('t', { id: 't', kind: 'mark', pose: tri, data: null });
  return {
    layers: [{ id: 'default' }],
    renderOrder: () => ['t'] as NodeId[],
    renderOrderNodes: () => [...nodes.values()],
    composition: IDENTITY_POSE_COMPOSITION,
    get: (id: NodeId) => nodes.get(id as string) as never,
    overrides: NO_OVERRIDES,
  } as unknown as Scene<unknown, string, unknown>;
}

describe('hitTestRect — silhouette awareness', () => {
  it('does NOT select a triangle when the marquee only overlaps its empty AABB corner', () => {
    const scene = triangleScene();
    // Marquee [90,90]-[98,98]: inside the triangle's AABB, but entirely on the
    // empty side of the hypotenuse (x+y > 100). Rect-only AABB would select it.
    expect(hitTestRect(scene, { x: 90, y: 90, width: 8, height: 8 })).toEqual([]);
  });

  it('DOES select a triangle when the marquee actually touches its silhouette', () => {
    const scene = triangleScene();
    // Marquee [0,0]-[8,8]: overlaps the filled near-(0,0) corner of the triangle.
    expect(hitTestRect(scene, { x: 0, y: 0, width: 8, height: 8 })).toEqual(['t']);
  });

  it('skips a pose without finite numeric bounds (historical hitTestAABB behavior)', () => {
    // A custom pose that is neither path-like nor a plain x/y/w/h rect has no
    // resolvable AABB; the old hitTestAABB skipped it rather than selecting it.
    const nodes = new Map<string, { id: string; kind: 'mark'; pose: unknown; data: unknown }>();
    nodes.set('m', { id: 'm', kind: 'mark', pose: { label: 'no-bounds' }, data: null });
    const scene = {
      layers: [{ id: 'default' }],
      renderOrder: () => ['m'] as NodeId[],
      renderOrderNodes: () => [...nodes.values()],
      composition: IDENTITY_POSE_COMPOSITION,
      get: (id: NodeId) => nodes.get(id as string) as never,
      overrides: NO_OVERRIDES,
    } as unknown as Scene<unknown, string, unknown>;
    expect(hitTestRect(scene, { x: 0, y: 0, width: 1000, height: 1000 })).toEqual([]);
  });
});

/**
 * The kit's own inserted shapes (rect / ellipse / polygon / star / line /
 * pencil) keep their geometry on `node.data.path` behind a plain
 * `{x,y,width,height}` pose, so the pose carries no silhouette to test. The
 * painter does.
 */
describe('hitTestRect — geometry held on node.data', () => {
  /** Same right triangle as above, but as `data.path` under a rect pose.
   *  `pathInPoseBox` maps the path's own [0,0,100,100] box onto the pose. */
  function dataTriangleScene(): Scene<unknown, string, unknown> {
    const nodes = new Map<string, { id: string; kind: 'mark'; pose: unknown; data: unknown }>();
    nodes.set('t', {
      id: 't',
      kind: 'mark',
      pose: { x: 0, y: 0, width: 100, height: 100 },
      data: {
        path: {
          kind: 'polygon' as const,
          commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_Z),
          coords: Float32Array.of(0, 0, 100, 0, 0, 100),
          fillRule: 'nonzero' as const,
        },
      },
    });
    return {
      layers: [{ id: 'default' }],
      renderOrder: () => ['t'] as NodeId[],
      renderOrderNodes: () => [...nodes.values()],
      composition: IDENTITY_POSE_COMPOSITION,
      get: (id: NodeId) => nodes.get(id as string) as never,
      overrides: NO_OVERRIDES,
    } as unknown as Scene<unknown, string, unknown>;
  }

  it('drops the AABB false positive on the empty corner', () => {
    expect(hitTestRect(dataTriangleScene(), { x: 90, y: 90, width: 8, height: 8 })).toEqual([]);
  });

  it('still selects when the marquee touches the drawn silhouette', () => {
    expect(hitTestRect(dataTriangleScene(), { x: 0, y: 0, width: 8, height: 8 })).toEqual(['t']);
  });

  it('keeps AABB-overlap-is-a-hit for a node no painter matches', () => {
    const nodes = new Map<string, { id: string; kind: 'mark'; pose: unknown; data: unknown }>();
    nodes.set('p', {
      id: 'p',
      kind: 'mark',
      pose: { x: 0, y: 0, width: 100, height: 100 },
      data: { unpaintable: true },
    });
    const scene = {
      layers: [{ id: 'default' }],
      renderOrder: () => ['p'] as NodeId[],
      renderOrderNodes: () => [...nodes.values()],
      composition: IDENTITY_POSE_COMPOSITION,
      get: (id: NodeId) => nodes.get(id as string) as never,
      overrides: NO_OVERRIDES,
    } as unknown as Scene<unknown, string, unknown>;
    expect(hitTestRect(scene, { x: 90, y: 90, width: 8, height: 8 })).toEqual(['p']);
  });
});

/** Square silhouette [x, y] - [x+40, y+40]. */
function square(x: number, y: number): PolygonPath {
  return {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z),
    coords: Float32Array.of(x, y, x + 40, y, x + 40, y + 40, x, y + 40),
    fillRule: 'nonzero',
  };
}

/**
 * The per-node AABB is memoized on `(node, pose)`, so anything that moves a
 * node without replacing its `pose` reference would serve a stale box — a
 * silent wrong hit rather than a crash. These drive the scene's real ops.
 */
describe('hitTestRect — the memoized AABB tracks the scene', () => {
  function movableScene() {
    const scene = createScene<{ label: string }, 'main', PolygonPath>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' }],
    });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: square(0, 0), data: { label: 'a' } });
    return { scene, api: scene, id };
  }

  const NEAR = { x: 0, y: 0, width: 10, height: 10 };
  const FAR = { x: 500, y: 500, width: 10, height: 10 };

  it('follows a setPose', () => {
    const { scene, api, id } = movableScene();
    expect(hitTestRect(scene, NEAR)).toEqual([id]);
    expect(hitTestRect(scene, FAR)).toEqual([]);

    api.setPose(id, square(500, 500));
    expect(hitTestRect(scene, NEAR)).toEqual([]);
    expect(hitTestRect(scene, FAR)).toEqual([id]);
  });

  it('follows an undo of that setPose', () => {
    const { scene, api, id } = movableScene();
    expect(hitTestRect(scene, NEAR)).toEqual([id]);
    api.setPose(id, square(500, 500));
    // Must reach the moved box first, or the undo below proves nothing.
    expect(hitTestRect(scene, FAR)).toEqual([id]);

    api.undo();
    expect(hitTestRect(scene, NEAR)).toEqual([id]);
    expect(hitTestRect(scene, FAR)).toEqual([]);
  });

  it('skips a node whose layer the scene has hidden', () => {
    const { scene, api, id } = movableScene();
    expect(hitTestRect(scene, NEAR)).toEqual([id]);

    api.setLayerVisible('main', false);
    expect(hitTestRect(scene, NEAR)).toEqual([]);
    api.setLayerVisible('main', true);
    expect(hitTestRect(scene, NEAR)).toEqual([id]);
  });

  it('is unaffected by a data change that leaves the pose alone', () => {
    const { scene, api, id } = movableScene();
    expect(hitTestRect(scene, NEAR)).toEqual([id]);

    api.update(id, { data: { label: 'renamed' } });
    expect(hitTestRect(scene, NEAR)).toEqual([id]);
    expect(hitTestRect(scene, FAR)).toEqual([]);
  });
});

describe('hitTestRect — rotation and overrides', () => {
  function rectScene(): Scene<unknown, string, unknown> {
    return createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'default' }],
      initial: [{
        id: 'r' as NodeId,
        kind: 'mark',
        layer: 'default',
        pose: { x: 0, y: 0, width: 100, height: 20, rotation: Math.PI / 4 },
        data: null,
      }],
    });
  }

  it('selects a rotated rect by the corner that protrudes past its pose box', () => {
    // 100x20 at 45 deg puts a corner at (21.7, -32.4) — 32 units above the
    // pose box, which spans y 0..20. A marquee over that corner alone must
    // survive the fast-reject long enough for the silhouette test to claim it.
    expect(hitTestRect(rectScene(), { x: 15, y: -40, width: 15, height: 15 }))
      .toEqual(['r']);
  });

  it('still rejects a marquee that clears the rotated ink entirely', () => {
    // Same expanded box, but this marquee sits in the empty part of it: the
    // expansion must not turn the fast-reject into the whole answer.
    expect(hitTestRect(rectScene(), { x: 40, y: -30, width: 20, height: 15 }))
      .toEqual([]);
  });

  it('selects an overridden node where the override draws it', () => {
    const scene = createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'default' }],
      initial: [{
        id: 'o' as NodeId,
        kind: 'mark',
        layer: 'default',
        pose: { x: 0, y: 0, width: 10, height: 10 },
        data: null,
      }],
    });
    scene.overrides.set('o' as NodeId, { pose: { x: 200, y: 200, width: 10, height: 10 } });

    expect(hitTestRect(scene, { x: 195, y: 195, width: 20, height: 20 })).toEqual(['o']);
    expect(hitTestRect(scene, { x: -5, y: -5, width: 20, height: 20 })).toEqual([]);
  });
});

describe('hitTestRect — non-rect poses', () => {
  it('fast-rejects and admits circles through a descriptor', () => {
    const scene = createScene<object, 'main', CirclePose>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: circle(10, 10, 5), data: {} });
    const s = scene;
    expect(hitTestRect(s, { x: 0, y: 0, width: 20, height: 20 }, undefined, CIRCLE_POSE_DESCRIPTOR as never)).toEqual([id]);
    expect(hitTestRect(s, { x: 30, y: 30, width: 5, height: 5 }, undefined, CIRCLE_POSE_DESCRIPTOR as never)).toEqual([]);
  });
});

describe('hitTestRect — a rotation only the descriptor reads', () => {
  type BarPose = { cx: number; cy: number; length: number; turn: number };
  const BAR: PoseDescriptor<BarPose> = {
    ...(RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<BarPose>),
    getBounds: (p) => ({ x: p.cx - p.length / 2, y: p.cy - 5, width: p.length, height: 10 }),
    getRotation: (p) => p.turn,
  };

  it('outlines a node nothing paints as its turned box, not the box around it', () => {
    const scene = createScene<object, 'main', BarPose>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    // A 100×10 bar turned 45° about (50, 5): its bounding box's top-right corner is empty.
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { cx: 50, cy: 5, length: 100, turn: Math.PI / 4 }, data: {} });
    expect(hitTestRect(scene as never, { x: 80, y: -33, width: 5, height: 5 }, undefined, BAR as never)).toEqual([]);
    expect(hitTestRect(scene as never, { x: 45, y: 0, width: 10, height: 10 }, undefined, BAR as never)).toEqual([id]);
  });
});

/**
 * Lasso against the polygon itself. The triangle (0,0) → (200,0) → (0,200)
 * has the hypotenuse x + y = 200, and its bounding box is [0,0]-[200,200]:
 * everything past the hypotenuse is inside the box and outside the lasso.
 */
describe('hitTestLassoPolygon', () => {
  const TRIANGLE = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 200 }];

  function lassoScene(nodes: Array<{ id: string; pose: unknown; data?: unknown }>) {
    return createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'default' }],
      initial: nodes.map((n) => ({
        id: n.id as NodeId, kind: 'mark' as const, layer: 'default', pose: n.pose, data: n.data ?? null,
      })),
    });
  }
  const pick = (scene: Scene<unknown, string, unknown>, mode: 'centers' | 'intersect' | 'enclosed') =>
    [...hitTestLassoPolygon(scene, TRIANGLE, mode)].sort();

  const rects = () => lassoScene([
    { id: 'inside', pose: { x: 10, y: 10, width: 20, height: 20 } },
    // Corners sum 120..220: crosses the hypotenuse; center (85,85) inside.
    { id: 'straddle', pose: { x: 60, y: 60, width: 50, height: 50 } },
    // Inside the lasso's bounding box, wholly past the hypotenuse.
    { id: 'outside', pose: { x: 150, y: 150, width: 30, height: 30 } },
  ]);

  it('intersect: takes what meets the polygon, not what meets its bounds', () => {
    expect(pick(rects(), 'intersect')).toEqual(['inside', 'straddle']);
  });

  it('enclosed: takes only what lies wholly inside the polygon', () => {
    expect(pick(rects(), 'enclosed')).toEqual(['inside']);
  });

  it('centers: takes what has its center inside the polygon', () => {
    expect(pick(rects(), 'centers')).toEqual(['inside', 'straddle']);
  });

  it('tests a rect held on node.data through its painter', () => {
    const scene = lassoScene([
      { id: 'outside', pose: { x: 150, y: 150, width: 30, height: 30 },
        data: { path: { kind: 'rect', x: 0, y: 0, width: 30, height: 30 } } },
      { id: 'inside', pose: { x: 10, y: 10, width: 20, height: 20 },
        data: { path: { kind: 'rect', x: 0, y: 0, width: 20, height: 20 } } },
    ]);
    expect(pick(scene, 'intersect')).toEqual(['inside']);
    expect(pick(scene, 'enclosed')).toEqual(['inside']);
  });

  it('honors a pose rotation', () => {
    // 100x6 centered on (110,110), 14 units past the hypotenuse. Flat, its
    // left end at (60,107) is inside the triangle. Turned -45 deg it lies
    // parallel to the hypotenuse and 11 units clear of it, while its box
    // still overlaps the triangle.
    const flat = { x: 60, y: 107, width: 100, height: 6 };
    expect(pick(lassoScene([{ id: 'r', pose: flat }]), 'intersect')).toEqual(['r']);
    expect(pick(lassoScene([{ id: 'r', pose: { ...flat, rotation: -Math.PI / 4 } }]), 'intersect'))
      .toEqual([]);
  });

  it('tests a polygon pose by its own outline', () => {
    const scene = lassoScene([
      { id: 'in', pose: square(20, 20) },
      { id: 'out', pose: square(130, 130) },
      { id: 'cross', pose: square(90, 90) },
    ]);
    expect(pick(scene, 'intersect')).toEqual(['cross', 'in']);
    expect(pick(scene, 'enclosed')).toEqual(['in']);
  });
});

/**
 * A curve's control points are not on its outline. The lobe below runs
 * (100,0) → (0,0) through controls (100,200) and (0,200), so it bulges to
 * y = 150 at x = 50 and is only x ≈ 81 wide at y = 120 — while its control
 * polygon is the whole square [0,100] × [0,200]. A probe at (97,120) is
 * inside the lobe's bounding box and outside the lobe.
 */
describe('intersect flattens curves', () => {
  const lobe: PolygonPath = {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_C, PATH_Z),
    coords: Float32Array.of(0, 0, 100, 0, 100, 200, 0, 200, 0, 0),
    fillRule: 'nonzero',
  };
  const lobeScene = () => createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [{ id: 'lobe' as NodeId, kind: 'mark' as const, layer: 'default', pose: lobe, data: null }],
  });
  const probe = [{ x: 95, y: 115 }, { x: 99, y: 115 }, { x: 97, y: 125 }];

  it('a lasso beside the curve misses it', () => {
    expect(hitTestLassoPolygon(lobeScene(), probe, 'intersect')).toEqual([]);
  });

  it('a lasso over the curve still takes it', () => {
    const over = [{ x: 45, y: 100 }, { x: 55, y: 100 }, { x: 50, y: 110 }];
    expect(hitTestLassoPolygon(lobeScene(), over, 'intersect')).toEqual(['lobe']);
  });

  it('a marquee beside the curve misses it', () => {
    expect(hitTestRect(lobeScene(), { x: 95, y: 115, width: 4, height: 10 })).toEqual([]);
  });
});

/**
 * An open subpath encloses what its path's `openFill` says it does. The V
 * below opens at the top: its closing edge would run along y = 0, and
 * `between` sits in the empty space under that edge, touching neither arm.
 */
describe('intersect reads an open subpath by whether it fills', () => {
  const vee: PolygonPath = {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_L),
    coords: Float32Array.of(0, 0, 50, 100, 100, 0),
    fillRule: 'nonzero',
  };
  const sceneOf = (pose: unknown, data: unknown = null) => createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [{ id: 'vee' as NodeId, kind: 'mark' as const, layer: 'default', pose, data }],
  });
  const veeScene = () => sceneOf(vee);
  const between = [{ x: 45, y: -5 }, { x: 55, y: -5 }, { x: 50, y: 10 }];

  it('a lasso between the arms takes a path a fill closes', () => {
    expect(hitTestLassoPolygon(veeScene(), between, 'intersect')).toEqual(['vee']);
  });

  it('a lasso between the arms misses a path no fill closes', () => {
    const scene = sceneOf({ ...vee, openFill: 'none' });
    expect(hitTestLassoPolygon(scene, between, 'intersect')).toEqual([]);
  });

  it('a lasso between the arms misses a node painted with no fill', () => {
    const stroke = { paint: { kind: 'solid', color: '#000000' }, width: 2 };
    const scene = sceneOf({ x: 0, y: 0, width: 100, height: 100 }, { path: vee, fill: null, stroke });
    expect(hitTestLassoPolygon(scene, between, 'intersect')).toEqual([]);
    const arm = [{ x: 10, y: 20 }, { x: 40, y: 20 }, { x: 25, y: 40 }];
    expect(hitTestLassoPolygon(scene, arm, 'intersect')).toEqual(['vee']);
  });

  it('a lasso between the arms misses a path-shaped pose painted with no fill', () => {
    const drop = registerNodeShape({
      id: 'test:wire',
      matches: (n) => (n.data as { wire?: boolean } | null)?.wire === true,
      paint: () => [],
      ink: () => ({ filled: false, outset: 1, inset: 1 }),
    }, { priority: 'high' });
    try {
      expect(hitTestLassoPolygon(sceneOf(vee, { wire: true }), between, 'intersect')).toEqual([]);
    } finally {
      drop();
    }
  });

  it('a lasso across one arm takes it', () => {
    const arm = [{ x: 10, y: 20 }, { x: 40, y: 20 }, { x: 25, y: 40 }];
    expect(hitTestLassoPolygon(veeScene(), arm, 'intersect')).toEqual(['vee']);
  });
});

/** A closed outline nothing fills is a line: a region drawn wholly inside it
 *  touches no ink, as a click there does not. */
describe('intersect reads a closed outline by whether it is filled', () => {
  const square: PolygonPath = {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z),
    coords: Float32Array.of(0, 0, 100, 0, 100, 100, 0, 100),
    fillRule: 'nonzero',
  };
  const stroke = { paint: { kind: 'solid', color: '#000000' }, width: 2 };
  const box = { x: 0, y: 0, width: 100, height: 100 };
  const sceneOf = (pose: unknown, data: unknown) => createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [{ id: 'sq' as NodeId, kind: 'mark' as const, layer: 'default', pose, data }],
  });
  const inside = { x: 40, y: 40, width: 20, height: 20 };
  const insideLasso = [{ x: 40, y: 40 }, { x: 60, y: 40 }, { x: 50, y: 60 }];
  const acrossEdge = { x: 90, y: 40, width: 20, height: 20 };

  it('a marquee or lasso inside a filled square takes it', () => {
    const fill = { paint: { kind: 'solid', color: '#ff0000' } };
    const scene = sceneOf(box, { path: square, fill, stroke });
    expect(hitTestRect(scene, inside)).toEqual(['sq']);
    expect(hitTestLassoPolygon(scene, insideLasso, 'intersect')).toEqual(['sq']);
  });

  it('a marquee or lasso inside an unfilled square misses it', () => {
    const scene = sceneOf(box, { path: square, fill: null, stroke });
    expect(hitTestRect(scene, inside)).toEqual([]);
    expect(hitTestLassoPolygon(scene, insideLasso, 'intersect')).toEqual([]);
  });

  it('a two-vertex lasso takes what its line crosses and encloses nothing', () => {
    const filled = sceneOf(box, { path: square, fill: { paint: { kind: 'solid', color: '#ff0000' } }, stroke });
    const hollow = sceneOf(box, { path: square, fill: null, stroke });
    const across = [{ x: -10, y: 50 }, { x: 110, y: 50 }];
    const diagonal = [{ x: -10, y: -20 }, { x: 60, y: 50 }];
    const within = [{ x: 40, y: 50 }, { x: 60, y: 50 }];
    for (const line of [across, diagonal]) {
      expect(hitTestLassoPolygon(filled, line, 'intersect')).toEqual(['sq']);
      expect(hitTestLassoPolygon(hollow, line, 'intersect')).toEqual(['sq']);
      expect(hitTestLassoPolygon(filled, line, 'enclosed')).toEqual([]);
    }
    expect(hitTestLassoPolygon(filled, within, 'intersect')).toEqual(['sq']);
    expect(hitTestLassoPolygon(hollow, within, 'intersect')).toEqual([]);
    expect(hitTestLassoPolygon(filled, [{ x: 50, y: 50 }, { x: 50, y: 50 }], 'intersect')).toEqual([]);
  });

  it('a marquee across the outline of an unfilled square takes it', () => {
    const scene = sceneOf(box, { path: square, fill: null, stroke });
    expect(hitTestRect(scene, acrossEdge)).toEqual(['sq']);
    expect(hitTestRect(scene, { x: -10, y: -10, width: 120, height: 120 })).toEqual(['sq']);
  });

  it('reads the ink of a path-shaped pose and of a painter with no silhouette', () => {
    const drop = registerNodeShape({
      id: 'test:hollow',
      matches: (n) => (n.data as { hollow?: boolean } | null)?.hollow === true,
      paint: () => [],
      ink: () => ({ filled: false, outset: 1, inset: 1 }),
    }, { priority: 'high' });
    try {
      for (const pose of [square, box]) {
        const scene = sceneOf(pose, { hollow: true });
        expect(hitTestRect(scene, inside)).toEqual([]);
        expect(hitTestLassoPolygon(scene, insideLasso, 'intersect')).toEqual([]);
        expect(hitTestRect(scene, acrossEdge)).toEqual(['sq']);
      }
    } finally {
      drop();
    }
  });
});

describe('a polygon-tagged pose is read as its painter draws it', () => {
  const square: PolygonPath = {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z),
    coords: Float32Array.of(0, 0, 100, 0, 100, 100, 0, 100),
    fillRule: 'nonzero',
  };
  const sceneOf = (node: object, ...more: object[]) => createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [...more, { id: 'n' as NodeId, kind: 'mark' as const, layer: 'default', data: {}, ...node }] as never,
  });
  const rightHalf = [{ x: 60, y: 20 }, { x: 90, y: 20 }, { x: 75, y: 80 }];
  const leftHalf = rightHalf.map(({ x, y }) => ({ x: x - 50, y }));

  it('takes a custom painter\'s silhouette over the pose, for a lasso and for nodeOutline', () => {
    const half: Path = { kind: 'rect', x: 0, y: 0, width: 50, height: 100 };
    const drop = registerNodeShape({
      id: 'test:left-half',
      matches: (n) => (n.data as { half?: boolean } | null)?.half === true,
      paint: () => [],
      silhouette: () => half,
    }, { priority: 'high' });
    try {
      const scene = sceneOf({ pose: square, data: { half: true } });
      expect(hitTestLassoPolygon(scene, rightHalf, 'intersect')).toEqual([]);
      expect(hitTestLassoPolygon(scene, leftHalf, 'intersect')).toEqual(['n']);
      const aroundHalf = [{ x: -5, y: -5 }, { x: 55, y: -5 }, { x: 55, y: 105 }, { x: -5, y: 105 }];
      expect(hitTestLassoPolygon(scene, aroundHalf, 'enclosed')).toEqual(['n']);
      expect(nodeOutline(scene.get('n' as NodeId)!)).toEqual(half);
    } finally {
      drop();
    }
  });

  it('reads a pose of its own that only borrows the tag by its box', () => {
    const pose = { kind: 'polygon', x: 0, y: 0, width: 100, height: 100, vertices: [{ x: 0, y: 0 }] };
    const scene = sceneOf({ pose });
    expect(hitTestLassoPolygon(scene, rightHalf, 'intersect')).toEqual(['n']);
    expect(hitTestLassoPolygon(scene, rightHalf, 'enclosed')).toEqual([]);
    expect(nodeOutline(scene.get('n' as NodeId)!)).toEqual({ kind: 'rect', x: 0, y: 0, width: 100, height: 100 });
  });

  it('takes a derived node\'s path over its polygon pose', () => {
    const dep = { id: 'dep', kind: 'mark', layer: 'default', pose: { x: 900, y: 0, width: 1, height: 1 }, data: {} };
    const derivePath = () => ({ kind: 'rect', x: 0, y: 0, width: 50, height: 100 });
    const fill = { paint: { kind: 'solid', color: '#ff0000' } };
    const scene = sceneOf({ pose: square, data: { fill }, dependsOn: ['dep'], derivePath }, dep);
    expect(hitTestLassoPolygon(scene, rightHalf, 'intersect')).toEqual([]);
    expect(hitTestLassoPolygon(scene, leftHalf, 'intersect')).toEqual(['n']);
  });

  it('takes no path that draws nothing, though its box reads as a point at the origin', () => {
    const dep = { id: 'dep', kind: 'mark', layer: 'default', pose: { x: 900, y: 0, width: 1, height: 1 }, data: {} };
    const apart = pathIntersect({ kind: 'rect', x: 10, y: 10, width: 5, height: 5 }, { kind: 'rect', x: 50, y: 50, width: 5, height: 5 });
    const atOrigin = [{ x: -5, y: -5 }, { x: 5, y: -5 }, { x: 5, y: 5 }, { x: -5, y: 5 }];
    const dot = { ...square, commands: Uint8Array.of(PATH_M, PATH_L), coords: Float32Array.of(0, 0, 0, 0) };
    const box = { x: 0, y: 0, width: 0, height: 0 };
    const derivedNode = (path: Path) => sceneOf({ pose: box, dependsOn: ['dep'], derivePath: () => path }, dep);
    for (const [scene, taken] of [
      [derivedNode(apart), []], [sceneOf({ pose: apart }), []],
      [derivedNode(dot), ['n']], [sceneOf({ pose: dot }), ['n']],
    ] as const) {
      expect(hitTestRect(scene, { x: -5, y: -5, width: 10, height: 10 })).toEqual(taken);
      expect(hitTestLassoPolygon(scene, atOrigin, 'centers')).toEqual(taken);
    }
  });

  it('centers on the box the asking descriptor answers, whichever asked before', () => {
    const scene = sceneOf({ pose: square });
    const shifted: PoseDescriptor<unknown> = { ...AUTO_POSE_DESCRIPTOR, getBounds: () => ({ x: 0, y: 0, width: 160, height: 100 }) };
    const around = (x: number) => [{ x: x - 5, y: 45 }, { x: x + 5, y: 45 }, { x, y: 60 }];
    expect(hitTestLassoPolygon(scene, around(50), 'centers')).toEqual(['n']);
    expect(hitTestLassoPolygon(scene, around(80), 'centers', undefined, shifted)).toEqual(['n']);
    expect(hitTestLassoPolygon(scene, around(50), 'centers')).toEqual(['n']);
  });
});

describe('intersect takes a node by the stroke it paints', () => {
  const solid = (color: string) => ({ paint: { kind: 'solid' as const, color } });
  const wide = { ...solid('#000000'), width: 20 };
  const box = { x: 0, y: 0, width: 100, height: 100 };
  const sceneOf = (node: object, ...more: object[]) => createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [...more, { id: 'n' as NodeId, kind: 'mark' as const, layer: 'default', ...node }] as never,
  });
  const at = (x: number, y = 40, width = 2) => ({ x, y, width, height: 20 });
  const lasso = (x: number) => [{ x, y: 40 }, { x: x + 2, y: 40 }, { x, y: 60 }];

  it('on either side of the outline, filled or hollow', () => {
    const hollow = sceneOf({ pose: box, data: { shape: 'rect', fill: null, stroke: wide } });
    const filled = sceneOf({ pose: box, data: { shape: 'rect', fill: solid('#ff0000'), stroke: wide } });
    for (const scene of [hollow, filled]) {
      expect(hitTestRect(scene, at(92))).toEqual(['n']);
      expect(hitTestRect(scene, at(105))).toEqual(['n']);
      expect(hitTestRect(scene, at(112))).toEqual([]);
      expect(hitTestLassoPolygon(scene, lasso(105), 'intersect')).toEqual(['n']);
      expect(hitTestLassoPolygon(scene, lasso(105), 'enclosed')).toEqual([]);
      expect(hitTestLassoPolygon(scene, lasso(105), 'centers')).toEqual([]);
    }
    expect(hitTestRect(hollow, at(80))).toEqual([]);
    const outer = sceneOf({ pose: box, data: { shape: 'rect', fill: null, stroke: { ...wide, align: 'outer' } } });
    expect(hitTestRect(outer, at(92))).toEqual([]);
    expect(hitTestRect(outer, at(115))).toEqual(['n']);
  });

  it('misses the unpainted edge between dashes', () => {
    const stroke = { ...wide, cap: 'butt', dash: [10, 1000] };
    const scene = sceneOf({ pose: box, data: { shape: 'rect', fill: null, stroke } });
    expect(hitTestRect(scene, { x: 98, y: 45, width: 4, height: 10 })).toEqual([]);
  });

  it('sizes a stroke in screen pixels at the view\'s scale', () => {
    const scene = sceneOf({ pose: box, data: { shape: 'rect', fill: null, stroke: { ...wide, width: { px: 20 } } } });
    const seen = (x: number, scale: number) => hitTestRect(scene, at(x), undefined, undefined, { scale });
    expect(seen(105, 1)).toEqual(['n']);
    expect(seen(105, 4)).toEqual([]);
    expect(seen(101, 4)).toEqual(['n']);
    expect(seen(115, 0.5)).toEqual(['n']);
  });

  it('stretches with the pose that draws it', () => {
    // Drawn over x from -50 to 150, its side strokes 40 wide.
    const scene = sceneOf({ pose: { ...box, transform: [2, 0, 0, 1] }, data: { shape: 'rect', fill: null, stroke: wide } });
    expect(hitTestRect(scene, at(165))).toEqual(['n']);
    expect(hitTestRect(scene, at(172))).toEqual([]);
    expect(hitTestRect(scene, { x: 40, y: 105, width: 2, height: 2 })).toEqual(['n']);
    expect(hitTestRect(scene, { x: 40, y: 112, width: 2, height: 2 })).toEqual([]);
  });

  it('only where a clip leaves it showing', () => {
    const data = { shape: 'rect', fill: null, stroke: 'inherit' };
    const clipped = (width: number) => sceneOf({ pose: box, data, parent: 'g' },
      { id: 'g', kind: 'group', layer: 'default', pose: box, data: { stroke: wide }, clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width, height: 100 }) });
    expect(hitTestRect(clipped(100), at(105))).toEqual([]);
    expect(hitTestRect(clipped(110), at(105))).toEqual(['n']);
  });

  it('does not select the hollow interior of a part beside a filled part', () => {
    const derivePath = () => pathFromParts([
      { path: { kind: 'rect', x: 150, y: 0, width: 10, height: 10 }, fill: solid('#ff0000') },
      { path: { kind: 'rect', ...box }, stroke: wide },
    ]);
    const dep = { id: 'dep', kind: 'mark', layer: 'default', pose: { ...box, x: 900 }, data: {} };
    const scene = sceneOf({ pose: box, data: {}, dependsOn: ['dep'], derivePath }, dep);
    expect(hitTestLassoPolygon(scene, [{ x: 30, y: 30 }, { x: 60, y: 30 }, { x: 60, y: 60 }], 'intersect')).toEqual([]);
  });

  it('takes a filled derived part and the ink of a hollow sibling separately', () => {
    const dep = { id: 'dep', kind: 'mark', layer: 'default', pose: { x: 900, y: 0, width: 1, height: 1 }, data: {} };
    const rect = { kind: 'rect', x: 0, y: 0, width: 40, height: 40 } as const;
    const derivePath = () => pathFromParts([
      { path: rect, fill: { paint: { color: '#000' } } },
      { path: { ...rect, x: 100 }, stroke: { ...wide, width: 2 } },
    ]);
    const scene = sceneOf({ pose: { x: 0, y: 0, width: 0, height: 0 }, data: {}, dependsOn: ['dep'], derivePath }, dep);
    expect(hitTestRect(scene, { x: 10, y: 10, width: 5, height: 5 })).toEqual(['n']);
    expect(hitTestRect(scene, { x: 110, y: 10, width: 5, height: 5 })).toEqual([]);
    expect(hitTestRect(scene, { x: 98, y: 10, width: 4, height: 5 })).toEqual(['n']);
  });

  it('of each part of a derived path, in that part\'s own stroke', () => {
    const dep = { id: 'dep', kind: 'mark', layer: 'default', pose: { x: 900, y: 0, width: 1, height: 1 }, data: {} };
    const line = (x: number): Path => ({ kind: 'polygon', commands: Uint8Array.of(PATH_M, PATH_L), coords: Float32Array.of(x, 0, x, 100), fillRule: 'nonzero' });
    const derivePath = () => pathFromParts([{ path: line(0), fill: null, stroke: wide }, { path: line(50), fill: null, stroke: { ...wide, width: 2 } }]);
    const scene = sceneOf({ pose: { x: 0, y: 0, width: 0, height: 0 }, data: {}, dependsOn: ['dep'], derivePath }, dep);
    expect(hitTestRect(scene, at(5))).toEqual(['n']);
    expect(hitTestRect(scene, at(-8))).toEqual(['n']);
    expect(hitTestRect(scene, at(55))).toEqual([]);
  });
});

describe('hitTestRect — a rect-tagged pose drawn turned', () => {
  it('takes it where it is drawn, not where its unturned box is', () => {
    const pose = { kind: 'rect', x: 20, y: 45, width: 60, height: 10, rotation: Math.PI / 2 };
    const scene = createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'default' }],
      initial: [{ id: 'strip' as NodeId, kind: 'mark' as const, layer: 'default', pose, data: null }],
    });
    expect(hitTestRect(scene, { x: 48, y: 73, width: 4, height: 4 })).toEqual(['strip']);
    expect(hitTestRect(scene, { x: 70, y: 48, width: 4, height: 4 })).toEqual([]);
  });
});

describe('hitTestRect — a box flipped through its anchor', () => {
  it('takes a bare box with a negative width or height, as a resize past the opposite edge leaves it', async () => {
    const { createScene } = await import('core/scene/scene');
    const scene = createScene<unknown, string, unknown>({ systemLayers: [{ id: 'a', visible: true, locked: false }] } as never);
    const id = scene.add({ kind: 'mark', layer: 'a', pose: { x: 100, y: 50, width: -50, height: -50 }, data: { kind: 'rect' } } as never);
    expect(hitTestRect(scene, { x: 60, y: 10, width: 5, height: 5 })).toEqual([id]);
    expect(hitTestRect(scene, { x: 110, y: 10, width: 5, height: 5 })).toEqual([]);
  });
});
