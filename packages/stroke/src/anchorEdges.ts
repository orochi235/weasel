/**
 * Where a stroke's outline crosses each anchor's normal, joins included: what an editor that marks the width at an
 * anchor draws and hit-tests.
 */
import { lerp, type Path, type Point } from '@weasel-js/geom';
import { resolveScreenLength, type HalfWidths, type Stroke } from '@weasel-js/paint';
import type { Polyline } from '@weasel-js/geom/tessellate';
import { alignedFill, type AlignedFill } from './alignedFill';
import { cornerOf, drawnRuns, flatOutline, type StrokeEdgeOptions } from './strokeEdge';
import { expandPolyline, type RibbonOut, type RibbonStyle } from './tessellate/expandPolyline';
import { makeSeg, type Seg } from './tessellate/ribbon';
import { cornerResolved, ribbonStyle, widthHasInk } from './tessellate/stroke';

/** An anchor of a path, and its unit normal toward a stroke's right edge. */
export interface AnchorNormal {
  at: Point;
  normal: Point;
}

/** A flattened run as the ribbon is built along it, twice as wide for an aligned stroke, which is then cut to
 *  `fill`. */
interface Run {
  pl: Polyline;
  /** Point `i`'s distance to the edge on the normal's side (`sign` 1) or the other. */
  edge(i: number, sign: 1 | -1): number;
  fill: AlignedFill | null;
}

/** A place on a run: `f` of the way along the chord from point `i`. */
interface Place { run: Run; i: number; f: number }

/**
 * How far from each of `anchors` the outline of `stroke`, drawn along `path`, crosses its normal: `right` along the
 * normal and `left` against it. Per-vertex widths, the nib, alignment, and the join drawn there are applied, so a
 * mitered corner reaches its tip, and an inner or outer stroke's side is 0 where it is bare and ends where the fill
 * cuts it. `anchors` lists the path's anchors as `vertexWidths` numbers them, with null for one
 * not asked about. An anchor whose corner is cut is measured to the ink of the cut, so one of its distances is
 * negative where that ink lies all to one side of it. Null where the stroke draws nothing at the anchor: trimmed away,
 * on a subpath of no length, or an aligned stroke inking neither side. Dashes, caps, and markers are not considered.
 */
export function strokeEdgesAtAnchors(
  path: Path, stroke: Stroke, anchors: readonly (AnchorNormal | null)[], opts: StrokeEdgeOptions = {},
): (HalfWidths | null)[] {
  const width = resolveScreenLength(stroke.width ?? 1, opts.scale ?? 1);
  if (!widthHasInk(width)) return anchors.map(() => null);
  const { path: outline, vertexWidths, sources } = cornerResolved(path, stroke.vertexWidths);
  const align = stroke.align ?? 'center';
  const k = align === 'center' ? 1 : 2;
  const style: RibbonStyle = { ...ribbonStyle(stroke), width: width * k, cap: 'butt', meet: false };
  const whole = flatOutline(outline, stroke, vertexWidths, width, opts.flattenTolerance);
  const fill = align === 'center' ? null : alignedFill(path, whole, align === 'inner');
  const runs = drawnRuns(path, whole, stroke).map((pl): Run => {
    const { widths, offsets } = pl;
    return { pl, fill, edge: (i, sign) => k * ((widths ? widths[i] : width) / 2 + sign * (offsets ? offsets[i] : 0)) };
  });
  const drawn = placesOf(runs, sources);
  const o = (path.kind === 'polygon' && path.origin) || { x: 0, y: 0 };
  return anchors.map((anchor, i) => {
    if (!anchor) return null;
    const at = { x: anchor.at.x - o.x, y: anchor.at.y - o.y };
    const cut = drawn.cuts.get(i);
    if (cut) {
      const crossing = crossingOf(cut, at, anchor.normal);
      return crossing && edgesAt(crossing.place, anchor.normal, style, crossing.t);
    }
    const place = drawn.anchors.get(i);
    return place ? edgesAt(place, anchor.normal, style, 0) : null;
  });
}

/** How near an anchor a trimmed run's end has to be, as a fraction of its segment, to be at it. */
const AT_ANCHOR = 1e-6;

/** Where `runs` draw each anchor of the authored path, and the chords of each cut corner, by its anchor. */
function placesOf(runs: readonly Run[], sources: Uint32Array | null): { anchors: Map<number, Place>; cuts: Map<number, Place[]> } {
  const anchors = new Map<number, Place>();
  const cuts = new Map<number, Place[]>();
  const add = (outlineAnchor: number, place: Place) => {
    const id = sources ? sources[outlineAnchor] : outlineAnchor;
    if (!anchors.has(id)) anchors.set(id, place);
  };
  for (const run of runs) {
    const { anchorA: A, anchorB: B, anchorT: T, closed, closeAnchor, closeAnchors } = run.pl;
    const n = run.pl.points.length / 2;
    for (let i = 0; i < n; i++) {
      const place = { run, i, f: 0 };
      const a = A?.[i] ?? i, b = B?.[i] ?? i, t = T?.[i] ?? 0;
      if (a === b || t <= AT_ANCHOR) add(a, place);
      else if (t >= 1 - AT_ANCHOR) add(b, place);
      const corner = sources && (closed || i < n - 1) ? cornerOf(run.pl, sources, i, (i + 1) % n) : undefined;
      if (corner === undefined) continue;
      const chords = cuts.get(corner);
      if (chords) chords.push(place);
      else cuts.set(corner, [place]);
    }
    // Anchors a closed run dropped for repeating its first point.
    for (const id of closeAnchors ?? (closeAnchor === undefined ? [] : [closeAnchor])) add(id, { run, i: 0, f: 0 });
  }
  return { anchors, cuts };
}

/** Where the line through `at` along `normal` crosses `chords` nearest `at`, and how far along the normal. */
function crossingOf(chords: readonly Place[], at: Point, normal: Point): { place: Place; t: number } | null {
  let best: { place: Place; t: number } | null = null;
  for (const { run, i } of chords) {
    const P = run.pl.points;
    const j = (i + 1) % (P.length / 2);
    const ax = P[i * 2] - at.x, ay = P[i * 2 + 1] - at.y;
    const bx = P[j * 2] - at.x, by = P[j * 2 + 1] - at.y;
    const da = ax * normal.y - ay * normal.x, db = bx * normal.y - by * normal.x;
    if (da === db || da * db > 0) continue;
    const f = da / (da - db);
    const t = lerp(ax, bx, f) * normal.x + lerp(ay, by, f) * normal.y;
    if (!best || Math.abs(t) < Math.abs(best.t)) best = { place: { run, i, f }, t };
  }
  return best;
}

/** The outline's distances from the point `along` back along `normal` from `place`. */
function edgesAt(place: Place, normal: Point, style: RibbonStyle, along: number): HalfWidths | null {
  const inked = inkedSides(place, normal);
  if (!inked.left && !inked.right) return null;
  const into = chordsFrom(place, -1), outOf = chordsFrom(place, 1);
  let right: number, left: number;
  if (into.length > 0 && outOf.length > 0) {
    const join = joinTriangles(into[0], outOf[0], style);
    const from = { x: into[0].bx, y: into[0].by };
    const reach = (dir: Point) => Math.max(
      ...join.map((tri) => crossed(tri, from, dir)?.[1] ?? 0), inkAlong(into, -1, from, dir), inkAlong(outOf, 1, from, dir),
    );
    right = reach(normal);
    left = reach({ x: -normal.x, y: -normal.y });
  } else if (into.length > 0) {
    ({ posB: right, negB: left } = into[0]);
  } else if (outOf.length > 0) {
    ({ posA: right, negA: left } = outOf[0]);
  } else {
    return null;
  }
  const { fill, pl: { points: P } } = place.run;
  // An aligned stroke's doubled ribbon is cut to the fill, which can end it short of its reach.
  const n = P.length / 2, k = (place.i + 1) % n;
  const x = lerp(P[place.i * 2], P[k * 2], place.f), y = lerp(P[place.i * 2 + 1], P[k * 2 + 1], place.f);
  const cut = (inks: boolean, reach: number, dir: Point) => (!inks ? 0 : fill ? Math.min(reach, fill.reach(x, y, dir.x, dir.y)) : reach);
  return {
    left: cut(inked.left, left, { x: -normal.x, y: -normal.y }) - along,
    right: cut(inked.right, right, normal) + along,
  };
}

/** Which sides of the path the run inks at `place`, read on the chord it lies on: both for a centered stroke. `right`
 *  is the side `normal` points to. */
function inkedSides({ run, i, f }: Place, normal: Point): { left: boolean; right: boolean } {
  const { fill, pl } = run;
  if (!fill) return { left: true, right: true };
  const P = pl.points, n = P.length / 2;
  // An open run's last point is read on the chord that ends there.
  const [a, b, g] = pl.closed || i < n - 1 ? [i, (i + 1) % n, f] : [i - 1, i, 1];
  if (a < 0) return { left: false, right: false };
  const ax = P[a * 2], ay = P[a * 2 + 1], bx = P[b * 2], by = P[b * 2 + 1];
  return {
    right: fill.inks(ax, ay, bx, by, g, normal.x, normal.y),
    left: fill.inks(ax, ay, bx, by, g, -normal.x, -normal.y),
  };
}

/** The chords of some length from `place` to the next anchor on (`step` 1) or back (−1), nearest first, each running
 *  the way the path does. */
function chordsFrom({ run, i, f }: Place, step: 1 | -1): Seg[] {
  const { points: P, closed, anchorA: A, anchorB: B } = run.pl;
  const n = P.length / 2;
  const sample = (p: number) => ({ x: P[p * 2], y: P[p * 2 + 1], pos: run.edge(p, 1), neg: run.edge(p, -1) });
  let near = sample(i);
  if (f > 0) {
    const next = sample((i + 1) % n);
    near = { x: lerp(near.x, next.x, f), y: lerp(near.y, next.y, f), pos: lerp(near.pos, next.pos, f), neg: lerp(near.neg, next.neg, f) };
  }
  const out: Seg[] = [];
  let p = step < 0 && f > 0 ? i + 1 : i;
  for (let left = n; left > 0; left--) {
    p += step;
    if (!closed && (p < 0 || p >= n)) break;
    p = (p + n) % n;
    const far = sample(p);
    const [a, b] = step > 0 ? [near, far] : [far, near];
    const seg = makeSeg(a.x, a.y, b.x, b.y, a.pos, a.neg, b.pos, b.neg);
    if (seg) out.push(seg);
    near = far;
    if (out.length > 0 && (!A || !B || A[p] === B[p])) break;
  }
  return out;
}

/** The triangles the ribbon draws for chords `a` and `b` and the join between them. */
function joinTriangles(a: Seg, b: Seg, style: RibbonStyle): Point[][] {
  const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [] };
  const pairs = [[a.posA, a.negA], [a.posB, a.negB], [b.posA, b.negA], [b.posB, b.negB]];
  expandPolyline({
    points: [a.ax, a.ay, a.bx, a.by, b.ax, b.ay, b.bx, b.by],
    closed: false,
    widths: Float32Array.from(pairs, ([pos, neg]) => pos + neg),
    offsets: Float32Array.from(pairs, ([pos, neg]) => (pos - neg) / 2),
  }, style, out);
  const at = (v: number) => ({ x: out.verts[v * 2], y: out.verts[v * 2 + 1] });
  return Array.from({ length: out.idx.length / 3 }, (_, t) => [0, 1, 2].map((c) => at(out.idx[t * 3 + c])));
}

/** How far a ray along `dir` from `from`, where `chords` start, runs before it leaves their ink. It follows the ink
 *  from each chord into the next, so a curve that comes back across the ray later adds nothing. */
function inkAlong(chords: readonly Seg[], step: 1 | -1, from: Point, dir: Point): number {
  let reached = 0;
  const extend = (shape: readonly Point[]): boolean => {
    const span = crossed(shape, from, dir);
    if (!span || span[0] > reached || span[1] <= reached) return false;
    reached = span[1];
    return true;
  };
  let last: Seg | null = null;
  for (const seg of chords) {
    if (last) {
      // The wedge outside the turn between two chords.
      const [a, b] = step > 0 ? [last, seg] : [seg, last];
      for (const sign of [1, -1]) {
        const ea = sign > 0 ? a.posB : -a.negB, eb = sign > 0 ? b.posA : -b.negA;
        extend([
          { x: b.ax, y: b.ay }, { x: a.bx + a.nxUnit * ea, y: a.by + a.nyUnit * ea }, { x: b.ax + b.nxUnit * eb, y: b.ay + b.nyUnit * eb },
        ]);
      }
    }
    const { ax, ay, bx, by, nxUnit: nx, nyUnit: ny, posA, negA, posB, negB } = seg;
    if (!extend([
      { x: ax + nx * posA, y: ay + ny * posA }, { x: bx + nx * posB, y: by + ny * posB },
      { x: bx - nx * negB, y: by - ny * negB }, { x: ax - nx * negA, y: ay - ny * negA },
    ])) break;
    last = seg;
  }
  return reached;
}

/** The stretch of the ray from `from` along unit `dir` inside convex `shape`, or null when it misses. */
function crossed(shape: readonly Point[], from: Point, dir: Point): [number, number] | null {
  const n = shape.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const p = shape[i], q = shape[(i + 1) % n];
    area += (p.x - from.x) * (q.y - from.y) - (p.y - from.y) * (q.x - from.x);
  }
  if (area === 0) return null;
  // The ray starts on the edge two shapes share, and may run along it: rounding must not put it outside both.
  const slack = 1e-9 * Math.max(1, Math.abs(from.x), Math.abs(from.y), Math.sqrt(Math.abs(area)));
  let enter = 0, leave = Infinity;
  for (let i = 0; i < n; i++) {
    const p = shape[i], q = shape[(i + 1) % n];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (len === 0) continue;
    const mx = (-(q.y - p.y) / len) * Math.sign(area), my = ((q.x - p.x) / len) * Math.sign(area);
    const inside = (from.x - p.x) * mx + (from.y - p.y) * my;
    const rate = dir.x * mx + dir.y * my;
    if (Math.abs(rate) < 1e-9) {
      if (inside < -slack) return null;
    } else if (rate > 0) {
      enter = Math.max(enter, (-slack - inside) / rate);
    } else {
      leave = Math.min(leave, Math.max(0, inside) / -rate);
    }
  }
  return leave > enter ? [enter, leave] : null;
}
