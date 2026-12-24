/**
 * Lines as the line pass's vertices. Trimming happens here, on the CPU and in
 * the line's own space; widths and the head are pixels, laid out by the shader
 * once the camera is known.
 */

import { curveSpan, lengthAtCurve, lengthTable, type CurveSpan, wrapPositive } from '@weasel-js/geom';
import { lerpPoint, transformPoint, type Mat4, type Vec3 } from '@weasel-js/geom/3d';
import type { StrokeTrim } from '@weasel-js/paint';
import { resolveTrim } from '@weasel-js/stroke';
import { HEAD, type HeadShape } from './head';

/** One subpath of a {@link Line3}: points joined by straight segments. */
export interface LineRun3 {
  points: readonly Vec3[];
  /** Whether a closing edge runs from the last point back to the first. */
  closed?: boolean;
}

/** A polyline drawn a fixed number of pixels wide, whatever its depth. */
export interface Line3 {
  /** Subpaths in pen order, which is the order a trim runs. */
  runs: readonly LineRun3[];
  /** Straight (not premultiplied) RGBA, each 0–1. */
  color: readonly [number, number, number, number];
  /** The shaft's width in CSS pixels. Default 4. */
  width?: number;
  /** The head at each open run's end; null for none. Default {@link HEAD}. */
  head?: HeadShape | null;
  /** The stretch drawn, measured in the line's own space. */
  trim?: StrokeTrim;
  /** From the line's own space to the world. Default identity. */
  model?: Mat4;
}

/** A visible stretch of a line: what the pass draws as one shaft and at most one head. */
export interface VisibleRun3 {
  /** In the line's own space. */
  points: Vec3[];
  closed: boolean;
  headed: boolean;
}

/** Floats per vertex; see {@link packLines} for the layout. */
export const LINE_FLOATS = 23;

/** The first of a vertex's four shape floats: half the shaft's width, then the head's `lenRatio`, `maxShare` and
 *  `aspect`. */
export const LINE_SHAPE = 11;
/** The first of a vertex's four color floats, straight RGBA. */
export const LINE_COLOR = 19;
/** The float of a vertex that marks it as the first of its segment, run or line: a sum of the flags below. */
export const LINE_STARTS = 18;
/** Marks the first vertex of a segment's: every vertex up to the next one belongs to that segment. */
export const STARTS_SEGMENT = 1;
/** Marks the first vertex of a run's. */
export const STARTS_RUN = 2;
/** Marks the first vertex of a line's. */
export const STARTS_LINE = 4;
/** The `STARTS_` flags of vertex `v` of `vertices`. */
export const flagsAt = (vertices: Float32Array, v: number): number => vertices[v * LINE_FLOATS + LINE_STARTS]!;

/**
 * The vertex after the last of the run that starts at vertex `first` of `vertices`, as {@link packLines} lays them
 * out: the next run's first. A walk over the runs reads every vertex in memory order this way; one that jumped from
 * start to start would miss the cache at every one.
 */
export function runEndAt(vertices: Float32Array, first: number): number {
  const count = vertices.length / LINE_FLOATS;
  let v = first + 1;
  while (v < count && !(vertices[v * LINE_FLOATS + LINE_STARTS]! & STARTS_RUN)) v++;
  return Math.min(v, count);
}

/** Which point of its segment a vertex sits at. */
export const ROLE_BACK = 0;
export const ROLE_SHAFT_END = 1;
export const ROLE_HEAD_BASE = 2;
export const ROLE_TIP = 3;
/** A vertex of the bevel at a joint: side -1 the incoming segment's outer corner, 0 the joint, 1 the outgoing's. */
export const ROLE_JOIN = 4;

/** `[role, side]` per vertex: two triangles of shaft, then, on every segment of a headed run, the head's one. */
const SHAFT_CORNERS = [
  [ROLE_BACK, -1], [ROLE_BACK, 1], [ROLE_SHAFT_END, 1],
  [ROLE_BACK, -1], [ROLE_SHAFT_END, 1], [ROLE_SHAFT_END, -1],
] as const;
const HEAD_CORNERS = [[ROLE_HEAD_BASE, -1], [ROLE_HEAD_BASE, 1], [ROLE_TIP, 0]] as const;
/** The bevel at a joint, which the pass draws only where the miter is let go. */
const JOIN_CORNERS = [[ROLE_JOIN, -1], [ROLE_JOIN, 0], [ROLE_JOIN, 1]] as const;

const flat = (points: readonly Vec3[]): number[] => points.flatMap((p) => [p.x, p.y, p.z]);
const dist = (a: Vec3, b: Vec3): number => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

/**
 * The stretches of `line` its trim leaves, one per subpath the trim reaches.
 * A closed subpath the trim covers whole stays closed; one it cuts is open and,
 * as a closed subpath takes no marker, carries no head.
 */
export function visibleRuns(line: Line3): VisibleRun3[] {
  // Every subpath goes in, drawable or not, so a trim's subpath positions count them as authored.
  const { runs } = line;
  if (!runs.some((r) => r.points.length >= 2)) return [];
  const table = lengthTable(runs.map((r) => ({ points: flat(r.points), closed: !!r.closed })), 3);
  const span = resolveTrim(table, line.trim);
  const cut = span && curveSpan(table, span);
  if (!cut) return [];
  const out: VisibleRun3[] = [];
  for (let r = cut.from.run; r <= cut.to.run; r++) {
    if (runs[r].points.length < 2) continue;
    const whole = (r !== cut.from.run || lengthAtCurve(table, cut.from) <= table.runStart[r])
      && (r !== cut.to.run || lengthAtCurve(table, cut.to) >= table.runStart[r + 1]);
    const run = windowRun(runs[r], r, cut, whole);
    if (run) out.push({ ...run, headed: !run.closed && !runs[r].closed && line.head !== null });
  }
  return out;
}

/** `points` less each point that repeats the one before it, and for a closed run, a last that repeats the first. */
function distinct(points: readonly Vec3[], closed: boolean): Vec3[] {
  const kept = points.filter((p, i) => i === 0 || dist(points[i - 1], p) > 0);
  while (closed && kept.length > 1 && dist(kept[kept.length - 1], kept[0]) === 0) kept.pop();
  return kept;
}

/** The stretch of `run` that `cut` keeps; `whole` when the cut covers all of its length. */
function windowRun(
  run: LineRun3, r: number, cut: CurveSpan, whole: boolean,
): { points: Vec3[]; closed: boolean } | null {
  const pts = run.points;
  if (run.closed && whole) {
    const kept = distinct(pts, true);
    return kept.length >= 2 ? { points: kept, closed: true } : null;
  }
  const n = pts.length;
  const segments = run.closed ? n : n - 1;
  const at = (i: number) => pts[i % n];
  const from = r === cut.from.run ? cut.from : { segment: 0, t: 0 };
  const to = r === cut.to.run ? cut.to : { segment: segments - 1, t: 1 };
  const out: Vec3[] = [lerpPoint(at(from.segment), at(from.segment + 1), from.t)];
  for (let k = from.segment + 1; k <= to.segment; k++) out.push(at(k));
  out.push(lerpPoint(at(to.segment), at(to.segment + 1), to.t));
  const kept = distinct(out, false);
  return kept.length >= 2 ? { points: kept, closed: false } : null;
}

/**
 * `lines` as the line pass draws them: six vertices a segment, three more on
 * each segment of a headed run for the head, which the segment holding the
 * head's base draws, and three after each segment that meets another for the
 * bevel there, `LINE_FLOATS` floats each, laid out as
 *
 * | floats | holds |
 * |---|---|
 * | 0–2, 3–5 | the segment's two ends, in the world less `origin` |
 * | 6–8 | the point past this vertex's own end, so the shaft can miter; for a bevel, the point after the joint |
 * | 9, 10 | role and side |
 * | 11–14 | half the shaft's width in pixels, then the head's `lenRatio`, `maxShare` and `aspect` (`lenRatio` 0: no head) |
 * | 15–17 | the run's tip |
 * | 18 | whether the vertex starts its segment, its run, or its line ({@link LINE_STARTS}) |
 * | 19–22 | straight RGBA |
 *
 * Every position (the ends, the neighbor and the tip) is
 * the world point less `origin`, subtracted in doubles before the float32
 * write, and the pass draws them under a `cameraFrame` relative to the same
 * origin. Near the eye a float32 holds a point to a fraction of a millimeter
 * however far both are from the world's origin, where it holds an absolute one
 * at Earth's radius in half-meter steps. Default origin: the world's, for a
 * view-projection that takes world points.
 */
export function packLines(lines: readonly Line3[], origin: Vec3 = { x: 0, y: 0, z: 0 }): Float32Array {
  const { x: ox, y: oy, z: oz } = origin;
  const runs: PlacedRun[] = [];
  let vertices = 0;
  for (const line of lines) {
    const shaftHalf = (line.width ?? 4) / 2;
    const head = line.head === undefined ? HEAD : line.head;
    const model = line.model;
    const placed = (p: Vec3): Vec3 => {
      const w = model ? transformPoint(model, p) : p;
      return { x: w.x - ox, y: w.y - oy, z: w.z - oz };
    };
    let firstRun = true;
    for (const run of visibleRuns(line)) {
      const headed = run.headed ? head : null;
      const segments = run.closed ? run.points.length : run.points.length - 1;
      const joints = run.closed ? segments : segments - 1;
      vertices += segments * (SHAFT_CORNERS.length + (headed ? HEAD_CORNERS.length : 0))
        + joints * JOIN_CORNERS.length;
      runs.push({ run, placed: run.points.map(placed), shaftHalf, head: headed, color: line.color, first: firstRun });
      firstRun = false;
    }
  }
  const out = new Float32Array(vertices * LINE_FLOATS);
  let at = 0;
  for (const r of runs) at = packRun(out, at, r);
  return out;
}

interface PlacedRun {
  run: VisibleRun3;
  placed: readonly Vec3[];
  shaftHalf: number;
  head: HeadShape | null;
  color: Line3['color'];
  /** Whether it is its line's first. */
  first: boolean;
}

/** Writes `r`'s vertices into `out` from float `k`; returns where the next run starts. */
function packRun(out: Float32Array, k: number, { run, placed, shaftHalf, head, color, first }: PlacedRun): number {
  const n = placed.length;
  const segments = run.closed ? n : n - 1;
  const at = (i: number) => placed[wrapPositive(i, n)];
  const apex = at(segments);
  const [lenRatio, maxShare, aspect] = head ? [head.lenRatio, head.maxShare, head.aspect] : [0, 0, 0];
  const [r, g, bl, alpha] = color;
  let starts = STARTS_RUN | (first ? STARTS_LINE : 0);
  const put = (a: Vec3, b: Vec3, adj: Vec3, role: number, side: number) => {
    out[k++] = a.x; out[k++] = a.y; out[k++] = a.z;
    out[k++] = b.x; out[k++] = b.y; out[k++] = b.z;
    out[k++] = adj.x; out[k++] = adj.y; out[k++] = adj.z;
    out[k++] = role; out[k++] = side;
    out[k++] = shaftHalf; out[k++] = lenRatio; out[k++] = maxShare; out[k++] = aspect;
    out[k++] = apex.x; out[k++] = apex.y; out[k++] = apex.z;
    out[k++] = starts;
    out[k++] = r; out[k++] = g; out[k++] = bl; out[k++] = alpha;
    starts = 0;
  };
  const corners = head ? [...SHAFT_CORNERS, ...HEAD_CORNERS] : SHAFT_CORNERS;
  for (let i = 0; i < segments; i++) {
    const a = at(i);
    const b = at(i + 1);
    const meets = run.closed || i + 2 <= n - 1;
    starts |= STARTS_SEGMENT;
    // A free end has no neighbor; pointing at itself, it keeps its own perpendicular.
    const before = run.closed || i > 0 ? at(i - 1) : a;
    const after = meets ? at(i + 2) : b;
    for (const [role, side] of corners) {
      put(a, b, role === ROLE_BACK ? before : role === ROLE_SHAFT_END ? after : b, role, side);
    }
    // The bevel at b carries the segment coming into it, so it is cut under the head where that segment's end is.
    if (meets) for (const [role, side] of JOIN_CORNERS) put(a, b, after, role, side);
  }
  return k;
}
