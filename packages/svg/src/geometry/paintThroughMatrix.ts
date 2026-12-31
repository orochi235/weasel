/**
 * Take a paint or stroke that SVG states in user space through the matrix its
 * element's geometry was baked with, so the two stay registered.
 */
import { isPatternPaint, type Paint, type StrokeNib, type VertexWidth } from '@weasel-js/paint';
import { paintToLocalUnits, placedPaintThrough } from '@weasel-js/renderer';
import { isNonUniform, multiply, uniformScaleOf, type Rect } from '@weasel-js/geom';
import { IDENTITY_MATRIX, type Matrix, type SvgPaint, type SvgStroke } from '../types';
import { deepEqual } from '@weasel-js/registry';
import { isIdentity } from './transform';
import { scaleStroke } from './metricScale';
import { carryUserScale } from './userScale';
import { headsThrough } from '../references/markerThrough';

export { isNonUniform, uniformScaleOf };

/** Whether `paint` is a gradient or pattern placed in coordinates, its node's or the document's, which
 *  a matrix moves, rather than one following the box it fills. */
export function isPlacedInCoordinates(paint: Paint): boolean {
  return inDocumentSpace(paint) || ('units' in paint && paint.units === 'local');
}

/** The box of the element a paint fills, in its own coordinates before `m`, where one is known. */
export type BoxOf = () => Rect | null;

/** A gradient or pattern placed in coordinates ({@link isPlacedInCoordinates}), keeping its
 *  `units`, with its geometry mapped through `m`. A `'bounds'`
 *  one follows the box by itself under a positive scale along the axes, a pattern's tiles scaling with it, flips
 *  its fractions under a mirror or a quarter turn, and under any other turn or
 *  skew is placed on `box` and mapped as one in coordinates. `onWarn` hears
 *  what `m` does to one that the paint cannot hold. `scale` is what a radius
 *  takes, `m`'s uniform scale where the caller has none more exact. */
export function fillThroughMatrix(
  fill: Paint, m: Matrix, onWarn?: (message: string) => void, box?: BoxOf, scale = uniformScaleOf(m),
): Paint {
  if (isBoxRelative(fill)) return boundsThroughMatrix(fill, m, onWarn, box, scale);
  if (!inDocumentSpace(fill)) return placedPaintThrough(fill, m, { onWarn, scale });
  // `placedPaintThrough` holds a paint in `'screen'` units still, which SVG has none of.
  const { units } = fill as { units?: string };
  const mapped = { ...placedPaintThrough({ ...fill, units: 'world' } as Paint, m, { onWarn, scale }) } as { units?: string };
  if (units === undefined) delete mapped.units;
  else mapped.units = units;
  return mapped as Paint;
}

/** Whether `paint` is a mesh gradient, a kind core registers rather than one of `Paint`'s own. */
const isMesh = (paint: Paint): boolean => (paint.kind as string | undefined) === 'mesh-gradient';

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

/** The matrix of `at`, an affine map given as a function. */
function matrixOf(at: (p: Point) => Point): Matrix {
  const o = at({ x: 0, y: 0 }), ex = at({ x: 1, y: 0 }), ey = at({ x: 0, y: 1 });
  return [ex.x - o.x, ex.y - o.y, ey.x - o.x, ey.y - o.y, o.x, o.y];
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
    // Only its box's corner follows by itself: its tiles, and how far its origin is from that corner, are lengths.
    if (isPatternPaint(fill)) {
      const linear: Matrix = [m[0], 0, 0, m[3], 0, 0];
      return isIdentity(linear) ? fill : { ...placedPaintThrough({ ...fill, units: 'local' } as Paint, linear), units: 'bounds' } as Paint;
    }
    // Read as placed in the unit box, whose fractions `at` maps.
    if (isMesh(fill)) return { ...placedPaintThrough({ ...fill, units: 'local' } as Paint, matrixOf(at)), units: 'bounds' } as Paint;
    return fill;
  }
  const frame = box?.();
  return frame ? fillThroughMatrix(paintToLocalUnits(fill, frame) as Paint, m, onWarn, undefined, scale) : fill;
}

/** Whether `paint` taken through `m` is another paint than `paint`: one that shapes on either side of `m` cannot share. */
export function movesPaint(paint: Paint, m: Matrix): boolean {
  if (isIdentity(m)) return false;
  return isPlacedInCoordinates(paint) || needsBox(paint, m) || !deepEqual(fillThroughMatrix(paint, m), paint);
}

const GRADIENTS = new Set(['linear-gradient', 'radial-gradient', 'conic-gradient', 'mesh-gradient']);

/** Whether `paint` is a gradient or pattern placed in the document's space: `'world'`, or `'screen'` or
 *  unstated, which a document has no screen for and reads as at an unmoved view. A `'local'` one is in its node's. */
export function inDocumentSpace(paint: Paint): boolean {
  if (!(GRADIENTS.has(paint.kind as string) || isPatternPaint(paint))) return false;
  const units = (paint as { units?: string }).units;
  return units !== 'local' && units !== 'bounds';
}

/** The paint kinds a def can hold in the document's space under a transform, by its `gradientTransform`. */
const HOLDABLE = new Set(['linear-gradient', 'radial-gradient', 'conic-gradient']);

/** Whether `paint` is placed in the document's space and of a kind a def can hold there (`SvgPaint.held`). */
export const holdsStill = (paint: Paint): boolean => HOLDABLE.has(paint.kind ?? '') && inDocumentSpace(paint);

/** A paint {@link inDocumentSpace} taken into the frame `back` maps the document into, keeping its
 *  `units`; any other paint as it is. */
export function documentPaintThrough(paint: Paint, back: Matrix, onWarn?: (message: string) => void): Paint {
  return inDocumentSpace(paint) ? fillThroughMatrix(paint, back, onWarn) : paint;
}

/** `paint`'s gradient or pattern through `m`; a paint of any other kind as it is. `box` answers the painted
 *  shape's bounds before `m`, asked only where a `'bounds'` paint's fractions cannot follow `m`; without it
 *  such a paint is left as it is. `scale` is `m`'s uniform scale, or a closer one where the caller knows it.
 *  `onWarn` hears what the mapped paint could not hold. */
export function paintThroughMatrix(
  paint: SvgPaint, m: Matrix, onWarn?: (message: string) => void, box?: BoxOf, scale = uniformScaleOf(m),
): SvgPaint {
  if (paint.kind !== 'gradient') return paint;
  // A held gradient keeps its coordinates, and the map into its element's takes `m` on.
  if (paint.held) return { ...paint, held: multiply(m, paint.held) };
  return { ...paint, paint: fillThroughMatrix(paint.paint, m, onWarn, box, scale) };
}

/** `paint` in its element's own coordinates: a held gradient's carried through the map it holds, unless that is
 *  the identity, which leaves them exactly as they are. */
export function settledPaint(paint: SvgPaint, onWarn?: (message: string) => void): SvgPaint {
  if (paint.kind !== 'gradient' || !paint.held) return paint;
  const { held, ...rest } = paint;
  return isIdentity(held) ? rest : paintThroughMatrix(rest, held, onWarn);
}

/** `paint` as a path node holds it (`SvgPaint.held`): a held gradient placed in its element's coordinates, and
 *  still held, at the identity, where the element is `framed`, since those are then the document's. */
export function heldIn(paint: SvgPaint, framed: boolean): SvgPaint {
  if (paint.kind !== 'gradient' || !paint.held) return paint;
  const placed = settledPaint(paint) as Extract<SvgPaint, { kind: 'gradient' }>;
  return framed ? { ...placed, held: IDENTITY_MATRIX } : placed;
}

/** `stroke` with its paint as {@link heldIn} gives it: the same stroke where that is unchanged, else a copy keeping
 *  the scale it was carried at. */
export function heldStrokeIn(stroke: SvgStroke, framed: boolean): SvgStroke {
  const paint = heldIn(stroke.paint, framed);
  return paint === stroke.paint ? stroke : carryUserScale(stroke, { ...stroke, paint });
}

/** `stroke` through `m`: its lengths at `m`'s uniform scale, or at `scale` where the caller knows it more exactly
 *  (the inverse of one it was carried through), and its paint, nib, per-vertex widths,
 *  and the heads that carry a drawing through `m`. */
export function strokeThroughMatrix(
  stroke: SvgStroke, m: Matrix, onWarn?: (message: string) => void, box?: BoxOf, scale = uniformScaleOf(m),
): SvgStroke {
  const scaled = scaleStroke(stroke, scale);
  return carryUserScale(stroke, {
    ...scaled,
    ...headsThrough(scaled, m),
    paint: paintThroughMatrix(stroke.paint, m, onWarn, box, scale),
    ...(scaled.nib ? { nib: nibThroughMatrix(scaled.nib, m) } : {}),
    ...(scaled.vertexWidths && m[0] * m[3] - m[1] * m[2] < 0 ? { vertexWidths: scaled.vertexWidths.map(mirroredWidth) } : {}),
  }, scale, m);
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
