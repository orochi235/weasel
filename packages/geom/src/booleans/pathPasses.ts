/** Where one path passes through another: from one side of it to the other, not a touch, and once for a stretch they
 *  share. Judged on the paths as drawn, before anything is cut. */

import type { Path } from '../path';
import type { Point } from '../paths/cubicMath';
import { pathCrossings, type PathStop } from '../intersect/pathCrossings';
import { derivSeg, evalSeg, nearestOnSeg, subSeg, type Seg, type Station } from './contourSegments';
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
 *  `other` by `b`; a contour met with itself lists each of its contacts both ways round. */
export function passes(one: Subpath, other: Subpath, contacts: readonly Contact[]): Pass[] {
  const n = one.segs.length;
  const self = one.segs === other.segs;
  /** The contacts by where they are on `one`, in order along it. */
  const places: Contact[][] = [];
  for (const c of [...contacts].sort((p, q) => p.a - q.a)) {
    const last = places[places.length - 1];
    if (last && c.a - last[0]!.a <= SAME_AT) last.push(c);
    else places.push([c]);
  }
  const sides = sidesByContact(other, contacts, self);
  const branch = (i: number, c: Contact, dir: 1 | -1): Branch | null => {
    const next = i + dir;
    const to = places[next]?.[0]!.a ?? (one.closed ? places[next < 0 ? places.length - 1 : 0]![0]!.a + dir * n : dir > 0 ? n : 0);
    const way = Math.abs(to - c.a);
    if (way <= SAME_AT) return null;
    const sideAt = sides.get(c)!;
    const look = (k: number) => sideAt(pointAt(one, c.a + dir * way * 0.5 ** k));
    // The two meet nowhere on the way, so where they are together at the middle they are together throughout. A contour
    // met with itself is the other branch too from the middle on, so there it is looked along only short of that.
    const farthest = self ? 2 : 1;
    if (look(farthest) === null) return 'along';
    for (let k = LOOKS; k >= farthest; k--) {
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

function sidesByContact(other: Subpath, contacts: readonly Contact[], self: boolean) {
  const sides = new Map<Contact, (p: Point) => -1 | 0 | 1 | null>();
  const alongOther = [...contacts].sort((p, q) => p.b - q.b);
  for (let lo = 0, hi = 0; lo < alongOther.length; lo = hi) {
    const at = alongOther[lo].b;
    while (hi < alongOther.length && alongOther[hi].b - at <= SAME_AT) hi++;
    const n = other.segs.length;
    const before = alongOther[lo - 1]?.b ?? (other.closed ? alongOther[alongOther.length - 1].b - n : 0);
    const after = alongOther[hi]?.b ?? (other.closed ? alongOther[0].b + n : n);
    const { pt } = alongOther[lo];
    const revisits = (limit: number) => {
      const q = pointAt(other, limit);
      return Math.hypot(pt.x - q.x, pt.y - q.y) <= placeSlack(pt);
    };
    const side = contactSides(other, at,
      self || revisits(before) ? (at + before) / 2 : before,
      self || revisits(after) ? (at + after) / 2 : after);
    for (let i = lo; i < hi; i++) sides.set(alongOther[i], side);
  }
  return sides;
}

/** The branches reaching and leaving a contact before either reaches another contact or joint. */
function contactSides(sub: Subpath, at: number, before: number, after: number) {
  const { segs, closed } = sub;
  const n = segs.length;
  const branch = (dir: -1 | 1, limit: number): Seg | null => {
    const i = dir < 0 ? Math.ceil(at) - 1 : Math.floor(at);
    if (!closed && (i < 0 || i >= n)) return null;
    const seg = segs[(i + n) % n];
    const from = dir < 0 ? Math.max(0, limit - i) : at - i;
    const to = dir < 0 ? at - i : Math.min(1, limit - i);
    if (from === 0 && to === 1) return seg;
    return subSeg(seg, from, to, evalSeg(seg, from), evalSeg(seg, to));
  };
  const incoming = branch(-1, before), outgoing = branch(1, after);
  const d0 = heading(incoming ?? undefined, 1, -1), d1 = heading(outgoing ?? undefined, 0, 1);
  const corner = d0 && d1 && (leftOf(d0, d1) !== 0 || d0.x * d1.x + d0.y * d1.y < 0);
  const origin = pointAt(sub, at);
  let slack = placeSlack(origin);
  for (const p of incoming ?? []) slack = Math.max(slack, placeSlack(p));
  for (const p of outgoing ?? []) slack = Math.max(slack, placeSlack(p));
  return (p: Point): -1 | 0 | 1 | null => {
    const a = incoming && nearestOnSeg(incoming, p);
    const b = outgoing && nearestOnSeg(outgoing, p);
    const least = Math.min(a?.distance ?? Infinity, b?.distance ?? Infinity);
    if (least <= Math.max(slack, placeSlack(p))) return null;
    if (corner) return sideOfCorner(d0, d1, { x: p.x - origin.x, y: p.y - origin.y });
    const near = a && a.distance === least ? a : b;
    const seg = near === a ? incoming : outgoing;
    if (!near || !seg) return 0;
    const q = evalSeg(seg, near.t);
    return leftOf(heading(seg, near.t, near.t > 0 ? -1 : 1)!, { x: p.x - q.x, y: p.y - q.y });
  };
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
