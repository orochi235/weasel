import { lerp } from '@weasel-js/geom';

interface Point {
  readonly x: number;
  readonly y: number;
}
type Polygon = readonly Point[];

const EPSILON = 1e-5;

export function rectCorners(rect: DOMRectReadOnly): [Point, Point, Point, Point] {
  return [
    { x: rect.left, y: rect.top }, { x: rect.right, y: rect.top },
    { x: rect.right, y: rect.bottom }, { x: rect.left, y: rect.bottom },
  ];
}

export function boundsOf(points: Polygon): DOMRect {
  if (points.length === 0) return new DOMRect();
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return new DOMRect(left, top, right - left, bottom - top);
}

export function clipToQuad(
  points: Polygon, [tl, tr, br, bl]: readonly [Point, Point, Point, Point], clipX = true, clipY = true,
): Polygon {
  const cross = (tr.x - tl.x) * (bl.y - tl.y) - (tr.y - tl.y) * (bl.x - tl.x);
  if (tl.x === br.x && tl.y === br.y && clipX && clipY) return [];
  const direction = cross < 0 ? -1 : 1;
  if (clipX) points = clipEdge(clipEdge(points, tr, br, direction), bl, tl, direction);
  if (clipY) points = clipEdge(clipEdge(points, tl, tr, direction), br, bl, direction);
  return points;
}

function clipEdge(points: Polygon, from: Point, to: Point, direction: number): Polygon {
  const x = (from.y - to.y) * direction;
  const y = (to.x - from.x) * direction;
  return clipLine(points, x, y, -x * from.x - y * from.y);
}

function clipLine(points: Polygon, x: number, y: number, constant: number): Polygon {
  let previous = points.at(-1);
  if (!previous) return points;
  let distance = x * previous.x + y * previous.y + constant;
  const out: Point[] = [];
  for (const point of points) {
    const next = x * point.x + y * point.y + constant;
    if ((distance >= -EPSILON) !== (next >= -EPSILON)) {
      const ratio = distance / (distance - next);
      out.push({
        x: lerp(previous.x, point.x, ratio),
        y: lerp(previous.y, point.y, ratio),
      });
    }
    if (next >= -EPSILON) out.push(point);
    previous = point;
    distance = next;
  }
  return out;
}

function axisAligned(points: Polygon): boolean {
  let previous = points.at(-1);
  if (!previous) return true;
  for (const point of points) {
    if (Math.abs(point.x - previous.x) > EPSILON && Math.abs(point.y - previous.y) > EPSILON) return false;
    previous = point;
  }
  return true;
}

function crossSection(points: Polygon, at: number, alongY: boolean): [number, number] {
  let min = Infinity, max = -Infinity;
  let previous = points.at(-1);
  if (!previous) return [min, max];
  for (const point of points) {
    const a = alongY ? previous.y : previous.x;
    const b = alongY ? point.y : point.x;
    if (at >= Math.min(a, b) - EPSILON && at <= Math.max(a, b) + EPSILON) {
      const from = alongY ? previous.x : previous.y;
      const to = alongY ? point.x : point.y;
      if (a === b) {
        min = Math.min(min, from, to);
        max = Math.max(max, from, to);
      } else {
        const value = lerp(from, to, (at - a) / (b - a));
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
    previous = point;
  }
  return [min, max];
}

function anchorIn(points: Polygon, rect: DOMRectReadOnly): DOMRectReadOnly {
  const [topLeft, topRight] = crossSection(points, rect.top, true);
  const [bottomLeft, bottomRight] = crossSection(points, rect.bottom, true);
  if (rect.left >= Math.max(topLeft, bottomLeft) - EPSILON && rect.right <= Math.min(topRight, bottomRight) + EPSILON) return rect;
  const visible = clipToQuad(points, rectCorners(rect));
  const center = visible.length ? visible : points;
  let x = 0, y = 0;
  for (const point of center) {
    x += point.x;
    y += point.y;
  }
  return new DOMRect(x / center.length, y / center.length);
}

interface Line {
  readonly slope: number;
  readonly constant: number;
}
interface Band {
  readonly lo: number;
  readonly hi: number;
  readonly left: Line;
  readonly right: Line;
}
const atY = (line: Line, y: number) => line.slope * y + line.constant;

function bandsOf(points: Polygon, lo: number, hi: number): Band[] {
  const ys = [...new Set(points.map(({ y }) => y).filter((y) => y > lo + EPSILON && y < hi - EPSILON))].sort((a, b) => a - b);
  ys.push(hi);
  const bands: Band[] = [];
  let y = lo;
  let [left, right] = crossSection(points, y, true);
  for (const next of ys) {
    if (next - y <= EPSILON) continue;
    const [nextLeft, nextRight] = crossSection(points, next, true);
    const slopeL = (nextLeft - left) / (next - y);
    const slopeR = (nextRight - right) / (next - y);
    bands.push({
      lo: y, hi: next,
      left: { slope: slopeL, constant: left - slopeL * y },
      right: { slope: slopeR, constant: right - slopeR * y },
    });
    y = next;
    left = nextLeft;
    right = nextRight;
  }
  return bands;
}

type Offer = (top: number, bottom: number, left: number, right: number) => void;

/** On each band pair, each candidate pair of left and right edges is linear in the top and bottom. */
function offerBand(top: Band, bottom: Band, anchor: DOMRectReadOnly, offer: Offer): void {
  const hi = Math.min(top.hi, anchor.top);
  const lo = Math.max(bottom.lo, anchor.bottom);
  if (hi < top.lo - EPSILON || lo > bottom.hi + EPSILON) return;
  const domain = rectCorners(new DOMRect(top.lo, lo, Math.max(0, hi - top.lo), Math.max(0, bottom.hi - lo)));
  const left = top.left;
  const otherLeft = bottom.left;
  const right = top.right;
  const otherRight = bottom.right;
  for (const topLeft of [true, false]) {
    const sign = topLeft ? 1 : -1;
    const leftDomain = clipLine(domain, sign * left.slope, -sign * otherLeft.slope, sign * (left.constant - otherLeft.constant));
    for (const topRight of [true, false]) {
      const sign = topRight ? -1 : 1;
      const both = clipLine(leftDomain, sign * right.slope, -sign * otherRight.slope, sign * (right.constant - otherRight.constant));
      const l = topLeft ? left : otherLeft;
      const r = topRight ? right : otherRight;
      const width = (pt: Point) => atY(r, topRight ? pt.x : pt.y) - atY(l, topLeft ? pt.x : pt.y);
      let previous = both.at(-1);
      if (!previous) continue;
      for (const pt of both) {
        offer(pt.x, pt.y, atY(l, topLeft ? pt.x : pt.y), atY(r, topRight ? pt.x : pt.y));
        const w = width(previous), dw = width(pt) - w;
        const h = previous.y - previous.x, dh = pt.y - pt.x - h;
        // Area is quadratic on an edge. Any interior maximum also reaches an edge.
        const t = -(w * dh + h * dw) / (2 * dw * dh);
        if (t > 0 && t < 1) {
          const y0 = lerp(previous.x, pt.x, t);
          const y1 = lerp(previous.y, pt.y, t);
          offer(y0, y1, atY(l, topLeft ? y0 : y1), atY(r, topRight ? y0 : y1));
        }
        previous = pt;
      }
    }
  }
}

export function inscribedBounds(points: Polygon, trigger: DOMRectReadOnly): DOMRect {
  if (axisAligned(points)) return boundsOf(points);
  const anchor = anchorIn(points, trigger);
  const [leftTop, leftBottom] = crossSection(points, anchor.left, false);
  const [rightTop, rightBottom] = crossSection(points, anchor.right, false);
  const bands = bandsOf(points, Math.max(leftTop, rightTop), Math.min(leftBottom, rightBottom));
  let area = 0;
  let best = new DOMRect(anchor.x, anchor.y);
  const offer: Offer = (top, bottom, left, right) => {
    const next = (bottom - top) * (right - left);
    if (right > left && bottom > top && next > area) {
      area = next;
      best = new DOMRect(left, top, right - left, bottom - top);
    }
  };
  for (const top of bands) {
    for (const bottom of bands) offerBand(top, bottom, anchor, offer);
  }
  return best;
}
