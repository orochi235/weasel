/** What a 3D scene offers a snap session: its boxes' corners, edges, faces
 *  and centers, the planes through their sides and centers, and a grid on
 *  the ground. */

import type { SnapCollect, SnapMark, SnapProbeAt, SnapSource, SourceCandidate } from '@weasel-js/core/engine';
import { add, dot, len, scale, sub, type Aabb, type Vec3 } from '@weasel-js/geom/3d';
import { unitUpFor } from '../orbit/camera';
import { groundAxes } from '../world/ground';
import type { World3d } from '../world/world';
import { snapBoxes } from './boxIndex';
import { boxCorner } from './probes3d';

type Axis = 'x' | 'y' | 'z';
type Candidate = SourceCandidate<Vec3>;

const AXES: readonly Axis[] = ['x', 'y', 'z'];
const BITS = [1, 2, 4] as const;
const UNIT: Record<Axis, Vec3> = { x: { x: 1, y: 0, z: 0 }, y: { x: 0, y: 1, z: 0 }, z: { x: 0, y: 0, z: 1 } };
const ACROSS: Record<Axis, readonly Vec3[]> = { x: [UNIT.y, UNIT.z], y: [UNIT.x, UNIT.z], z: [UNIT.x, UNIT.y] };

/** The boxes that meet the bounds of some probe's reach, a superset of those in it. */
function boxesNear<TData, TLayer extends string>(world: World3d<TData, TLayer>, q: SnapCollect<Vec3>): Aabb[] {
  return snapBoxes(world, q.exclude, q.probes.map((p) => {
    const { min, max } = q.reachBounds(p);
    return [min.x, min.y, min.z, max.x, max.y, max.z];
  }), q.drawnAs);
}

/** The boxes that meet some probe's reach along one axis at least: every box with a side or center plane in reach. */
function boxesInSlabs<TData, TLayer extends string>(world: World3d<TData, TLayer>, q: SnapCollect<Vec3>): Aabb[] {
  const slabs = q.probes.flatMap((p) => {
    const { min, max } = q.reachBounds(p);
    return AXES.map((axis, k) => {
      const slab = [-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity];
      slab[k] = min[axis];
      slab[k + 3] = max[axis];
      return slab;
    });
  });
  return snapBoxes(world, q.exclude, slabs, q.drawnAs);
}

const centerOf = (box: Aabb): Vec3 => scale(add(box.min, box.max), 0.5);

/**
 * Each node's world box as targets for geometry and pointer probes: its 8
 * corners and its center as points, its 12 edges as segments, and its 6
 * faces as bounded planes. Targets past the reach are not offered. A box
 * with an infinite side offers what of it has a finite place: a face or an
 * edge running out along that side, and none of its corners there.
 */
export function boxSnapSource<TData, TLayer extends string>(world: World3d<TData, TLayer>): SnapSource<Vec3> {
  return {
    id: 'box',
    roles: ['geometry', 'pointer'],
    *collect(q) {
      for (const box of boxesNear(world, q)) {
        for (const p of q.probes) {
          if (q.inReach(p, box)) yield* boxLoci(p, box, (part) => q.inReach(p, part));
        }
      }
    },
  };
}

type InReach = (part: Vec3 | Aabb) => boolean;

function* boxLoci(p: SnapProbeAt<Vec3>, box: Aabb, inReach: InReach): Generator<Candidate> {
  const flat = (box.min.x === box.max.x ? 1 : 0) | (box.min.y === box.max.y ? 2 : 0) | (box.min.z === box.max.z ? 4 : 0);
  for (let i = 0; i < 8; i++) {
    if (i & flat) continue;
    const c = boxCorner(box, i);
    if (finite(c) && inReach(c)) yield { probe: p.id, locus: { at: c, dirs: [] }, mark: { kind: 'point', at: c, glyph: 'corner' } };
  }
  if (flat === 7) return;
  const center = centerOf(box);
  if (finite(center) && inReach(center)) {
    yield { probe: p.id, locus: { at: center, dirs: [] }, mark: { kind: 'point', at: center, glyph: 'center' } };
  }
  const runs = AXES.map((axis) => runAlong(axis, box.min[axis], box.max[axis], p.at[axis])) as unknown as Runs;
  yield* edgeLoci(p.id, box, runs, flat, inReach);
  yield* faceLoci(p.id, box, runs, flat, inReach);
}

function* edgeLoci(probe: string, box: Aabb, runs: Runs, flat: number, inReach: InReach): Generator<Candidate> {
  for (let i = 0; i < 8; i++) {
    for (const [k, bit] of BITS.entries()) {
      if ((i | bit) & flat || i & bit) continue;
      const from = boxCorner(box, i);
      const to = boxCorner(box, i | bit);
      const locus = locusFrom(from, [runs[k]!]);
      if (!locus || !inReach({ min: from, max: to })) continue;
      yield { probe, ...locus, ...(finite(from) && finite(to) ? { mark: { kind: 'line', from, to } } : {}) };
    }
  }
}

function* faceLoci(probe: string, box: Aabb, runs: Runs, flat: number, inReach: InReach): Generator<Candidate> {
  for (const bit of BITS) {
    const [k1, k2] = [0, 1, 2].filter((k) => BITS[k] !== bit) as [number, number];
    const [b1, b2] = [BITS[k1]!, BITS[k2]!];
    for (const base of [0, bit]) {
      if (base & flat) continue;
      const o = boxCorner(box, base);
      const far = boxCorner(box, base | b1 | b2);
      const locus = locusFrom(o, [runs[k1]!, runs[k2]!]);
      if (!locus || !inReach({ min: o, max: far })) continue;
      yield { probe, ...locus, mark: () => outline([o, boxCorner(box, base | b1), far, boxCorner(box, base | b2)]) };
    }
  }
}

const finite = (p: Vec3) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

/** A box's extent along one axis, as a locus is given it: from `start`, `dir` times each value in `span`. */
interface Run {
  axis: Axis;
  start: number;
  dir: Vec3;
  /** Absent for a run with no end either way. */
  span?: readonly [number, number];
}
type Runs = readonly [Run | null, Run | null, Run | null];

/** The run from `min` to `max`, anchored at an end it has, or at `at` with none; null for one of no length. */
function runAlong(axis: Axis, min: number, max: number, at: number): Run | null {
  if (Number.isFinite(min) && Number.isFinite(max)) {
    return min === max ? null : { axis, start: min, dir: scale(UNIT[axis], max - min), span: [0, 1] };
  }
  if (Number.isFinite(min) && max === Infinity) return { axis, start: min, dir: UNIT[axis], span: [0, Infinity] };
  if (min === -Infinity && Number.isFinite(max)) return { axis, start: max, dir: scale(UNIT[axis], -1), span: [0, Infinity] };
  return min === -Infinity && max === Infinity ? { axis, start: at, dir: UNIT[axis] } : null;
}

/** The edge or face through `corner` along `runs`, or null where one has no length or it is not at a finite place. */
function locusFrom(corner: Vec3, runs: readonly (Run | null)[]): Pick<Candidate, 'locus'> | null {
  const at = { ...corner };
  const ended: Run[] = [];
  const endless: Run[] = [];
  for (const run of runs) {
    if (!run) return null;
    at[run.axis] = run.start;
    (run.span ? ended : endless).push(run);
  }
  if (!finite(at)) return null;
  // A direction past the end of `span` has no bounds, so the endless ones go last.
  const span = ended.map((r) => r.span!);
  return { locus: { at, dirs: [...ended, ...endless].map((r) => r.dir), ...(span.length > 0 ? { span } : {}) } };
}

/** The sides of `ring` that have two ends. */
function outline(ring: readonly Vec3[]): SnapMark<Vec3>[] {
  return ring.map((from, i) => ({ kind: 'line' as const, from, to: ring[(i + 1) % ring.length]! }))
    .filter(({ from, to }) => finite(from) && finite(to));
}

/**
 * The planes through each node's world box at its min, center and max on
 * every axis, as targets for box and pointer probes: alignment in depth as
 * well as across. Boxes sharing a plane offer it once, and its mark reaches
 * each of them.
 */
export function alignPlaneSource<TData, TLayer extends string>(world: World3d<TData, TLayer>): SnapSource<Vec3> {
  return {
    id: 'align-plane',
    roles: ['box', 'pointer'],
    *collect(q) {
      const reaches = q.probes.map((p) => ({ p, ...q.reachBounds(p) }));
      for (const [axis, planes] of planesOf(boxesInSlabs(world, q))) {
        for (const [value, ends] of planes) {
          for (const { p, min, max } of reaches) {
            if (!(value >= min[axis] && value <= max[axis])) continue;
            yield {
              probe: p.id,
              locus: { at: ends[0] ?? { ...p.at, [axis]: value }, dirs: ACROSS[axis] },
              mark: (delta: Vec3): SnapMark<Vec3>[] => {
                const from = add(sub(p.at, q.delta0), delta);
                return ends.map((to) => ({ kind: 'line', from, to }));
              },
            };
          }
        }
      }
    },
  };
}

/** Per axis, each finite plane value the boxes have a side or center on, and
 *  the point on it at each such box's center, where that point is finite: an
 *  unbounded box offers its finite sides with no point to mark. */
function planesOf(boxes: readonly Aabb[]): Map<Axis, Map<number, Vec3[]>> {
  const out = new Map<Axis, Map<number, Vec3[]>>(AXES.map((a) => [a, new Map()]));
  for (const box of boxes) {
    const center = centerOf(box);
    for (const axis of AXES) {
      const planes = out.get(axis)!;
      for (const value of new Set([box.min[axis], center[axis], box.max[axis]])) {
        if (!Number.isFinite(value)) continue;
        const on = { ...center, [axis]: value };
        let ends = planes.get(value);
        if (!ends) {
          ends = [];
          planes.set(value, ends);
        }
        if (finite(on)) ends.push(on);
      }
    }
  }
  return out;
}

/** Options for `groundGridSource`. */
export type GroundGridSourceOptions = {
  /** The grid's pitch, in world units. One that is not positive and finite offers no lines. */
  step: number;
  /** The world the snap runs in; the grid lies on its ground. */
  world: Pick<World3d<unknown, string>, 'viewport' | 'up'>;
};

/**
 * A grid on the ground plane as snap targets: for each pointer or geometry
 * probe on the ground, the grid line on either side of it along each of the
 * ground's two axes, none along an axis where the probe lies so far out that
 * lines a step apart are no longer two numbers. Its reach is unlimited and it
 * is a fallback, so it holds every axis no target claims and never displaces one.
 */
export function groundGridSource(opts: GroundGridSourceOptions): SnapSource<Vec3> {
  const lines = (c: number): number[] => {
    const k = Math.round(c / opts.step);
    // Past a safe index, lines a step apart are one number or none finite, so the grid offers none there,
    // as guides' grid lists none.
    if (!Number.isSafeInteger(k)) return [];
    // Each line is its own index times the pitch, so one line has one coordinate from either side.
    const near = k * opts.step;
    const next = (c >= near ? k + 1 : k - 1) * opts.step;
    // A safe index can still step by less than its product's last place. A line past the largest number is no line.
    return near === next ? [] : [near, next].filter(Number.isFinite);
  };
  return {
    id: 'ground-grid',
    tier: 'fallback',
    reachPx: Infinity,
    roles: ['pointer', 'geometry'],
    *collect(q) {
      if (!(opts.step > 0 && opts.step < Infinity)) return;
      // Read per query, as the camera reads it: a host may turn the world's up between gestures.
      const up = unitUpFor(opts.world.up);
      const { u, v } = groundAxes(up).dirs;
      for (const p of q.probes) {
        if (Math.abs(dot(p.at, up)) > 1e-6 * Math.max(1, len(p.at))) continue;
        const a = dot(p.at, u);
        const b = dot(p.at, v);
        for (const at of lines(a)) yield { probe: p.id, locus: { at: add(scale(u, at), scale(v, b)), dirs: [v] } };
        for (const at of lines(b)) yield { probe: p.id, locus: { at: add(scale(u, a), scale(v, at)), dirs: [u] } };
      }
    },
  };
}
