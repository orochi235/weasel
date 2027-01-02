/**
 * A path decoded into contours of anchors and the exact segments between
 * them, for corner expansion: lines stay lines, a quadratic is elevated to
 * the cubic it equals, and a closing curve that ends on its subpath's first
 * point folds onto that anchor the way `enumerateAnchors` counts it.
 */
import { forEachSegment, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';
import { cubicEvalAt, splitCubicAt } from '../curve';
import type { PolygonPath } from '../path';
import { cubicTravelAt, type Point } from './cubicMath';
import { originOf, worldCoords } from './pathOrigin';
import { segmentLength, segmentTAtLength } from './segmentLength';
import { lerp } from '../scalar';
import { createPart } from '@weasel-js/registry';

/** One segment as a cubic; a line has its controls on its ends. */
export interface Seg {
  line: boolean;
  source?: number;
  quadratic?: Point;
  p0: Point; c1: Point; c2: Point; p3: Point;
}

/** One subpath. Segment `k` runs from anchor `k` to anchor `k + 1`, wrapping
 *  when closed, so a closed contour has as many segments as anchors. */
export interface Contour {
  anchors: Point[];
  segs: Seg[];
  closed: boolean;
  /** Flat index of `anchors[0]`; anchor `k` has flat index `first + k`. */
  first: number;
  /** `anchors[0]` is the pen a drawing command opened the subpath at with no `M`: no command draws it and no flat
   *  index numbers it, so `first` is one less than the next anchor's index. */
  implicit?: boolean;
  /** For each anchor, the index of the command that drew it among the
   *  path's M, L, C, and Q commands: the numbering `countPathAnchors` sizes
   *  per-anchor arrays by. */
  sources: number[];
  /** Flat index of a last anchor dropped for sitting on `anchors[0]` without being it: a
   *  closing line's end, or a curve's with the straight close
   *  written out after it. A corner spec may name it in place of `first`. */
  twin?: number;
  /** The twin's index in the numbering of `sources`. */
  twinSource?: number;
}

const lineSeg = (a: Point, b: Point): Seg => ({ line: true, p0: a, c1: a, c2: b, p3: b });

/** Flat anchor index of `c`'s anchor `k`, or undefined for an implicit start, which none numbers. */
export function flatIndexOf(c: Contour, k: number): number | undefined {
  return k === 0 && c.implicit ? undefined : c.first + k;
}

/** `path` as contours. A subpath a drawing command opens with no `M` starts at an anchor at the pen, as the anchor
 *  walkers read it; its source is that command's. */
export function decodeContours(path: PolygonPath): Contour[] {
  const { commands } = path;
  const coords = worldCoords(path);
  const out: Contour[] = [];
  let cur: Contour | null = null;
  let flat = 0;
  let drawn = 0;
  const last = (): Point => cur!.anchors[cur!.anchors.length - 1];
  const push = (p: Point, seg: Seg): void => {
    seg.source = drawn;
    cur!.segs.push(seg);
    cur!.anchors.push(p);
    cur!.sources.push(drawn++);
    flat++;
  };
  forEachSegment(commands, coords, (cmd, ci, px, py, _i, opens) => {
    if (opens) {
      if (cur) out.push(cur);
      cur = { anchors: [{ x: px, y: py }], segs: [], closed: false, first: flat - 1, sources: [drawn], implicit: true };
    }
    const at = (k: number): Point => ({ x: coords[ci + k], y: coords[ci + k + 1] });
    switch (cmd) {
      case PATH_M:
        if (cur) out.push(cur);
        cur = { anchors: [at(0)], segs: [], closed: false, first: flat++, sources: [drawn++] };
        break;
      case PATH_L:
        push(at(0), lineSeg(last(), at(0)));
        break;
      case PATH_C:
        push(at(4), { line: false, p0: last(), c1: at(0), c2: at(2), p3: at(4) });
        break;
      case PATH_Q: {
        const p0 = last(), q = at(0), p3 = at(2);
        const c1 = { x: p0.x + (2 / 3) * (q.x - p0.x), y: p0.y + (2 / 3) * (q.y - p0.y) };
        const c2 = { x: p3.x + (2 / 3) * (q.x - p3.x), y: p3.y + (2 / 3) * (q.y - p3.y) };
        push(p3, { line: false, p0, c1, c2, p3, quadratic: q });
        break;
      }
      case PATH_Z:
        if (cur) closeContour(cur, () => flat--);
        if (cur) out.push(cur);
        cur = null;
        break;
    }
    return undefined;
  }, originOf(path));
  if (cur) out.push(cur);
  return out;
}

const isPointCurve = ({ line, p0, c1, c2, p3 }: Seg): boolean =>
  !line && [c1, c2, p3].every((p) => p.x === p0.x && p.y === p0.y);

function closeContour(c: Contour, unfold: () => void): void {
  c.closed = true;
  // The straight close `anchorsToPath` writes out as a curve, which gives no anchor of its own.
  const final = c.segs[c.segs.length - 1];
  const written = c.segs.length > 1 && final.p0.x === c.anchors[0].x && final.p0.y === c.anchors[0].y && isPointCurve(final);
  if (written) {
    c.segs.pop();
    c.anchors.pop();
    c.sources.pop();
    unfold();
  }
  const n = c.anchors.length;
  const a0 = c.anchors[0];
  const end = c.anchors[n - 1];
  const separate = written || (n > 1 && c.segs[n - 2].line);
  if (n > (separate ? 2 : 1) && end.x === a0.x && end.y === a0.y) {
    c.anchors.pop();
    const source = c.sources.pop()!;
    // The anchor walkers fold a closing curve and keep a closing line's end as an anchor of its own.
    if (separate) {
      c.twin = c.first + n - 1;
      c.twinSource = source;
    } else unfold();
    return;
  }
  c.segs.push(lineSeg(end, a0));
}

/** Arc length of `seg`, exact. */
export function segLength(seg: Seg): number {
  if (seg.line) return Math.hypot(seg.p3.x - seg.p0.x, seg.p3.y - seg.p0.y);
  return lengths(seg);
}

const lengths = createPart((seg: Seg): number => segmentLength(flatSeg(seg), 2));

const flatSeg = ({ p0, c1, c2, p3 }: Seg): number[] => [p0.x, p0.y, c1.x, c1.y, c2.x, c2.y, p3.x, p3.y];

/** Parameter of the point `s` along `seg` from its start, by exact arc length. */
export function paramAtLength(seg: Seg, s: number): number {
  const total = segLength(seg);
  if (!(total > 0)) return 0;
  if (seg.line) return Math.min(1, Math.max(0, s / total));
  return segmentTAtLength(flatSeg(seg), 2, s, total);
}

export function pointAt(seg: Seg, t: number): Point {
  if (seg.line) {
    return { x: lerp(seg.p0.x, seg.p3.x, t), y: lerp(seg.p0.y, seg.p3.y, t) };
  }
  const { p0, c1, c2, p3 } = seg;
  const [x, y] = cubicEvalAt(p0.x, p0.y, c1.x, c1.y, c2.x, c2.y, p3.x, p3.y, t);
  return { x, y };
}

function unit(x: number, y: number): Point | null {
  const l = Math.hypot(x, y);
  return l > 0 ? { x: x / l, y: y / l } : null;
}

/** Unit direction of travel along `seg` at `t`, or null for a segment of no length. */
export function tangentAt(seg: Seg, t: number): Point | null {
  const { p0, c1, c2, p3 } = seg;
  if (seg.line) return unit(p3.x - p0.x, p3.y - p0.y);
  return cubicTravelAt(p0, c1, c2, p3, t);
}

/** The piece of cubic `seg` between parameters `t0 < t1`, as `[c1, c2, p3]`. */
export function subCubic(seg: Seg, t0: number, t1: number): [Point, Point, Point] {
  const { p0, c1, c2, p3 } = seg;
  let c = [p0.x, p0.y, c1.x, c1.y, c2.x, c2.y, p3.x, p3.y];
  if (t0 > 0) c = [...splitCubicAt(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], t0)[1]];
  const t = t0 < 1 ? (t1 - t0) / (1 - t0) : 1;
  if (t < 1) c = [...splitCubicAt(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], t)[0]];
  return [{ x: c[2], y: c[3] }, { x: c[4], y: c[5] }, { x: c[6], y: c[7] }];
}
