/**
 * Where connectors cross, as the hops the upper one of each pair makes over
 * the lower. Arithmetic on polylines: nothing here reads a scene.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { rectBetween, lerp } from '@weasel-js/geom';
import { SpatialHash } from '../avoid/hash';
import { straightRuns } from './draw';
import type { EdgeHop } from './types';

interface Segment {
  edge: string;
  rank: number;
  a: Vec2;
  b: Vec2;
  /** The route's vertex after `b`, where `b` is a bend. */
  next: Vec2 | undefined;
}

/** One crossing on a hopping segment, `t` world units along it. */
interface Crossing {
  t: number;
  over: string;
}

const EPS = 1e-9;

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** `a`–`b`'s bounds, grown past what rounding can move a vertex off the line it touches. */
const boxOf = (a: Vec2, b: Vec2) => rectBetween(Math.min(a.x, b.x) - EPS, Math.min(a.y, b.y) - EPS, Math.max(a.x, b.x) + EPS, Math.max(a.y, b.y) + EPS);

/** Which side of the line through `p` the point `v` is on: 1, -1, or 0 on it. */
function sideOf(p: Segment, v: Vec2): number {
  const rx = p.b.x - p.a.x;
  const ry = p.b.y - p.a.y;
  const cross = rx * (v.y - p.a.y) - ry * (v.x - p.a.x);
  return Math.abs(cross) <= EPS * (rx * rx + ry * ry) ? 0 : Math.sign(cross);
}

/** Where `q`'s route passes from one side of `p` to the other on `q`, as the
 *  fraction along `p`: inside `q`, or at a bend `q` ends on. Null for a touch
 *  or an overlap, at an end of the route, or off `p`. The segment after a bend
 *  leaves it to the one before. */
function passesThrough(p: Segment, q: Segment): number | null {
  const from = sideOf(p, q.a);
  const to = sideOf(p, q.b);
  const atBend = to === 0;
  const beyond = atBend && q.next !== undefined ? sideOf(p, q.next) : to;
  if (from * beyond !== -1) return null;
  const rx = p.b.x - p.a.x;
  const ry = p.b.y - p.a.y;
  const sx = q.b.x - q.a.x;
  const sy = q.b.y - q.a.y;
  const t = atBend
    ? ((q.b.x - p.a.x) * rx + (q.b.y - p.a.y) * ry) / (rx * rx + ry * ry)
    : ((q.a.x - p.a.x) * sy - (q.a.y - p.a.y) * sx) / (rx * sy - ry * sx);
  return t > EPS && t < 1 - EPS ? t : null;
}

const far = (p: Vec2, ends: readonly Vec2[], d: number): boolean => ends.every((e) => Math.hypot(p.x - e.x, p.y - e.y) >= d);

/** The hops along one segment of radius `r`, nearer ones merged. */
function mergeAlong(seg: Segment, found: Crossing[], r: number): EdgeHop[] {
  found.sort((m, n) => m.t - n.t);
  const len = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
  const out: EdgeHop[] = [];
  let run: { from: number; to: number; over: string[] } | null = null;
  const flush = () => {
    if (run === null) return;
    const mid = (run.from + run.to) / 2 / len;
    out.push({
      at: { x: round(lerp(seg.a.x, seg.b.x, mid)), y: round(lerp(seg.a.y, seg.b.y, mid)) },
      over: run.over,
      r: round((run.to - run.from) / 2 + r),
    });
  };
  for (const c of found) {
    if (run !== null && c.t - run.to < 2 * r) {
      run.to = c.t;
      if (!run.over.includes(c.over)) run.over.push(c.over);
      continue;
    }
    flush();
    run = { from: c.t, to: c.t, over: [c.over] };
  }
  flush();
  return out;
}

/**
 * The hops each connector makes where it crosses one drawn before it.
 *
 * `polylines` holds each connector's route by id; `order` is render order, and
 * of two crossing connectors the later one hops. A crossing is where the
 * other connector passes from one side to the other, at a bend of its own
 * included: a touch and a collinear overlap are not, nor is a crossing within
 * `2r` of either connector's ends, nor one within `r` of a bend of the
 * hopping connector (a vertex it runs straight through is none), where its
 * half circle would not fit. Hops on one segment closer than `2r` merge into
 * one longer hop.
 *
 * Answers every connector of `order` that `only` holds (default: all of
 * them), with no hops as an empty list. An id of `only` that `order` lacks
 * gets no entry.
 */
export function edgeHops(
  polylines: ReadonlyMap<string, readonly Vec2[]>,
  order: readonly string[],
  r: number,
  only?: ReadonlySet<string>,
): Map<string, EdgeHop[]> {
  const hash = new SpatialHash<Segment>();
  const segments = new Map<string, Segment[]>();
  order.forEach((edge, rank) => {
    const route = polylines.get(edge);
    if (route === undefined) return;
    const points = straightRuns(route);
    const list: Segment[] = [];
    for (let i = 1; i < points.length; i++) {
      const seg = { edge, rank, a: points[i - 1]!, b: points[i]!, next: points[i + 1] };
      list.push(seg);
      hash.insert(seg, boxOf(seg.a, seg.b));
    }
    segments.set(edge, list);
  });
  const endsOf = (edge: string): Vec2[] => {
    const p = polylines.get(edge)!;
    return [p[0]!, p[p.length - 1]!];
  };

  const out = new Map<string, EdgeHop[]>();
  const near: Segment[] = [];
  for (const edge of order) {
    if (only !== undefined && !only.has(edge)) continue;
    const hops: EdgeHop[] = [];
    const ends = segments.has(edge) ? endsOf(edge) : [];
    for (const seg of segments.get(edge) ?? []) {
      const len = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
      const found: Crossing[] = [];
      near.length = 0;
      for (const other of hash.query(boxOf(seg.a, seg.b), near)) {
        if (other.rank >= seg.rank) continue;
        const f = passesThrough(seg, other);
        if (f === null) continue;
        const t = f * len;
        const at = { x: lerp(seg.a.x, seg.b.x, f), y: lerp(seg.a.y, seg.b.y, f) };
        if (t < r || len - t < r || !far(at, ends, 2 * r) || !far(at, endsOf(other.edge), 2 * r)) continue;
        found.push({ t, over: other.edge });
      }
      if (found.length > 0) hops.push(...mergeAlong(seg, found, r));
    }
    out.set(edge, hops);
  }
  return out;
}
