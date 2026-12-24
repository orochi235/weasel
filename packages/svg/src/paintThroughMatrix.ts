/**
 * Take a paint or stroke that SVG states in user space through the matrix its
 * element's geometry was baked with, so the two stay registered.
 */
import { isPatternPaint, paintToLocalUnits, type Paint, type StrokeNib, type VertexWidth } from '@weasel-js/core';
import type { MeshGradientPaint } from '@weasel-js/core/mesh';
import type { Rect } from '@weasel-js/geom';
import type { Matrix, SvgPaint, SvgStroke } from './types';
import { applyMatrix } from './transform';
import { scaleStroke } from './metricScale';
import { carryUserScale } from './userScale';

/** `sqrt(|det|)`: the factor a length takes under `m`, exact when `m` scales
 *  both axes alike. */
export function uniformScaleOf(m: Matrix): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}

/** Does `m` scale one axis more than the other, or skew? */
export function isNonUniform(m: Matrix): boolean {
  const [a, b, c, d] = m;
  const n = Math.hypot(a, b, c, d);
  // A similarity's columns are perpendicular and equally long.
  return Math.abs(a * c + b * d) > 1e-4 * n * n
    || Math.abs(Math.hypot(a, b) - Math.hypot(c, d)) > 1e-4 * n;
}

/** Whether `paint` is a gradient or pattern placed in coordinates (`units: 'world'` or `'local'`), which
 *  a matrix moves, rather than one following the box it fills. */
export function isPlacedInCoordinates(paint: Paint): boolean {
  return 'units' in paint && (paint.units === 'world' || paint.units === 'local');
}

/** The box of the element a paint fills, in its own coordinates before `m`, where one is known. */
export type BoxOf = () => Rect | null;

/** A gradient or pattern placed in coordinates (`units: 'world'`, or
 *  `'local'` to its node) with its geometry mapped through `m`. A `'bounds'`
 *  one follows the box by itself under a positive scale along the axes, flips
 *  its fractions under a mirror or a quarter turn, and under any other turn or
 *  skew is placed on `box` and mapped as one in coordinates. `onWarn` hears
 *  what `m` does to one that the paint cannot hold. `scale` is what a radius
 *  takes, `m`'s uniform scale where the caller has none more exact. */
export function fillThroughMatrix(
  fill: Paint, m: Matrix, onWarn?: (message: string) => void, box?: BoxOf, scale = uniformScaleOf(m),
): Paint {
  if (isBoxRelative(fill)) return boundsThroughMatrix(fill, m, onWarn, box, scale);
  if (!isPlacedInCoordinates(fill)) return fill;
  const at = (p: Point): Point => applyMatrix(m, p.x, p.y);
  if (isMesh(fill)) return meshThrough(fill, at);
  if (isPatternPaint(fill)) {
    const [a, b, c, d] = fill.transform ?? [1, 0, 0, 1];
    const transform = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d] as const;
    const { transform: _t, origin: _o, ...rest } = fill;
    const origin = at(fill.origin ?? { x: 0, y: 0 });
    const identity = transform[0] === 1 && transform[1] === 0 && transform[2] === 0 && transform[3] === 1;
    return { ...rest, ...(origin.x === 0 && origin.y === 0 ? {} : { origin }), ...(identity ? {} : { transform }) };
  }
  const similar = !isNonUniform(m);
  if (fill.kind === 'linear-gradient') {
    return { ...fill, from: at(fill.from), to: similar ? at(fill.to) : linearEnd(fill.from, fill.to, m) };
  }
  if (fill.kind === 'radial-gradient') {
    if (stretchesRadial(fill, m)) onWarn?.('a radial gradient under a skew or non-uniform scale is painted circular, at the uniform part of its radius');
    return { ...fill, center: at(fill.center), radius: fill.radius * scale };
  }
  if (fill.kind === 'conic-gradient') {
    if (!similar || m[0] * m[3] - m[1] * m[2] < 0) {
      onWarn?.('a conic gradient under a skew, a non-uniform scale or a mirror keeps its sweep as drawn, turned only');
    }
    return { ...fill, center: at(fill.center), angle: fill.angle + Math.atan2(m[1], m[0]) };
  }
  return fill;
}

/** Whether `paint` is a mesh gradient, a kind core registers rather than one of `Paint`'s own. */
const isMesh = (paint: Paint): boolean => (paint.kind as string | undefined) === 'mesh-gradient';

/** `fill`, a mesh gradient, with every point of its patches moved by `at`: exact for any affine map. One read from a
 *  document may lack its patches, as the renderer allows. */
function meshThrough(fill: Paint, at: (p: Point) => Point): Paint {
  const mesh = fill as unknown as Partial<MeshGradientPaint>;
  return { ...mesh, patches: (mesh.patches ?? []).map((patch) => ({ ...patch, points: patch.points.map(at) })) } as unknown as Paint;
}

const isBoxRelative = (paint: Paint): boolean => 'units' in paint && paint.units === 'bounds';

type Point = { x: number; y: number };

/** How `m` moves a point given as fractions of a box to fractions of the moved box, where it
 *  keeps the box's edges along the axes; `null` for a turn or skew that does not. */
function boxFractionsThrough(m: Matrix): ((p: Point) => Point) | null {
  const [a, b, c, d] = m;
  const tiny = 1e-9 * Math.hypot(a, b, c, d);
  if (Math.abs(b) <= tiny && Math.abs(c) <= tiny) {
    return (p) => ({ x: a < 0 ? 1 - p.x : p.x, y: d < 0 ? 1 - p.y : p.y });
  }
  if (Math.abs(a) <= tiny && Math.abs(d) <= tiny) {
    return (p) => ({ x: c < 0 ? 1 - p.y : p.y, y: b < 0 ? 1 - p.x : p.x });
  }
  return null;
}

/** Whether `m` takes `paint`, a `'bounds'` one, somewhere its box fractions cannot follow. */
export function needsBox(paint: Paint, m: Matrix): boolean {
  if (!isBoxRelative(paint)) return false;
  const axial = boxFractionsThrough(m) !== null;
  return !axial || (paint.kind !== 'linear-gradient' && paint.kind !== 'radial-gradient' && !isMesh(paint) && !(m[0] > 0 && m[3] > 0));
}

/** Whether `m` makes an ellipse of `paint`, a radial gradient placed in coordinates or one it places there:
 *  a shape the paint cannot hold, so only a frame keeps it (`needsFrame`). */
export function stretchesRadial(paint: Paint, m: Matrix): boolean {
  return paint.kind === 'radial-gradient' && isNonUniform(m) && (isPlacedInCoordinates(paint) || needsBox(paint, m));
}

function boundsThroughMatrix(fill: Paint, m: Matrix, onWarn: ((message: string) => void) | undefined, box: BoxOf | undefined, scale: number): Paint {
  if (!needsBox(fill, m)) {
    const at = boxFractionsThrough(m)!;
    if (fill.kind === 'linear-gradient') return { ...fill, from: at(fill.from), to: at(fill.to) };
    if (fill.kind === 'radial-gradient') return { ...fill, center: at(fill.center) };
    if (isMesh(fill)) return meshThrough(fill, at);
    return fill;
  }
  const frame = box?.();
  return frame ? fillThroughMatrix(paintToLocalUnits(fill, frame) as Paint, m, onWarn, undefined, scale) : fill;
}

/** Where a linear gradient from `from` to `to` ends once `m` maps it: its
 *  isolines stay lines, but under a skew or a non-uniform scale they no longer
 *  stand square to the mapped `from`–`to`, so the end is found from them. */
function linearEnd(from: { x: number; y: number }, to: { x: number; y: number }, m: Matrix): { x: number; y: number } {
  const [a, b, c, d] = m;
  const det = a * d - b * c;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy;
  const start = applyMatrix(m, from.x, from.y);
  if (det === 0 || len2 === 0) return applyMatrix(m, to.x, to.y);
  // The gradient's direction through the inverse transpose of `m`'s linear part.
  const wx = (d * dx - b * dy) / det / len2;
  const wy = (-c * dx + a * dy) / det / len2;
  const w2 = wx * wx + wy * wy;
  return { x: start.x + wx / w2, y: start.y + wy / w2 };
}

const GRADIENTS = new Set(['linear-gradient', 'radial-gradient', 'conic-gradient', 'mesh-gradient']);

/** Whether `paint` is a gradient or pattern placed in the document's space: `'world'`, or `'screen'` or
 *  unstated, which a document has no screen for and reads as at an unmoved view. A `'local'` one is in its node's. */
export function inDocumentSpace(paint: Paint): boolean {
  if (!(GRADIENTS.has(paint.kind as string) || isPatternPaint(paint))) return false;
  const units = (paint as { units?: string }).units;
  return units !== 'local' && units !== 'bounds';
}

/** A paint {@link inDocumentSpace} taken into the frame `back` maps the document into, keeping its
 *  `units`; any other paint as it is. */
export function documentPaintThrough(paint: Paint, back: Matrix, onWarn?: (message: string) => void): Paint {
  if (!inDocumentSpace(paint)) return paint;
  const units = (paint as { units?: string }).units;
  const mapped = fillThroughMatrix({ ...paint, units: 'world' } as Paint, back, onWarn) as { units?: string };
  if (units === undefined) delete mapped.units;
  else mapped.units = units;
  return mapped as Paint;
}

/** `paint`'s gradient or pattern through `m`; a paint of any other kind as it is. `box` answers the painted
 *  shape's bounds before `m`, asked only where a `'bounds'` paint's fractions cannot follow `m`; without it
 *  such a paint is left as it is. `scale` is `m`'s uniform scale, or a closer one where the caller knows it.
 *  `onWarn` hears what the mapped paint could not hold. */
export function paintThroughMatrix(
  paint: SvgPaint, m: Matrix, onWarn?: (message: string) => void, box?: BoxOf, scale = uniformScaleOf(m),
): SvgPaint {
  return paint.kind === 'gradient' ? { ...paint, paint: fillThroughMatrix(paint.paint, m, onWarn, box, scale) } : paint;
}

/** `stroke` through `m`: its lengths at `m`'s uniform scale, or at `scale` where the caller knows it more exactly
 *  (the inverse of one it was carried through), and its paint, nib and per-vertex widths through `m`. */
export function strokeThroughMatrix(
  stroke: SvgStroke, m: Matrix, onWarn?: (message: string) => void, box?: BoxOf, scale = uniformScaleOf(m),
): SvgStroke {
  const scaled = scaleStroke(stroke, scale);
  return carryUserScale(scaled, {
    ...scaled,
    paint: paintThroughMatrix(stroke.paint, m, onWarn, box, scale),
    ...(scaled.nib ? { nib: nibThroughMatrix(scaled.nib, m) } : {}),
    ...(scaled.vertexWidths && m[0] * m[3] - m[1] * m[2] < 0 ? { vertexWidths: scaled.vertexWidths.map(mirroredWidth) } : {}),
  });
}

/** A vertex width under a mirror, which carries each edge to the path's other side. */
const mirroredWidth = (w: VertexWidth): VertexWidth => (typeof w === 'object' ? { left: w.right, right: w.left } : w);

/** `nib` with its edge turned as `m` turns the geometry. Its angle is counterclockwise on a y-down
 *  screen, so the edge points along `(cos, -sin)`. */
function nibThroughMatrix(nib: StrokeNib, m: Matrix): StrokeNib {
  const ex = Math.cos(nib.angle), ey = -Math.sin(nib.angle);
  const x = m[0] * ex + m[2] * ey, y = m[1] * ex + m[3] * ey;
  if (x === 0 && y === 0) return nib;
  return { ...nib, angle: Math.atan2(-y, x) };
}
