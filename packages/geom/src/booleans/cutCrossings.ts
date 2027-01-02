/** Where a cut crosses the contours of a path. */

import type { Point } from '../paths/cubicMath';
import { type Contour, type Seg, type Station, bernsteinRoots, evalSeg, sideCoeffs, signChanges, endSide, zeroSlack } from './contourSegments';

export interface Crossing extends Station {
  contour: number;
  /** Position along the cut: cut segment k runs from k to k + 1. */
  s: number;
  /** True where the cut, going forward, enters the filled region. */
  enters: boolean;
}

/** A point where a path crosses the cut, with the cut's sides before and after it (+1 left, -1 right). */
export interface CutStation extends Station {
  s: number;
  before: number;
  after: number;
}

/**
 * Where along cut segment `k` of `cut` a point on its line falls, as a
 * position on the whole cut, or null when it is off that segment. A point at a
 * joint belongs to the segment that starts there, so it is counted once; a
 * closed cut's last point is its first, a joint like the others.
 */
export function cutPosition(cut: Point[], k: number, pt: Point): number | null {
  const s = along(cut, k, pt);
  const eps = 1e-9;
  const open = isOpen(cut);
  if (s < (k === 0 && open ? 0 : -eps)) return null;
  if (k + 2 === cut.length && open ? s > 1 : s >= 1 - eps) return null;
  return k + Math.min(1, Math.max(0, s));
}

/** Every point where the boundary crosses the cut, sorted along it. */
export function findCrossings(boundaries: Contour[], cut: Point[]): Crossing[] {
  const out: Crossing[] = [];
  boundaries.forEach((contour, ci) => {
    for (const c of cutStations(contour, true, cut, 'knife')) {
      // Fill is on the boundary's left: crossing from the cut's left to its right is an entry.
      out.push({ contour: ci, seg: c.seg, t: c.t, pt: c.pt, s: c.s, enters: c.before > 0 && c.after < 0 });
    }
  });
  return alternating(out.sort((x, y) => x.s - y.s), !isOpen(cut));
}

/** `crossings` with those at one place on the cut, as at the two sides of a slit, put so that each entry is followed by
 *  an exit. */
function alternating(crossings: Crossing[], closed: boolean): Crossing[] {
  const groups: Crossing[][] = [];
  for (const c of crossings) {
    const last = groups[groups.length - 1];
    if (last && c.s - last[0].s <= 1e-9) last.push(c);
    else groups.push([c]);
  }
  const net = (g: Crossing[]) => g.reduce((n, c) => n + (c.enters ? 1 : -1), 0);
  // One that enters as often as it exits leaves the cut where it was, in or out.
  const firstNet = groups.reduce((first, g) => first || net(g), 0);
  let inside = firstNet < 0 || (closed && firstNet === 0);
  const out: Crossing[] = [];
  for (const g of groups) {
    const byWay = [g.filter((c) => c.enters), g.filter((c) => !c.enters)];
    for (let i = 0; i < g.length; i++) {
      const c = byWay[inside ? 1 : 0].shift() ?? byWay[inside ? 0 : 1].shift()!;
      out.push(c);
      inside = c.enters;
    }
  }
  return out;
}

interface JointCandidate extends Station {
  s: number;
  joint: number;
  line: number;
}

/**
 * Every point where `contour` passes from one side of the cut to the other,
 * unordered. A touch is not a crossing, and where the contour runs along the
 * cut the crossing is taken at the end of the run.
 */
export function cutStations(
  contour: Contour, closed: boolean, cut: Point[], mode: 'scissors' | 'knife' = 'scissors',
): CutStation[] {
  const out: CutStation[] = [];
  const atJoints: JointCandidate[] = [];
  const n = contour.length;
  const path = { contour, closed, extendSharedRun: mode === 'knife' };
  for (let k = 0; k + 1 < cut.length; k++) {
    const a = cut[k];
    const d = { x: cut[k + 1].x - a.x, y: cut[k + 1].y - a.y };
    const push = (seg: number, t: number) => {
      const pt = evalSeg(contour[seg], t);
      const joint = cutJoint(cut, k, pt);
      if (joint !== null) {
        atJoints.push({ seg, t, pt, s: joint, joint, line: k });
      } else {
        const s = cutPosition(cut, k, pt);
        if (s !== null) recordCrossing(out, path, cut, { seg, t, pt, s });
      }
    };
    const fs = contour.map((s) => sideCoeffs(s, a, d));
    fs.forEach((f, si) => {
      for (const c of signChanges(f, false)) push(si, c.t);
      if (f[0] !== 0) return;
      const after = endSide(f, true);
      if (after === 0) return;
      let before = 0;
      for (let j = 1; j <= (closed ? n : si) && before === 0; j++) before = endSide(fs[(si - j + n) % n], false);
      if (before !== 0) push(si, 0);
    });
  }
  return out.concat(jointCrossings(path, cut, atJoints));
}

/**
 * Which of the detections at the cut's joints are crossings of the cut itself.
 * A detection is made against one segment's line, so it can be a touch of the
 * cut that crosses that line, or a crossing that only touches it.
 */
function jointCrossings(path: CutContour, cut: Point[], cands: JointCandidate[]): CutStation[] {
  const { contour, closed } = path;
  const out: CutStation[] = [];
  const used = new Set<JointCandidate>();
  for (const c of cands) {
    if (used.has(c)) continue;
    const tol = 1e-9 * (segLength(cut, c.joint) + segLength(cut, prevSeg(cut, c.joint)));
    const group = cands.filter((o) => !used.has(o) && o.joint === c.joint && sameStation(contour.length, closed, o, c) &&
      Math.abs(o.pt.x - c.pt.x) <= tol && Math.abs(o.pt.y - c.pt.y) <= tol);
    for (const o of group) used.add(o);
    const rep = group.find((o) => o.line === c.joint) ?? c;

    recordCrossing(out, path, cut, rep);
  }
  return out;
}

/** Whether two detections are at one place along the contour, not two visits to one point. */
function sameStation(n: number, closed: boolean, a: Station, b: Station): boolean {
  const d = Math.abs(a.seg + a.t - (b.seg + b.t));
  return d <= 1e-6 || (closed && n - d <= 1e-6);
}

/**
 * The joint of `cut` that a point on cut segment `k`'s line sits at, or null.
 * Joints are numbered by the segment that starts there; a closed cut's start
 * is a joint, an open cut's ends are not.
 */
function cutJoint(cut: Point[], k: number, pt: Point): number | null {
  const s = along(cut, k, pt);
  const eps = 1e-9;
  const open = isOpen(cut);
  if (Math.abs(s) <= eps && (k > 0 || !open)) return k;
  if (Math.abs(s - 1) <= eps && (k + 2 < cut.length || !open)) return (k + 1) % (cut.length - 1);
  return null;
}

interface CutContour {
  contour: Contour;
  closed: boolean;
  extendSharedRun: boolean;
}

function recordCrossing(out: CutStation[], path: CutContour, cut: Point[], station: Station & { s: number }): void {
  const after = sideAlongContour(path, cut, station, 1, false);
  if (after === 0) return;
  const before = sideAlongContour(path, cut, station, -1, true);
  if (before !== 0 && before !== after) {
    const { seg, t, pt, s } = station;
    out.push({ seg, t, pt, s, before, after });
  }
}

function sideAlongContour(
  { contour, closed, extendSharedRun }: CutContour, cut: Point[], station: Station & { s: number }, dir: 1 | -1, follow: boolean,
): number {
  const n = contour.length;
  let { seg, t, pt, s } = station;
  const end = dir > 0 ? 1 : 0;
  const last = cut.length - 1;
  const openCut = isOpen(cut);
  let walked = 0;
  while (walked <= n) {
    if (t === end) {
      const next = seg + dir;
      if (!closed && (next < 0 || next >= n)) return 0;
      seg = (next + n) % n;
      t = 1 - end;
      walked++;
    }
    const curve = contour[seg];
    const { side, shared } = localSide(curve, t, pt, cut, s, dir);
    if (shared === null || !follow) return side;

    const direction = directionOf(cut, shared);
    const position = along(cut, shared, pt);
    const alongSign = localSign(projections(curve, pt, direction), t, dir);
    if (alongSign === 0) {
      t = end;
      continue;
    }
    const target = alongSign < 0 ? shared : shared + 1;
    const endpoint = alongSign < 0 ? 0 : 1;
    if (Math.abs(position - endpoint) <= 1e-9) {
      if (!extendSharedRun && openCut && (target === 0 || target === last)) return 0;
    } else {
      const roots = bernsteinRoots(projections(curve, cut[target], direction)).filter((root) => (root - t) * dir > 1e-9);
      const next = dir > 0 ? roots[0] : roots[roots.length - 1];
      if (next !== undefined) {
        if (!extendSharedRun && openCut && (target === 0 || target === last)) return 0;
        t = next;
        pt = cut[target];
        s = target === last && !openCut ? 0 : target;
        continue;
      }
    }
    t = end;
    pt = curve[dir > 0 ? curve.length - 1 : 0];
    s = shared + Math.max(0, Math.min(1, along(cut, shared, pt)));
    if (s === last && !openCut) s = 0;
  }
  return 0;
}

function localSide(
  curve: Seg, t: number, pt: Point, cut: Point[], s: number, dir: 1 | -1,
): { side: number; shared: number | null } {
  const last = cut.length - 1;
  const k = Math.min(Math.floor(s), last - 1);
  const outgoing = directionOf(cut, k);
  const sOut = localSign(sideCoeffs(curve, pt, outgoing), t, dir);
  const joint = Number.isInteger(s) && (s > 0 && s < last || s === 0 && !isOpen(cut));
  if (!joint) return { side: sOut, shared: sOut === 0 ? k : null };
  const prev = prevSeg(cut, k);
  const incoming = directionOf(cut, prev);
  const sIn = localSign(sideCoeffs(curve, pt, incoming), t, dir);
  if (sIn === 0 && localSign(projections(curve, pt, incoming), t, dir) < 0) return { side: 0, shared: prev };
  if (sOut === 0 && localSign(projections(curve, pt, outgoing), t, dir) > 0) return { side: 0, shared: k };
  const turn = incoming.x * outgoing.y - incoming.y * outgoing.x;
  if (turn > 0) return { side: sIn > 0 && sOut > 0 ? 1 : -1, shared: null };
  if (turn < 0) return { side: sIn < 0 && sOut < 0 ? -1 : 1, shared: null };
  return { side: incoming.x * outgoing.x + incoming.y * outgoing.y < 0 ? -1 : sOut, shared: null };
}

/**
 * The sign of a Bernstein polynomial just beyond its root `t`. The root and the derivatives there are rounded, so none
 * of them decides by not being exactly zero: the sign is the one the terms together have where the first of them lifts
 * the value past rounding, going out from `t`.
 */
function localSign(coefficients: number[], t: number, dir: 1 | -1): number {
  const slack = zeroSlack(coefficients);
  const powers: number[] = [];
  let terms = coefficients;
  let scale = 1;
  let reach = Infinity;
  for (let k = 1; k < coefficients.length; k++) {
    terms = terms.slice(1).map((value, i) => value - terms[i]);
    scale *= (coefficients.length - k) / k;
    let values = terms;
    while (values.length > 1) values = values.slice(1).map((value, i) => (1 - t) * values[i] + t * value);
    powers.push(scale * values[0]);
    if (values[0] !== 0) reach = Math.min(reach, (slack / Math.abs(scale * values[0])) ** (1 / k));
  }
  if (reach === Infinity) return 0;
  const out = 2 * reach * dir;
  return Math.sign(powers.reduceRight((v, c) => (v + c) * out, 0));
}

function directionOf(cut: Point[], k: number): Point {
  return { x: cut[k + 1].x - cut[k].x, y: cut[k + 1].y - cut[k].y };
}

function projections(curve: Seg, pt: Point, direction: Point): number[] {
  return sideCoeffs(curve, pt, { x: direction.y, y: -direction.x });
}

function along(cut: Point[], k: number, pt: Point): number {
  const a = cut[k], b = cut[k + 1];
  const dx = b.x - a.x, dy = b.y - a.y;
  return ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / (dx * dx + dy * dy);
}

const isOpen = (cut: Point[]): boolean => {
  const end = cut[cut.length - 1];
  return end.x !== cut[0].x || end.y !== cut[0].y;
};

const prevSeg = (cut: Point[], j: number): number => (j === 0 ? cut.length - 2 : j - 1);

const segLength = (cut: Point[], k: number): number => Math.hypot(cut[k + 1].x - cut[k].x, cut[k + 1].y - cut[k].y);
