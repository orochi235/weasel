import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene, type SnapCollect, type SnapMark } from '@weasel-js/core';
import { nearestInSpan } from '@weasel-js/geom/nd';
import type { Aabb, Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from '../orbit/camera';
import { pose3, type Pose3 } from '../projection/pose3';
import { ballReach } from './reach.fixture';
import { alignPlaneSource, boxSnapSource, groundGridSource } from './sources';

/** A world for a grid source, which reads only its `up`. */
const GROUND = { viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }) };

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

describe('alignPlaneSource', () => {
  it('offers a plane two boxes share once, and marks it to both', () => {
    // Both boxes have their min x at -0.5.
    const scene = createScene<object, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [pose3({ x: 0, y: 0.5, z: -4 }), pose3({ x: 0, y: 0.5, z: -8 })]
        .map((pose) => ({ kind: 'mark' as const, layer: 'solids' as const, pose, data: {} })),
    });
    const world = { scene, viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }) };
    const probe = { id: 'box.min', at: { x: -0.48, y: 3, z: 6 }, role: 'box' as const };
    const q: SnapCollect<Vec3> = {
      gesture: 'move', probes: [probe], delta0: ZERO, exclude: [], ...ballReach(0.1),
    };
    const onMinX = [...alignPlaneSource(world).collect(q)]
      .filter((c) => c.locus.at.x === -0.5 && c.locus.dirs.every((d) => d.x === 0));
    expect(onMinX).toHaveLength(1);
    const mark = onMinX[0]!.mark as (delta: Vec3) => SnapMark<Vec3>[];
    const lines = mark({ x: -0.02, y: 0, z: 0 });
    expect(lines.map((l) => (l.kind === 'line' ? l.to.z : NaN)).sort((a, b) => a - b)).toEqual([-8, -4]);
    for (const l of lines) expect(l).toMatchObject({ kind: 'line', from: { x: -0.5, y: 3, z: 6 } });
  });
});

describe('alignPlaneSource over an unbounded box', () => {
  it('still offers the plane a floor shares with the boxes resting on it, at a finite point', () => {
    const scene = createScene<{ floor?: boolean }, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [
        { kind: 'mark' as const, layer: 'solids' as const, pose: pose3({ x: 0, y: 0, z: 0 }), data: { floor: true } },
        { kind: 'mark' as const, layer: 'solids' as const, pose: pose3({ x: 3, y: 0.5, z: -4 }), data: {} },
      ],
    });
    const world = {
      scene,
      viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }),
      bounds: (node: { data: { floor?: boolean }; pose: Pose3 }) => (node.data.floor
        ? { min: { x: -Infinity, y: -0.1, z: -Infinity }, max: { x: Infinity, y: 0, z: Infinity } }
        : { min: { x: 2.5, y: 0, z: -4.5 }, max: { x: 3.5, y: 1, z: -3.5 } }),
    };
    const probe = { id: 'box.min', at: { x: 0.2, y: 0.02, z: 1 }, role: 'box' as const };
    const q: SnapCollect<Vec3> = {
      gesture: 'move', probes: [probe], delta0: ZERO, exclude: [], ...ballReach(0.1),
    };
    const found = [...alignPlaneSource(world).collect(q)];
    for (const c of found) {
      expect([c.locus.at.x, c.locus.at.y, c.locus.at.z].every(Number.isFinite)).toBe(true);
    }
    const onFloor = found.filter((c) => c.locus.at.y === 0 && c.locus.dirs.every((d) => d.y === 0));
    expect(onFloor).toHaveLength(1);
    const lines = (onFloor[0]!.mark as (delta: Vec3) => SnapMark<Vec3>[])(ZERO);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ kind: 'line', to: { x: 3, y: 0, z: -4 } });
  });
});

describe('boxSnapSource over an unbounded box', () => {
  const INF = Infinity;
  const collect = (box: Aabb, at: Vec3) => {
    const scene = createScene<object, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'solids' }],
      initial: [{ kind: 'mark' as const, layer: 'solids' as const, pose: pose3(ZERO), data: {} }],
    });
    const found = [...boxSnapSource({ ...GROUND, scene, bounds: () => box }).collect({
      gesture: 'move', probes: [{ id: 'p', at, role: 'geometry' }], delta0: ZERO, exclude: [], ...ballReach(INF),
    })].map((c) => ({ ...c, marks: [typeof c.mark === 'function' ? c.mark(ZERO) : c.mark ?? []].flat() as SnapMark<Vec3>[] }));
    for (const c of found) {
      const points = c.marks.flatMap((m) => (m.kind === 'line' ? [m.from, m.to] : m.kind === 'point' ? [m.at] : []));
      for (const v of [c.locus.at, ...c.locus.dirs, ...points]) expect([v.x, v.y, v.z].every(Number.isFinite)).toBe(true);
      for (const d of c.locus.dirs) expect(Math.hypot(d.x, d.y, d.z)).toBeGreaterThan(0);
    }
    return found;
  };
  const vec = (v: Vec3) => [v.x, v.y, v.z];
  /** Where a candidate's bounded part comes nearest `p`. */
  const nearest = (c: ReturnType<typeof collect>[number], p: Vec3) =>
    nearestInSpan({ at: vec(c.locus.at), dirs: c.locus.dirs.map(vec) }, vec(p), c.locus.span);

  it('offers a floor its two level faces and no corner, center, or edge', () => {
    const at = { x: 7, y: 0.2, z: -3 };
    const found = collect({ min: { x: -INF, y: -0.1, z: -INF }, max: { x: INF, y: 0, z: INF } }, at);
    expect(found.map((c) => [c.locus.dirs.length, ...nearest(c, at)])).toEqual([[2, 7, -0.1, -3], [2, 7, 0, -3]]);
  });

  it('runs an edge and a face of a box with one open end away from the end it has', () => {
    const found = collect({ min: { x: 0, y: 0, z: 0 }, max: { x: INF, y: 1, z: 1 } }, ZERO);
    expect(found.filter((c) => c.locus.dirs.length === 0).map((c) => vec(c.locus.at))).toEqual([[0, 0, 0], [0, 1, 0], [0, 0, 1], [0, 1, 1]]);
    const edges = found.filter((c) => c.locus.dirs.length === 1 && c.locus.dirs[0]!.x !== 0);
    expect(edges).toHaveLength(4);
    for (const e of edges) {
      expect(nearest(e, { x: 50, y: 9, z: 9 })[0]).toBeCloseTo(50, 9);
      expect(nearest(e, { x: -5, y: 9, z: 9 })[0]).toBe(0);
    }
    const top = found.find((c) => c.locus.dirs.length === 2 && c.locus.dirs.every((d) => d.y === 0) && c.locus.at.y === 1)!;
    expect(nearest(top, { x: 50, y: 3, z: 0.5 })).toEqual([50, 1, 0.5]);
    expect(nearest(top, { x: -5, y: 3, z: 4 })).toEqual([0, 1, 1]);
  });
});

describe('groundGridSource', () => {
  const probe = { id: 'pointer', at: { x: 0.3, y: 0, z: -1.7 }, role: 'pointer' as const };
  const q: SnapCollect<Vec3> = {
    gesture: 'point', probes: [probe], delta0: ZERO, exclude: [], ...ballReach(0.1),
  };

  it('offers the grid lines either side of a probe on the ground', () => {
    expect([...groundGridSource({ world: GROUND, step: 1 }).collect(q)]).toHaveLength(4);
  });

  it("lies on its world's ground, as the session that probes it does", () => {
    const flat = { ...probe, at: { x: 0.3, y: -1.7, z: 0 } };
    const zUp = { ...q, probes: [flat] };
    expect([...groundGridSource({ step: 1, world: { ...GROUND, up: { x: 0, y: 0, z: 1 } } }).collect(zUp)]).toHaveLength(4);
  });

  it('gives a grid line the same coordinate whichever side a probe approaches it from', () => {
    const xsAt = (x: number): number[] => [...groundGridSource({ world: GROUND, step: 0.1 }).collect({
      ...q, probes: [{ ...probe, at: { x, y: 0, z: 0 } }],
    })].map((c) => c.locus.at.x);
    expect(xsAt(0.26)).toContain(xsAt(0.21)[0]);
  });

  it('offers no line along an axis where the two either side of a probe are one number', () => {
    const at = { x: 6.964628008374665e70, y: 0, z: 0 };
    const found = [...groundGridSource({ world: GROUND, step: 1e55 }).collect({ ...q, probes: [{ ...probe, at }] })];
    expect(found.map((c) => c.locus.at.z)).toEqual([0, 1e55]);
  });

  it('offers only the near line where the next is past the largest number', () => {
    const at = { x: 1.2e308, y: 0, z: 0 };
    const found = [...groundGridSource({ world: GROUND, step: 1e308 }).collect({ ...q, probes: [{ ...probe, at }] })];
    expect(found.map((c) => c.locus.at.x)).toEqual([1e308, 1.2e308, 1.2e308]);
  });

  it('offers nothing for a step that is zero, negative or not finite', () => {
    for (const step of [0, -1, NaN, Infinity]) {
      expect([...groundGridSource({ world: GROUND, step }).collect(q)]).toEqual([]);
    }
  });
});
