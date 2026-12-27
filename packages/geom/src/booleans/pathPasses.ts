/** Where one path passes through another: from one side of it to the other, not a touch, and once for a stretch they
 *  share. Judged on the paths as drawn, before anything is cut. */

import type { Path } from '../path';
import type { Point } from '../paths/cubicMath';
import { pathCrossings, type PathStop } from '../intersect/pathCrossings';
import { derivSeg, evalSeg, nearestOnSeg, type Seg, type Station } from './contourSegments';
import { parseSubpaths, type Subpath } from './contours';

/** Two places this share of their coordinates apart are one, whichever curves they were computed on. */
const ONE_PLACE = 4e-12;
/** Halvings of the way to the next contact a branch is looked along, nearest the contact first. */
const LOOKS = 40;
/** Two stations this near along a path are one. */
export const SAME_AT = 1e-9;

/** Where two subpaths meet: how far along each, in segments, and the point. */
export interface Contact {
  a: number;
  b: number;
  pt: Point;
}

/** Which side of the other subpath a branch leaves a contact on (+1 its left, -1 its right, 0 straight off its end),
 *  or that it runs along it to the next contact. */
type Branch = -1 | 0 | 1 | 'along';

/** For each path, the stations another path passes through it at, by subpath as `parseSubpaths` numbers them, unsorted.
 *  Both paths of a crossing have the same point for it, and so do all the paths of one several share. */
export function passStations(paths: readonly Path[]): Map<number, Station[]>[] {
  const subs = paths.map((p) => new Map(parseSubpaths(p, false).map((s) => [s.index, s])));
  const pairs = new Map<string, { a: PathStop; b: PathStop; contacts: Contact[] }>();
  const joined = joinPlaces(pathCrossings(paths, { self: false }));
  for (const { a, b, pt } of joined) {
    const key = `${a.path},${a.sub},${b.path},${b.sub}`;
    let pair = pairs.get(key);
    if (!pair) pairs.set(key, pair = { a, b, contacts: [] });
    pair.contacts.push({ a: a.index + a.t, b: b.index + b.t, pt });
  }
  const out = paths.map(() => new Map<number, Station[]>());
  const cut = ({ path, sub }: PathStop, at: number, pt: Point) => {
    const { segs, closed } = subs[path]!.get(sub)!;
    if (atOpenEnd(segs, closed, at)) return;
    const seg = Math.min(Math.floor(at), segs.length - 1);
    const stations = out[path]!.get(sub) ?? [];
    stations.push({ seg, t: at - seg, pt });
    out[path]!.set(sub, stations);
  };
  for (const { a, b, contacts } of pairs.values()) {
    const sa = subs[a.path]!.get(a.sub)!, sb = subs[b.path]!.get(b.sub)!;
    for (const { to, before, after } of passes(sa, sb, contacts)) {
      if (before === after) continue;
      cut(a, to.a, to.pt);
      cut(b, to.b, to.pt);
    }
    // Where the first path ends on the second it never leaves it again, so only the second's own way past says.
    const swapped = contacts.map(({ a: x, b: y, pt }) => ({ a: y, b: x, pt }));
    for (const { from, to, before, after } of passes(sb, sa, swapped)) {
      if (before === after) continue;
      if (atOpenEnd(sa.segs, sa.closed, from.b) || atOpenEnd(sa.segs, sa.closed, to.b)) cut(b, to.a, to.pt);
    }
  }
  return out;
}

const atOpenEnd = (segs: readonly Seg[], closed: boolean, at: number): boolean =>
  !closed && (at <= SAME_AT || at >= segs.length - SAME_AT);

/** `crossings`, those at one place given one point. */
function joinPlaces(crossings: ReturnType<typeof pathCrossings>): { a: PathStop; b: PathStop; pt: Point }[] {
  const out = crossings.map(({ a, b, x, y }) => ({ a, b, pt: { x, y } }));
  const byX = [...out].sort((p, q) => p.pt.x - q.pt.x);
  for (let i = 1; i < byX.length; i++) {
    const { pt } = byX[i]!;
    const near = placeSlack(pt);
    for (let j = i - 1; j >= 0 && pt.x - byX[j]!.pt.x <= near; j--) {
      if (Math.abs(pt.y - byX[j]!.pt.y) > near) continue;
      byX[i]!.pt = byX[j]!.pt;
      break;
    }
  }
  return out;
}

const placeSlack = (p: Point): number => ONE_PLACE * Math.max(Math.abs(p.x), Math.abs(p.y));

/** One path meeting another: the contact it reaches it at and the one it leaves it at, the same but where they share a
 *  stretch, and the side of it that it comes from and goes to. */
export interface Pass {
  from: Contact;
  to: Contact;
  before: -1 | 1;
  after: -1 | 1;
}

/** Each time `one` meets `other`, passing through it or only touching. `contacts` are placed on `one` by `a` and on
 *  `other` by `b`. */
export function passes(one: Subpath, other: Subpath, contacts: readonly Contact[]): Pass[] {
  const n = one.segs.length;
  /** The contacts by where they are on `one`, in order along it. */
  const places: Contact[][] = [];
  for (const c of [...contacts].sort((p, q) => p.a - q.a)) {
    const last = places[places.length - 1];
    if (last && c.a - last[0]!.a <= SAME_AT) last.push(c);
    else places.push([c]);
  }
  const branch = (i: number, c: Contact, dir: 1 | -1): Branch | null => {
    const next = i + dir;
    const to = places[next]?.[0]!.a ?? (one.closed ? places[next < 0 ? places.length - 1 : 0]![0]!.a + dir * n : dir > 0 ? n : 0);
    const way = Math.abs(to - c.a);
    if (way <= SAME_AT) return null;
    const look = (k: number) => sideOf(other, c.b, pointAt(one, c.a + dir * way * 0.5 ** k));
    // The two meet nowhere on the way, so where they are together at the middle they are together throughout.
    if (look(1) === null) return 'along';
    for (let k = LOOKS; k > 0; k--) {
      const side = look(k);
      if (side !== null) return side;
    }
    return null;
  };
  const out: Pass[] = [];
  for (const [at, here] of places.entries()) {
    for (const to of here) {
      const after = branch(at, to, 1);
      if (!isSide(after)) continue;
      let from: Contact | undefined = to;
      let before = branch(at, to, -1);
      for (let i = at, left = places.length; before === 'along' && left > 0; left--) {
        i = i > 0 ? i - 1 : one.closed ? places.length - 1 : -1;
        from = places[i]?.find((c) => branch(i, c, 1) === 'along');
        before = from ? branch(i, from, -1) : null;
      }
      if (from && isSide(before)) out.push({ from, to, before, after });
    }
  }
  return out;
}

const isSide = (b: Branch | null): b is -1 | 1 => b === 1 || b === -1;

function pointAt({ segs, closed }: Subpath, at: number): Point {
  const n = segs.length;
  const u = closed ? ((at % n) + n) % n : Math.min(n, Math.max(0, at));
  const seg = Math.min(Math.floor(u), n - 1);
  return evalSeg(segs[seg]!, u - seg);
}

/** The side of `sub` that `p` lies on, where it passes `at`, or null for a point on it. Only the segment there counts,
 *  and past its end the next: the rest may run back over it. */
function sideOf({ segs, closed }: Subpath, at: number, p: Point): -1 | 0 | 1 | null {
  const n = segs.length;
  const mid = Math.min(Math.floor(at), n - 1);
  const wrap = (i: number): number => (closed ? (i + n) % n : i);
  const near = [{ i: mid, on: nearestOnSeg(segs[mid]!, p) }];
  const beside = wrap(near[0]!.on.t <= SAME_AT ? mid - 1 : near[0]!.on.t >= 1 - SAME_AT ? mid + 1 : mid);
  if (beside !== mid && segs[beside]) near.push({ i: beside, on: nearestOnSeg(segs[beside]!, p) });
  const least = Math.min(...near.map(({ on }) => on.distance));
  const slack = placeSlack(p);
  if (least <= slack) return null;
  let side: -1 | 0 | 1 | null = null;
  for (const { i, on } of near) {
    if (on.distance > least + slack) continue;
    const t = on.t <= SAME_AT ? 0 : on.t >= 1 - SAME_AT ? 1 : on.t;
    const before = t === 0 ? heading(segs[wrap(i - 1)], 1, -1) : null;
    const after = t === 1 ? heading(segs[wrap(i + 1)], 0, 1) : null;
    // From the corner itself, not the place beside it: both its sides are asked.
    const q = evalSeg(segs[i]!, before || after ? t : on.t);
    const v = { x: p.x - q.x, y: p.y - q.y };
    const own = heading(segs[i]!, t, t > 0 ? -1 : 1)!;
    const here = before ? sideOfCorner(before, own, v) : after ? sideOfCorner(own, after, v) : leftOf(own, v);
    // Beside a stretch run out and back, both sides are one.
    if (side !== null && side !== here) return -1;
    side = here;
  }
  return side;
}

const leftOf = (d: Point, v: Point): -1 | 0 | 1 => {
  const across = d.x * v.y - d.y * v.x;
  return Math.abs(across) <= 1e-12 * Math.hypot(v.x, v.y) ? 0 : across > 0 ? 1 : -1;
};

/** The side of a corner, reached along the unit direction `d0` and left along `d1`, that `v` from it lies on. */
function sideOfCorner(d0: Point, d1: Point, v: Point): -1 | 1 {
  const turn = leftOf(d0, d1);
  // Turned straight back, a corner has one side.
  if (turn === 0 && d0.x * d1.x + d0.y * d1.y < 0) return -1;
  const s0 = leftOf(d0, v), s1 = leftOf(d1, v);
  return (turn > 0 ? s0 > 0 && s1 > 0 : s0 > 0 || s1 > 0) ? 1 : -1;
}

/** The unit direction `seg` runs in where it reaches `t` (`dir` -1) or leaves it, or null for no segment. */
export function heading(seg: Seg | undefined, t: number, dir: 1 | -1): Point | null {
  if (!seg) return null;
  let d = derivSeg(seg, t);
  let most = 0;
  for (let i = 1; i < seg.length; i++) most = Math.max(most, Math.hypot(seg[i]!.x - seg[i - 1]!.x, seg[i]!.y - seg[i - 1]!.y));
  if (Math.hypot(d.x, d.y) <= 1e-6 * most) {
    // A handle on its anchor, or a cusp: the chord to a place just beside it.
    const p = evalSeg(seg, t), q = evalSeg(seg, Math.min(1, Math.max(0, t + dir * 1e-4)));
    d = { x: (q.x - p.x) * dir, y: (q.y - p.y) * dir };
  }
  const len = Math.hypot(d.x, d.y) || 1;
  return { x: d.x / len, y: d.y / len };
}
