import { nearFinder } from '../intersect/pathCrossings';
import { segmentBox } from '../intersect/pathSegments';
import { segmentCrossings, segmentSelfCrossing, type SegmentCrossing } from '../intersect/segmentIntersections';
import { evalSeg, sideCoeffs, subSeg, type Contour, type Seg } from './contourSegments';
import { passes, SAME_AT, type Contact } from './pathPasses';

interface Entry {
  contour: number;
  index: number;
  seg: { pts: Seg; box: ReturnType<typeof segmentBox> };
}

const localAt = (index: number, t: number, length: number) =>
  (index + (t >= 1 - SAME_AT ? 1 : t <= SAME_AT ? 0 : t)) % length;

/** Whether the filled contours need tracing as a union before cutting them. */
export function contoursIntersect(contours: Contour[]): boolean {
  const entries: Entry[] = contours.flatMap((segs, contour) =>
    segs.map((pts, index) => ({ contour, index, seg: { pts, box: segmentBox(pts) } })));
  const nearby = nearFinder(entries, entries.length);
  const groups = new Map<string, { a: number; b: number; contacts: Contact[] }>();
  let shared = false;
  for (const [i, a] of entries.entries()) {
    const loop = segmentSelfCrossing(a.seg.pts);
    // One whose ends are one point only closes there.
    if (loop && (loop.ta > 0 || loop.tb < 1)) return true;
    nearby(a.seg.box, (j) => {
      if (shared || j <= i) return;
      const b = entries[j];
      const hits = segmentCrossings(a.seg.pts, b.seg.pts);
      if (hits.length === 0) return;
      if (a.contour !== b.contour && sharesStretch(a.seg.pts, b.seg.pts, hits)) {
        shared = true;
        return;
      }
      for (const { ta, tb, x, y } of hits) {
        const u = localAt(a.index, ta, contours[a.contour].length);
        const v = localAt(b.index, tb, contours[b.contour].length);
        if (a.contour === b.contour && Math.abs(u - v) <= SAME_AT) continue;
        const key = `${a.contour},${b.contour}`;
        let group = groups.get(key);
        if (!group) groups.set(key, group = { a: a.contour, b: b.contour, contacts: [] });
        addContact(group.contacts, { a: u, b: v, pt: { x, y } });
        if (a.contour === b.contour) addContact(group.contacts, { a: v, b: u, pt: { x, y } });
      }
    });
    if (shared) return true;
  }
  for (const { a, b, contacts } of groups.values()) {
    if (passes({ segs: contours[a], closed: true }, { segs: contours[b], closed: true }, contacts)
      .some((pass) => pass.before !== pass.after)) return true;
  }
  return false;
}

function addContact(contacts: Contact[], contact: Contact): void {
  if (!contacts.some((c) => Math.abs(c.a - contact.a) <= SAME_AT && Math.abs(c.b - contact.b) <= SAME_AT)) contacts.push(contact);
}

function sharesStretch(a: Seg, b: Seg, hits: readonly SegmentCrossing[]): boolean {
  if (hits.length < 2) return false;
  const first = hits[0], last = hits[hits.length - 1];
  if (last.ta - first.ta <= SAME_AT || Math.abs(last.tb - first.tb) <= SAME_AT) return false;
  const p = { x: first.x, y: first.y }, q = { x: last.x, y: last.y };
  const d = { x: q.x - p.x, y: q.y - p.y };
  const length = Math.hypot(d.x, d.y);
  if (length === 0) return false;
  const slack = 32 * Number.EPSILON * Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y), length);
  const collinear = (s: Seg) => sideCoeffs(s, p, d).every((side) => Math.abs(side) <= slack * length);
  if (collinear(a) && collinear(b)) return true;
  const between = (s: Seg, from: number, to: number): Seg => {
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const part = subSeg(s, lo, hi, evalSeg(s, lo), evalSeg(s, hi))!;
    return from < to ? part : part.reverse();
  };
  const u = cubicControls(between(a, first.ta, last.ta)), v = cubicControls(between(b, first.tb, last.tb));
  return u.every((pt, i) => Math.hypot(pt.x - v[i].x, pt.y - v[i].y) <= slack);
}

function cubicControls(seg: Seg): Seg {
  if (seg.length === 2) {
    const [a, b] = seg;
    return [a, evalSeg(seg, 1 / 3), evalSeg(seg, 2 / 3), b];
  }
  if (seg.length === 4) return seg;
  const [a, b, c] = seg;
  const control = (p: typeof a) => ({ x: p.x + (b.x - p.x) * 2 / 3, y: p.y + (b.y - p.y) * 2 / 3 });
  return [a, control(a), control(c), c];
}
