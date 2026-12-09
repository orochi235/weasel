import type { Point } from '../paths/cubicMath';
import { wrapPositive } from '../angle';
import type { ArcTrackShape } from './arc';
import type { EllipseTrackShape } from './ellipse';
import type { PathTrackShape } from './path';
import { measurePath } from '../paths/pathMeasure';
import { pathToD } from '../paths/pathToD';
import { clamp, trimNumber } from '../scalar';
import type { TrackShape } from './shape';

const SAMPLES = 64;

const num = (v: number): string => trimNumber(v, 4);
const pt = (p: Point): string => `${num(p.x)} ${num(p.y)}`;
const isArc = (s: TrackShape): s is ArcTrackShape => s.kind === 'arc' && 'arc' in s;
const isPath = (s: TrackShape): s is PathTrackShape => s.kind === 'path' && 'path' in s;
const isEllipse = (s: TrackShape): s is EllipseTrackShape => s.kind === 'ellipse' && 'ellipse' in s;

/** Arcs of radii `rx` by `ry` from `a` to `b` turning `turn` radians: one arc, or two halves through `m` for a whole turn. */
function arcsD(a: Point, b: Point, m: () => Point, rx: number, ry: number, turn: number, sweep: 0 | 1): string {
  const r = `${num(rx)} ${num(ry)}`;
  if (turn >= 2 * Math.PI - 1e-9) return `M ${pt(a)} A ${r} 0 0 ${sweep} ${pt(m())} A ${r} 0 0 ${sweep} ${pt(b)}`;
  return `M ${pt(a)} A ${r} 0 ${turn > Math.PI + 1e-9 ? 1 : 0} ${sweep} ${pt(b)}`;
}

/** SVG path data for the stretch `from..to` of a shape: a segment for a line, true arcs for an arc or an ellipse, else a
 *  64-step polyline. A whole path shape is its path's own data. */
export function trackShapeD(shape: TrackShape, fromRaw = 0, toRaw = 1): string {
  // Clamped as `at` clamps them, so an arc's turn is measured over the stretch its ends are drawn at.
  const from = clamp(fromRaw, 0, 1);
  const to = clamp(toRaw, 0, 1);
  if (isPath(shape) && from === 0 && to === 1) return pathToD(shape.path);
  const a = shape.at(from).point;
  const b = shape.at(to).point;
  if (shape.kind === 'line') return `M ${pt(a)} L ${pt(b)}`;
  const m = () => shape.at((from + to) / 2).point;
  if (isArc(shape)) {
    const { radius, direction } = shape.arc;
    const turn = (shape.length * Math.abs(to - from)) / radius;
    return arcsD(a, b, m, radius, radius, turn, (direction === 'ccw') === to < from ? 1 : 0);
  }
  if (isEllipse(shape)) {
    const { radiusX, radiusY, direction, center } = shape.ellipse;
    // The turn is in the ellipse's own parameter, which is what SVG's large-arc flag reads.
    const param = (p: Point) => Math.atan2((p.x - center.x) / radiusX, (center.y - p.y) / radiusY);
    const sign = direction === 'ccw' ? -1 : 1;
    const whole = (shape.ellipse.start - shape.ellipse.end) % 360 === 0 && Math.abs(to - from) >= 1 - 1e-12;
    const raw = wrapPositive(sign * Math.sign(to - from) * (param(b) - param(a)));
    return arcsD(a, b, m, radiusX, radiusY, whole ? 2 * Math.PI : raw, (direction === 'ccw') === to < from ? 1 : 0);
  }
  return polylineD(shape, from, to);
}

/** A pen lift between subpaths: its fraction along the path, and the points travel leaves and lands at either side. */
interface Lift {
  f: number;
  before: Point;
  after: Point;
}

const liftCache = new WeakMap<PathTrackShape, readonly Lift[]>();

/** The pen lifts along a path shape, ascending. */
function liftsOf(shape: PathTrackShape): readonly Lift[] {
  let lifts = liftCache.get(shape);
  if (!lifts) {
    const m = measurePath(shape.path);
    lifts = m && m.length > 0
      ? m.breaks.filter((k) => k.lift).map((k) => ({ f: k.s / m.length, before: k.before.point, after: k.after.point }))
      : [];
    liftCache.set(shape, lifts);
  }
  return lifts;
}

/** A 64-step polyline over `from..to`, starting a new subpath at each pen lift a path shape makes on the way. */
function polylineD(shape: TrackShape, from: number, to: number): string {
  const forward = to >= from;
  const lifts = isPath(shape) ? liftsOf(shape) : [];
  const ordered = forward ? lifts : [...lifts].reverse();
  const leave = (l: Lift) => (forward ? l.after : l.before);
  const atStart = ordered.find((l) => l.f === from);
  let d = `M ${pt(atStart ? leave(atStart) : shape.at(from).point)}`;
  let prev = from;
  for (let i = 1; i <= SAMPLES; i++) {
    const f = from + ((to - from) * i) / SAMPLES;
    let onLift = false;
    for (const l of ordered) {
      if (!(forward ? prev < l.f && l.f <= f : f <= l.f && l.f < prev)) continue;
      d += ` L ${pt(forward ? l.before : l.after)} M ${pt(leave(l))}`;
      onLift = l.f === f;
    }
    if (!onLift) d += ` L ${pt(shape.at(f).point)}`;
    prev = f;
  }
  return d;
}
