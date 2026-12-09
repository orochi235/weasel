/**
 * Fluent builder for `PolygonPath`. Hides the `Uint8Array` / `Float32Array`
 * encoding behind move/line/curve/close calls and a final `build()`.
 *
 * Numeric capacity grows by doubling — typical for amortized O(1) push.
 *
 * Also exposes `rectPath` / `polygonFromPoints` shortcuts for the common
 * cases. `rectPath` returns the lighter `RectPath` subtype, not a polygon;
 * the others measure a shape far from 0 from an origin, as `autoOrigin` does.
 */

import { rectToContour, type Rect } from '../box';
import { forEachSegment, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { Path, PathFillRule, PathOpenFill, PolygonPath, RectPath } from '../path';
import type { CornerSpec } from './cornerSpec';
import { originFor } from './pathOrigin';

/** Fluent builder for `PolygonPath`; hides the `Uint8Array`/`Float32Array` encoding behind move/line/curve/close calls. */
export class PathBuilder {
  private cmds: number[] = [];
  private xs: number[] = [];
  private fillRule: PathFillRule = 'nonzero';
  private openFill: PathOpenFill | undefined;
  private corners: readonly (CornerSpec | null)[] | undefined;
  private origin: { x: number; y: number } | undefined;
  private auto = false;
  /** `setOrigin` was called, even with (0, 0), so `autoOrigin` picks none. */
  private originSet = false;
  /** The open subpath's start, in the path's own space. */
  private startX = 0;
  private startY = 0;
  /** The last command was `Z`, so the next drawing one opens a subpath. */
  private closed = false;

  /** Seed a builder with an existing `PolygonPath`, its fill settings, corners and origin. Useful for extending
   *  an in-flight path with another segment (e.g. appending a cubic to
   *  the end of a curve in response to a user action) without hand-
   *  reaching into the `commands` / `coords` typed arrays.
   *
   *  ```ts
   *  const next = PathBuilder.fromPath(current).curveTo(...).build();
   *  ```
   */
  static fromPath(path: PolygonPath): PathBuilder {
    const b = new PathBuilder();
    b.cmds = Array.from(path.commands);
    b.xs = Array.from(path.coords);
    b.fillRule = path.fillRule;
    b.openFill = path.openFill;
    b.corners = path.corners;
    if (path.origin) b.origin = { x: path.origin.x, y: path.origin.y };
    const ox = b.origin?.x ?? 0, oy = b.origin?.y ?? 0;
    forEachSegment(path.commands, path.coords, (cmd, ci, penX, penY, _i, opens) => {
      if (opens) { b.startX = penX + ox; b.startY = penY + oy; }
      if (cmd === PATH_M) { b.startX = path.coords[ci] + ox; b.startY = path.coords[ci + 1] + oy; }
      b.closed = cmd === PATH_Z;
    });
    return b;
  }

  /** A builder for a new path made from `like`'s geometry, as an effect writes one: `like`'s fill rule and
   *  open-fill rule (a rect's are the defaults), measured from an origin of its own ({@link autoOrigin}). */
  static like(like: Path): PathBuilder {
    const b = new PathBuilder().autoOrigin();
    if (like.kind === 'polygon') b.setFillRule(like.fillRule).setOpenFill(like.openFill);
    return b;
  }

  /**
   * Measure the coords from `(x, y)`, which the built path carries as its
   * `origin`: every point given before or after this call is still in the
   * path's own space, and is stored as its offset from the origin, taken in
   * doubles. Far from 0, an origin beside the shape is what keeps its
   * coordinates' fractions.
   */
  setOrigin(x: number, y: number): this {
    ({ cmds: this.cmds, xs: this.xs, corners: this.corners } = rebased(this.stored(), this.origin, x, y));
    this.origin = x === 0 && y === 0 ? undefined : { x, y };
    this.originSet = true;
    return this;
  }

  /**
   * At `build`, if no origin was set, measure the coords from the one
   * `originFor` picks for them: none while they stay within
   * `ORIGIN_THRESHOLD` of 0. For a producer whose points may land far out.
   */
  autoOrigin(): this {
    this.auto = true;
    return this;
  }

  private stored(): Stored {
    return { cmds: this.cmds, xs: this.xs, corners: this.corners };
  }

  private push(...pts: number[]): void {
    const ox = this.origin?.x ?? 0;
    const oy = this.origin?.y ?? 0;
    for (let i = 0; i < pts.length; i += 2) this.xs.push(pts[i] - ox, pts[i + 1] - oy);
  }

  setFillRule(rule: PathFillRule): this {
    this.fillRule = rule;
    return this;
  }

  /** Whether the built path's open subpaths fill. Unset, the engine default. */
  setOpenFill(rule: PathOpenFill | undefined): this {
    this.openFill = rule;
    return this;
  }

  moveTo(x: number, y: number): this {
    this.cmds.push(PATH_M);
    this.push(x, y);
    this.startX = x;
    this.startY = y;
    this.closed = false;
    return this;
  }

  /** After `close()`, a drawing command opens a subpath at the closed one's
   *  start, as SVG reads it; writing its `M` keeps every anchor walker
   *  counting that start as one anchor. A first drawing command measured from
   *  an origin starts at the path's own (0, 0), so it writes that `M` too. */
  private reopen(): void {
    if (this.closed) this.moveTo(this.startX, this.startY);
    else if (this.cmds.length === 0 && this.origin) this.moveTo(0, 0);
  }

  lineTo(x: number, y: number): this {
    this.reopen();
    this.cmds.push(PATH_L);
    this.push(x, y);
    return this;
  }

  /** Cubic bezier to (x, y) with control points (x1, y1) and (x2, y2). */
  curveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): this {
    this.reopen();
    this.cmds.push(PATH_C);
    this.push(x1, y1, x2, y2, x, y);
    return this;
  }

  /** Quadratic bezier to (x, y) with control point (x1, y1). */
  quadTo(x1: number, y1: number, x: number, y: number): this {
    this.reopen();
    this.cmds.push(PATH_Q);
    this.push(x1, y1, x, y);
    return this;
  }

  close(): this {
    this.cmds.push(PATH_Z);
    this.closed = true;
    return this;
  }

  build(): PolygonPath {
    let { cmds, xs, corners, origin } = this;
    if (this.auto && !this.originSet && !origin) {
      // Picked per build and never stored, so later points get their own pick.
      const o = originFor(xs);
      if (o) {
        ({ cmds, xs, corners } = rebased(this.stored(), undefined, o.x, o.y));
        origin = { x: o.x, y: o.y };
      }
    }
    return {
      kind: 'polygon',
      commands: new Uint8Array(cmds),
      coords: new Float32Array(xs),
      fillRule: this.fillRule,
      ...(this.openFill !== undefined ? { openFill: this.openFill } : {}),
      ...(corners ? { corners } : {}),
      ...(origin ? { origin: { ...origin } } : {}),
    };
  }
}

interface Stored {
  cmds: number[];
  xs: number[];
  corners: readonly (CornerSpec | null)[] | undefined;
}

/** `stored`, measured from `from`, measured from `(x, y)` instead. Shifted in doubles, as coords are float32 only once
 *  built. A first subpath with no `M` starts at stored 0, which would move with the origin, so it gains an `M` there,
 *  after any leading `Z`, which closes nothing; that `M` is an anchor, so the corner specs shift up one past it. */
function rebased(stored: Stored, from: { x: number; y: number } | undefined, x: number, y: number): Stored {
  const { cmds, xs, corners } = stored;
  const dx = (from?.x ?? 0) - x, dy = (from?.y ?? 0) - y;
  const out = xs.map((v, i) => v + (i % 2 === 0 ? dx : dy));
  const k = cmds.findIndex((c) => c !== PATH_Z);
  if (k < 0 || cmds[k] === PATH_M || (dx === 0 && dy === 0)) return { cmds: [...cmds], xs: out, corners };
  return {
    cmds: [...cmds.slice(0, k), PATH_M, ...cmds.slice(k)],
    xs: [dx, dy, ...out],
    corners: corners && [null, ...corners],
  };
}

/** Construct a `RectPath` (the fast-path subtype). */
export function rectPath(x: number, y: number, width: number, height: number): RectPath {
  return { kind: 'rect', x, y, width, height };
}

/** `path` as a command stream drawing the same outline. A rect becomes its four
 *  corners clockwise from `(x, y)`, the order `countPathAnchors` numbers them in. */
export function asPolygonPath(path: Path): PolygonPath {
  if (path.kind === 'polygon') return path;
  const c = rectToContour(path.x, path.y, path.width, path.height);
  const b = new PathBuilder().autoOrigin().moveTo(c[0], c[1]);
  for (let i = 2; i < c.length; i += 2) b.lineTo(c[i], c[i + 1]);
  return b.close().setFillRule('nonzero').build();
}

/** Build an open polyline from a flat list of points — the same geometry as
 *  {@link polygonFromPoints} without the closing edge. A freehand stroke and a
 *  measurement line want this; a region wants the closed one. */
export function polylineFromPoints(
  points: readonly { x: number; y: number }[],
): PolygonPath | RectPath {
  const b = new PathBuilder().autoOrigin();
  const first = points[0];
  if (!first) return b.build();
  b.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p) b.lineTo(p.x, p.y);
  }
  return b.build();
}

/** Build a closed polygon from a flat list of points. */
export function polygonFromPoints(
  points: readonly { x: number; y: number }[],
  opts: { fillRule?: PathFillRule } = {},
): PolygonPath {
  if (points.length === 0) {
    return {
      kind: 'polygon',
      commands: new Uint8Array(),
      coords: new Float32Array(),
      fillRule: opts.fillRule ?? 'nonzero',
    };
  }
  const b = new PathBuilder().autoOrigin();
  if (opts.fillRule) b.setFillRule(opts.fillRule);
  b.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) b.lineTo(points[i].x, points[i].y);
  b.close();
  return b.build();
}

/** Cubic-Bezier kappa for circular-quadrant approximation (<1% max error). */
const ELLIPSE_KAPPA = 0.5522847498307936;

/** Closed ellipse inscribed in `bounds`, as a 4-cubic-Bezier `PolygonPath`.
 *  Matches the geometry `useEllipseTool`'s overlay paints. */
export function ellipsePath(
  bounds: Rect,
): PolygonPath {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const rx = bounds.width / 2;
  const ry = bounds.height / 2;
  const ox = rx * ELLIPSE_KAPPA;
  const oy = ry * ELLIPSE_KAPPA;
  const b = new PathBuilder().autoOrigin();
  b.moveTo(cx + rx, cy);
  b.curveTo(cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry);
  b.curveTo(cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy);
  b.curveTo(cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry);
  b.curveTo(cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy);
  b.close();
  return b.build();
}

/** Closed regular n-gon centered at `center`, circumscribed by `radius`.
 *  `rotation` is in radians; default 0 puts the first vertex on the +x axis.
 *  Throws a `RangeError` unless `sides` is a whole number from 3 to 1,000,000. */
export function regularPolygonPath(
  center: { x: number; y: number },
  radius: number,
  sides: number,
  rotation = 0,
): PolygonPath {
  requireCount('regularPolygonPath', 'sides', sides, 3);
  const b = new PathBuilder().autoOrigin();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    const x = center.x + radius * Math.cos(a);
    const y = center.y + radius * Math.sin(a);
    if (i === 0) b.moveTo(x, y); else b.lineTo(x, y);
  }
  b.close();
  return b.build();
}

/** Closed n-pointed star centered at `center`, alternating `outerRadius` and
 *  `innerRadius` (default `outerRadius / 2`). `rotation` is in radians.
 *  Throws a `RangeError` unless `points` is a whole number from 2 to 1,000,000. */
export function starPath(
  center: { x: number; y: number },
  outerRadius: number,
  points = 5,
  innerRadius: number = outerRadius / 2,
  rotation = 0,
): PolygonPath {
  requireCount('starPath', 'points', points, 2);
  const b = new PathBuilder().autoOrigin();
  const n = points * 2;
  for (let i = 0; i < n; i++) {
    const a = rotation + (i / n) * Math.PI * 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const x = center.x + r * Math.cos(a);
    const y = center.y + r * Math.sin(a);
    if (i === 0) b.moveTo(x, y); else b.lineTo(x, y);
  }
  b.close();
  return b.build();
}

/** The most sides or points `regularPolygonPath` and `starPath` build. */
const MAX_SHAPE_COUNT = 1_000_000;

function requireCount(fn: string, name: string, n: number, min: number): void {
  if (!Number.isInteger(n) || n < min || n > MAX_SHAPE_COUNT) {
    throw new RangeError(`${fn}: ${name} must be a whole number from ${min} to ${MAX_SHAPE_COUNT}, got ${n}`);
  }
}

/** Open 2-vertex polyline from `a` to `b` — strokeable, not fillable. */
export function linePath(
  a: { x: number; y: number },
  b: { x: number; y: number },
): PolygonPath {
  const pb = new PathBuilder().autoOrigin();
  pb.moveTo(a.x, a.y);
  pb.lineTo(b.x, b.y);
  return pb.build();
}
