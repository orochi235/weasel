import { joinPaths, type Path, type PolygonPath, splitByClosure, splitSubpaths } from '@weasel-js/geom';
import {
  type CommandPaint, type CommandStroke, dashPattern, hasMarker, dashPhase, isSolidPaint, type Stroke,
} from '@weasel-js/paint';
import { lossesOf } from '@weasel-js/registry';
import { type DrawCommand, placedMarkerCommands, resolveStrokeLengths, type ResolvedCommandStroke } from '@weasel-js/renderer';
import {
  dashRunLength, type StrokeSpaces, trimPathEnds, strokeInsets, strokeToPath, trimmedPath, trimmedRuns, withoutHeadsApart,
} from '@weasel-js/stroke';
import { solidColor } from './color';
import { NATIVE_STROKE, VERTEX_COLORS } from './coverage';
import { type DrawState, type PageCtx, skip, writeParts } from './drawCommands';
import { NonFiniteNumber, num } from './num';
import { pathOps } from './pathOps';

const CAPS = { butt: 0, round: 1, square: 2 } as const;
const JOINS = { miter: 0, round: 1, bevel: 2 } as const;

/** Whether PDF's own stroke operator draws this stroke as the renderer would. */
export function isNative(stroke: CommandStroke): boolean {
  return lossesOf(NATIVE_STROKE, stroke).length === 0;
}

/**
 * The line style operators for a native stroke; the caller sets its color.
 * `length` is the stroked path's, from `dashRunLength`, so a dash too fine for
 * it goes solid here as it does in the renderer.
 */
export function strokeStyleOps(ctx: PageCtx, stroke: CommandStroke, width: number, length?: number, phase = 0): void {
  const { out } = ctx;
  lineWidthOp(ctx, width);
  out.op('J', CAPS[stroke.cap ?? 'butt']);
  out.op('j', JOINS[stroke.join ?? 'miter']);
  // PDF refuses a limit below 1; the renderer bevels every corner under one, as a limit of 1 does.
  out.op('M', Math.max(1, stroke.miterLimit ?? 4));
  // PDF draws nothing for an all-zero dash and rejects a negative one; the renderer strokes both solid.
  // A non-finite one never gets here: no line is drawn for it.
  const dash = dashPattern(stroke.dash, length);
  if (dash === 'solid' || dash === 'non-finite') return;
  let places = out.places();
  const written = dash.map((d) => num(d, places));
  // Dashes too fine to write are all zero in PDF, which draws no line; the renderer draws them as good as solid.
  if (written.every((d) => d === '0')) return;
  for (const [i, d] of dash.entries()) {
    if (d > 0 && written[i] === '0') places = Math.max(places, Math.ceil(-Math.log10(d)));
  }
  // Wrapped into one cycle, as the renderer's dasher reads it; PDF has no rule for a negative phase.
  // The offset is read on its own first, so a non-finite one counts as 0 and keeps the cut's phase.
  const offset = dashPhase(dash, stroke.dashOffset ?? 0);
  out.op('d', `[${dash.map((d) => num(d, places)).join(' ')}]`, num(dashPhase(dash, phase + offset), places));
}

/** `w` for a positive `width`. PDF draws `0 w` as a device-pixel hairline, so a width too fine to write is written as the finest one that is not zero. */
export function lineWidthOp(ctx: PageCtx, width: number): void {
  ctx.out.op('w', Math.max(width, 10 ** -ctx.out.places()));
}

/** `raw` with its `{ px }` lengths resolved at the exact scale of `state`, and its width as a number. */
export function resolveStroke<S extends CommandStroke>(
  path: Path,
  raw: S,
  state: DrawState,
): { stroke: ResolvedCommandStroke<S>; width: number; spaces: StrokeSpaces } {
  const { cmd, spaces } = resolveStrokeLengths(state.transform, { kind: 'path', path, stroke: raw }, { quantize: false });
  const width = typeof cmd.stroke.width === 'number' ? cmd.stroke.width : 1;
  // Dropped and reported with its command, as any other number PDF cannot write.
  if (!Number.isFinite(width)) throw new NonFiniteNumber(`pdf: cannot write non-finite stroke width ${width}`);
  return { stroke: cmd.stroke, width, spaces };
}

function writeNative(ctx: PageCtx, path: Path, stroke: CommandStroke, state: DrawState, width: number): void {
  const paint = stroke.paint;
  const cut = trimmedPath(path, stroke.trim);
  // The renderer draws no line for a non-finite dash, and still draws its heads.
  if (!paint || !isSolidPaint(paint) || !cut || dashPattern(stroke.dash) === 'non-finite') return;
  const { rgb, alpha } = solidColor(paint, state);
  const { out } = ctx;
  out.op('q');
  out.op('gs', `/${ctx.resources.extGState(alpha, alpha)}`);
  out.op('RG', ...rgb);
  const insets = strokeInsets(stroke as Stroke, width);
  // The untrimmed length left by the heads' insets decides a dash too fine to draw, as it does in the renderer.
  const shafts = stroke.dash ? shaftOf(path, insets.start, insets.end) : null;
  const length = stroke.dash ? (shafts ? dashRunLength(shafts) : 0) : undefined;
  for (const run of trimmedRuns(cut, { dashed: stroke.dash !== undefined, byClosed: true })) {
    const shaft = run.fromClosed ? run.path : shaftOf(run.path, insets.start, insets.end);
    // PDF has no painting operator for no path.
    if (!shaft || (shaft.kind === 'polygon' && shaft.commands.length === 0)) continue;
    strokeStyleOps(ctx, stroke, width, length, run.dashPhase);
    pathOps(out, shaft, 'all');
    out.op('S');
  }
  out.op('Q');
}

/** `path` with each open subpath cut back for the heads the line stops short
 *  of, as the renderer's ribbon is; `null` when nothing of it is left. */
function shaftOf(path: Path, start: number, end: number): Path | null {
  if (!(start > 0) && !(end > 0)) return path;
  const subs = path.kind === 'polygon' ? splitSubpaths(path) : [path];
  const kept = subs.flatMap((sub) => {
    if (sub.kind !== 'polygon' || splitByClosure(sub).open === null) return [sub];
    return trimPathEnds(sub, start, end) ?? [];
  });
  return kept.length === 0 ? null : kept.length === 1 ? kept[0] : joinPaths(kept as PolygonPath[]);
}

/**
 * Strokes `path`: natively where PDF draws it as the renderer does, otherwise by
 * filling the stroke's outline, which also carries gradient paints. Marker heads
 * follow as their own commands. An outline holds the heads painted only in the
 * line's paint; a head with any part in a paint of its own is left out of it and
 * follows whole, fill before outline, as the renderer paints it. Answers what the
 * stream holds of it, or `null` for all.
 */
export async function writeStroke(
  ctx: PageCtx, path: Path, rawStroke: CommandStroke, state: DrawState,
): Promise<DrawCommand[] | null> {
  if (!rawStroke.paint) {
    // SVG draws a stroke's heads whatever its line paints.
    if (!hasMarker(rawStroke)) return null;
    const { stroke, width, spaces } = resolveStroke(path, rawStroke, state);
    return writeParts(ctx, placedMarkerCommands(path, stroke, width, undefined, spaces), state);
  }
  const { stroke, width, spaces } = resolveStroke(path, { ...rawStroke, paint: rawStroke.paint as CommandPaint }, state);
  if (!(width > 0)) return null;
  const squarePoint = stroke.cap === 'square' && path.kind === 'polygon' && splitSubpaths(path).some((sub) => dashRunLength(sub) === 0);
  const native = isNative(stroke) && isSolidPaint(stroke.paint) && !squarePoint
    && !spaces.ribbon && !spaces.start && !spaces.end;
  const heads = hasMarker(stroke) ? placedMarkerCommands(path, stroke, width, undefined, spaces, native ? 'all' : 'own') : [];
  const outline = (): DrawCommand[] =>
    [{ kind: 'path', path: strokeToPath(path, withoutHeadsApart(stroke as Stroke), { markers: 'line', spaces }), fill: { paint: stroke.paint } }];
  let lineLeft: DrawCommand[] | null = null;
  if (native) writeNative(ctx, path, stroke, state, width);
  else {
    if (stroke.vertexColors?.length) skip(ctx, VERTEX_COLORS);
    lineLeft = await writeParts(ctx, outline(), state);
  }
  const headsLeft = await writeParts(ctx, heads, state);
  return lineLeft || headsLeft ? [...(lineLeft ?? outline()), ...(headsLeft ?? heads)] : null;
}
