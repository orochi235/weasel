/** Where a path's boundary touches a chord of the knife without crossing it, and the way round the pieces that makes. */

import type { Point } from '../paths/cubicMath';
import { segmentCrossings } from '../intersect/segmentIntersections';
import type { Contour, Seg } from './contourSegments';
import type { Subpath } from './contours';
import type { Crossing } from './cutCrossings';
import { type Contact, heading, passes, SAME_AT } from './pathPasses';

/** The way on from where a boundary reaches a chord: along the chord by `run`, to the boundary leaving it at `to`. */
export interface Link {
  to: Crossing;
  run: Point[];
}

/** A stretch of boundary on a chord, a point or longer: where the boundary arrives and where it leaves, each with how
 *  far along the chord that is. */
interface Touch {
  arrive: Crossing;
  leave: Crossing;
  /** The direction it leaves in. */
  toward: Point;
}

/**
 * The links of the chord `spine` from `enter` to `exit`, by the station each starts from. Each side of the chord bounds
 * the pieces on that side, and a boundary that touches it from there ends one piece and starts the next, while the
 * other side runs on.
 */
export function chordLinks(boundaries: readonly Contour[], enter: Crossing, exit: Crossing, spine: Point[]): [Crossing, Link][] {
  const line: Subpath = { segs: spine.slice(1).map((p, i): Seg => [spine[i]!, p]), closed: false };
  const last = spine.length - 1;
  const inside = (c: Contact): boolean => c.b > SAME_AT && c.b < last - SAME_AT;
  const left: Touch[] = [], right: Touch[] = [];
  for (const [contour, segs] of boundaries.entries()) {
    const boundary: Subpath = { segs, closed: true };
    for (const { from, to, before, after } of passes(boundary, line, meetings(segs, line.segs))) {
      if (before !== after || !inside(from) || !inside(to)) continue;
      const station = ({ a, b, pt }: Contact): Crossing =>
        ({ contour, seg: Math.floor(a), t: a - Math.floor(a), pt, s: before > 0 ? b : last - b, enters: false });
      const leave = station(to);
      (before > 0 ? left : right).push({
        leave, arrive: from === to ? leave : station(from), toward: heading(segs[leave.seg], leave.t, 1)!,
      });
    }
  }
  return [...chain(enter, exit, spine, left), ...chain(exit, enter, [...spine].reverse(), right)];
}

/** Join the boundary into the cut ring at contacts on the ring's filled side. */
export function loopLinks(boundaries: readonly Contour[], ring: Contour): Map<Crossing, Link> {
  const touches: Touch[] = [];
  for (const [contour, segs] of boundaries.entries()) {
    const contacts = meetings(segs, ring, true);
    for (const { from, to, before, after } of passes({ segs, closed: true }, { segs: ring, closed: true }, contacts)) {
      if (before !== 1 || after !== 1) continue;
      const station = ({ a, b, pt }: Contact): Crossing =>
        ({ contour, seg: Math.floor(a), t: a - Math.floor(a), pt, s: b, enters: false });
      const leave = station(to);
      touches.push({ leave, arrive: from === to ? leave : station(from), toward: heading(segs[leave.seg], leave.t, 1)! });
    }
  }
  orderTouches(touches);
  const links = new Map<Crossing, Link>();
  for (let i = 0; i < touches.length; i++) {
    const { arrive } = touches[i];
    const { leave } = touches[(i + 1) % touches.length];
    const end = leave.s + (leave.s < arrive.s || i + 1 === touches.length && leave.s === arrive.s ? ring.length : 0);
    const run = [arrive.pt];
    for (let v = Math.floor(arrive.s + SAME_AT) + 1; v < end - SAME_AT; v++) run.push(ring[v % ring.length][0]);
    if (end > arrive.s || leave.pt.x !== arrive.pt.x || leave.pt.y !== arrive.pt.y) run.push(leave.pt);
    links.set(arrive, { to: leave, run });
  }
  return links;
}

function orderTouches(touches: Touch[]): void {
  touches.sort((p, q) => (Math.abs(p.leave.s - q.leave.s) > SAME_AT ? p.leave.s - q.leave.s
    : p.toward.x * q.toward.y - p.toward.y * q.toward.x > 0 ? 1 : -1));
}

/** One side of a chord run from `from` to `to`, the touches there taken in turn. */
function chain(from: Crossing, to: Crossing, spine: Point[], touches: Touch[]): [Crossing, Link][] {
  // Of two that leave from one point, the first met is the one turned furthest back.
  orderTouches(touches);
  const out: [Crossing, Link][] = [];
  let at = from;
  let s = 0;
  const link = (next: Crossing, end: number): void => {
    const run = [at.pt];
    for (let v = Math.floor(s + SAME_AT) + 1; v < end - SAME_AT; v++) run.push(spine[v]!);
    if (next.pt.x !== at.pt.x || next.pt.y !== at.pt.y) run.push(next.pt);
    out.push([at, { to: next, run }]);
  };
  for (const { arrive, leave } of touches) {
    if (leave.s < s - SAME_AT || arrive.s < leave.s - SAME_AT) continue;
    link(leave, leave.s);
    at = arrive;
    s = arrive.s;
  }
  link(to, spine.length - 1);
  return out;
}

/** Every place the closed `contour` meets `line`, once each. */
function meetings(contour: Contour, line: readonly Seg[], closed = false): Contact[] {
  const out: Contact[] = [];
  const boxes = line.map(boxOf);
  contour.forEach((seg, i) => {
    const [x0, y0, x1, y1] = boxOf(seg);
    line.forEach((other, j) => {
      const box = boxes[j]!;
      if (x0 > box[2] || x1 < box[0] || y0 > box[3] || y1 < box[1]) return;
      for (const { ta, tb, x, y } of segmentCrossings(seg, other)) {
        const joint = Math.round(i + ta);
        const onJoint = Math.abs(i + ta - joint) <= SAME_AT;
        const a = onJoint ? joint % contour.length : i + ta;
        const b = closed && j + tb >= line.length - SAME_AT ? 0 : j + tb;
        if (out.some((c) => Math.abs(c.a - a) <= SAME_AT && Math.abs(c.b - b) <= SAME_AT)) continue;
        out.push({ a, b, pt: onJoint ? contour[a]![0]! : { x, y } });
      }
    });
  });
  return out;
}

const boxOf = (s: Seg): [number, number, number, number] => {
  const xs = s.map((p) => p.x), ys = s.map((p) => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
