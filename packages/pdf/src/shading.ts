import { maxOf, minOf, boundsOfPath, type GlMat3, mat3, type Path } from '@weasel-js/geom';
import { type CommandPaint, type CommandPaintUnits, gradientGeometry, isGradientPaint } from '@weasel-js/paint';
import type { Rgba } from './color';
import type { DrawState, PageCtx } from './drawCommands';
import { type Gradient, type RampPiece, rampPieces } from './gradientRamp';
import { latin1Bytes } from './latin1';
import { num } from './num';
import { name, type PdfDict, PdfReal, type PdfRef, type PdfValue } from './objects';

type Box = { x0: number; y0: number; x1: number; y1: number };

/** What a gradient fill needs in the content stream once its clip is set. */
export interface PaintShading {
  shading: string;
  softMask: string | null;
  /** The fill's constant alpha: group alpha and any alpha every stop shares, the paint's opacity among it. */
  alpha: number;
  /** Paint space, before the gradient's own `transform`, to the current frame, or `null` when the two are the same. */
  matrix: GlMat3 | null;
}

const CONIC_WEDGES = 360;

/**
 * `paint` as a shading resource for a fill of `path`. `null` for a paint that is not a
 * gradient, and for one whose space has no inverse, which paints nothing.
 */
export function paintShading(ctx: PageCtx, paint: CommandPaint, state: DrawState, path: Path): PaintShading | null {
  if (!isGradientPaint(paint)) return null;
  const toFrame = shapeToFrame(ctx, paint, state);
  const toPaint = toFrame && mat3.invert(toFrame);
  if (!toFrame || !toPaint) return null;
  // Checked now: the opacity goes into the shading's functions, which are written after the page.
  num(paint.opacity ?? 1);
  const box = paintBox(path, toPaint);
  let pieces = rampPieces(paint, state.colorMatrix);
  // Paint space is drawn through `toFrame`, so its numbers are as fine as a coordinate there.
  const places = ctx.out.places(isIdentity(toFrame) ? undefined : mat3.toAffine(toFrame));
  // A zero-length segment paints the ramp's start everywhere, as the renderer does.
  if (paint.kind === 'linear-gradient' && paint.from.x === paint.to.x && paint.from.y === paint.to.y) {
    const start = pieces[0].c0;
    pieces = [{ lo: 0, hi: 1, c0: start, c1: start }];
  }
  const geometry = geometryOf(paint, box, places, domainOf(pieces));

  let alpha = state.alpha;
  const a0 = pieces[0].c0[3];
  const uniform = pieces.every((s) => s.c0[3] === a0 && s.c1[3] === a0);
  let softMask: string | null = null;
  if (uniform) alpha *= a0;
  else {
    const mask = writeShading(ctx, geometry, rampFunction(pieces, (c) => [c[3]]), 'DeviceGray');
    softMask = ctx.resources.softMask(writeMaskGroup(ctx, mask, box, places));
  }
  const color = writeShading(ctx, geometry, rampFunction(pieces, (c) => [c[0], c[1], c[2]]), 'DeviceRGB');
  return { shading: ctx.resources.shading(color), softMask, alpha, matrix: isIdentity(toFrame) ? null : toFrame };
}

/** Paint space to the current frame, resolving `units` as the renderer's `gradientSpaceInverse` does. */
export function paintToFrame(ctx: PageCtx, paint: { units?: CommandPaintUnits }, state: DrawState): GlMat3 | null {
  if (paint.units === 'local') {
    if (!state.paintFrame) return mat3.identity();
    const inverse = mat3.invert(state.frame);
    return inverse && mat3.multiply(inverse, state.paintFrame);
  }
  const fromPage = mat3.invert(state.transform);
  if (!fromPage) return null;
  return paint.units === 'world' && ctx.view ? mat3.multiply(fromPage, ctx.view) : fromPage;
}

/** {@link paintToFrame} from the space a gradient's radius and angle are in, before its `transform`, which is about its center. */
function shapeToFrame(ctx: PageCtx, paint: Gradient, state: DrawState): GlMat3 | null {
  const toFrame = paintToFrame(ctx, paint, state);
  if (!toFrame || paint.kind === 'linear-gradient' || paint.transform === undefined) return toFrame;
  const [a, b, c, d] = paint.transform;
  const { x, y } = paint.center;
  return mat3.multiply(toFrame, mat3.fromAffine([a, b, c, d, x - a * x - c * y, y - b * x - d * y]));
}

function isIdentity(m: GlMat3): boolean {
  return m[0] === 1 && m[1] === 0 && m[3] === 0 && m[4] === 1 && m[6] === 0 && m[7] === 0;
}

/** The path's bounds in paint space, grown a unit so nothing on the edge is left out. */
function paintBox(path: Path, toPaint: GlMat3): Box {
  const b = boundsOfPath(path);
  const corners = [
    mat3.transformPoint(toPaint, b.x, b.y),
    mat3.transformPoint(toPaint, b.x + b.width, b.y),
    mat3.transformPoint(toPaint, b.x, b.y + b.height),
    mat3.transformPoint(toPaint, b.x + b.width, b.y + b.height),
  ];
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return { x0: minOf(xs) - 1, y0: minOf(ys) - 1, x1: maxOf(xs) + 1, y1: maxOf(ys) + 1 };
}

/** The stretch of ramp positions `pieces` cover. */
function domainOf(pieces: readonly RampPiece[]): readonly [number, number] {
  return [pieces[0].lo, pieces[pieces.length - 1].hi];
}

/** The fewest decimals, four or more, that keep `edges` rising as written, read at single precision. */
function boundPlaces(edges: readonly number[]): number {
  const apart = (places: number) => {
    const written = edges.map((e) => Math.fround(Number(num(e, places))));
    return written.every((w, i) => i === 0 || w > written[i - 1]);
  };
  let places = 4;
  while (places < 100 && !apart(places)) places++;
  return places;
}

function rampFunction(pieces: readonly RampPiece[], channels: (c: Rgba) => number[]): PdfDict {
  const functions = pieces.map(
    (p): PdfDict => ({ FunctionType: 2, Domain: [0, 1], C0: channels(p.c0), C1: channels(p.c1), N: 1 }),
  );
  if (functions.length === 1) return functions[0];
  const domain = domainOf(pieces);
  const bounds = pieces.slice(0, -1).map((p) => p.hi);
  const places = boundPlaces([domain[0], ...bounds, domain[1]]);
  return {
    FunctionType: 3,
    Domain: domain,
    Functions: functions,
    Bounds: bounds.map((b) => new PdfReal(b, places)),
    Encode: pieces.flatMap(() => [0, 1]),
  };
}

type Geometry = { dict: PdfDict; data?: Uint8Array };

/** The shading's geometry, reaching from ramp position `t0` to `t1`. */
function geometryOf(paint: Gradient, box: Box, places: number, [t0, t1]: readonly [number, number]): Geometry {
  // At least three digits of `size`, so a ramp finer than a coordinate keeps an extent PDF can draw across.
  const fine = (vs: number[], size: number) => {
    const decimals = size > 0 ? Math.max(places, 3 - Math.floor(Math.log10(size))) : places;
    return vs.map((v) => new PdfReal(v, decimals));
  };
  const ends = { Domain: t0 === 0 && t1 === 1 ? undefined : [t0, t1], Extend: [true, true] };
  if (paint.kind === 'linear-gradient') {
    const { from, to } = paint;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const at = (t: number) => (t === 1 ? [to.x, to.y] : [from.x + t * dx, from.y + t * dy]);
    // An axis of no length paints nothing, and a ramp on one is a single color.
    const end = dx === 0 && dy === 0 ? [from.x + 1, from.y] : at(t1);
    return { dict: { ShadingType: 2, Coords: fine([...at(t0), ...end], Math.hypot(dx, dy)), ...ends } };
  }
  const { center, radius, angle } = gradientGeometry(paint);
  if (paint.kind === 'radial-gradient') {
    num(radius);
    // The renderer's fallback, and its test.
    const r = radius > 0 ? radius : 1e-4;
    return { dict: { ShadingType: 3, Coords: fine([center.x, center.y, 0, center.x, center.y, r * t1], r), ...ends } };
  }
  const reach = maxOf([box.x0, box.x1].flatMap((x) => [box.y0, box.y1].map((y) => Math.hypot(x - center.x, y - center.y))));
  return conicMesh(center, angle, reach * 1.01 + 1, places);
}

/**
 * Wedges about the center, each carrying its slice of the ramp as the function's input; the
 * center vertex takes the slice's midpoint, so a wedge strays at most half a slice from the
 * `atan` the renderer takes.
 */
function conicMesh(center: { x: number; y: number }, angle: number, r: number, places: number): Geometry {
  const x0 = center.x - r;
  const y0 = center.y - r;
  const data = new Uint8Array(CONIC_WEDGES * 3 * 11);
  const view = new DataView(data.buffer);
  const coord = (v: number, lo: number) => Math.round(Math.min(1, Math.max(0, (v - lo) / (2 * r))) * 0xffffffff);
  let at = 0;
  const vertex = (x: number, y: number, t: number) => {
    view.setUint8(at, 0);
    view.setUint32(at + 1, coord(x, x0));
    view.setUint32(at + 5, coord(y, y0));
    view.setUint16(at + 9, Math.round(t * 0xffff));
    at += 11;
  };
  const rim = (i: number) => {
    const a = angle + (2 * Math.PI * i) / CONIC_WEDGES;
    vertex(center.x + r * Math.cos(a), center.y + r * Math.sin(a), i / CONIC_WEDGES);
  };
  for (let i = 0; i < CONIC_WEDGES; i++) {
    vertex(center.x, center.y, (i + 0.5) / CONIC_WEDGES);
    rim(i);
    rim(i + 1);
  }
  return {
    dict: {
      ShadingType: 4,
      BitsPerCoordinate: 32,
      BitsPerComponent: 16,
      BitsPerFlag: 8,
      Decode: [...[x0, x0 + 2 * r, y0, y0 + 2 * r].map((v) => new PdfReal(v, places)), 0, 1],
    },
    data,
  };
}

function writeShading(ctx: PageCtx, g: Geometry, fn: PdfDict, colorSpace: string): PdfRef {
  const ref = ctx.objects.alloc();
  const dict: Record<string, PdfValue> = { ...g.dict, ColorSpace: name(colorSpace), Function: fn };
  if (g.data) ctx.objects.streamDeflated(ref, dict, g.data);
  else ctx.objects.set(ref, dict);
  return ref;
}

/** A luminosity group painting the gray alpha shading, for an ExtGState's `/SMask`. */
function writeMaskGroup(ctx: PageCtx, mask: PdfRef, box: Box, places: number): PdfRef {
  const ref = ctx.objects.alloc();
  const body = latin1Bytes('/Sh1 sh\n');
  ctx.objects.streamDeflated(
    ref,
    {
      Type: name('XObject'),
      Subtype: name('Form'),
      BBox: [box.x0, box.y0, box.x1, box.y1].map((v) => new PdfReal(v, places)),
      Group: { Type: name('Group'), S: name('Transparency'), CS: name('DeviceGray'), I: true },
      Resources: { Shading: { Sh1: mask } },
    },
    body,
  );
  return ref;
}
