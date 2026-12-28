/**
 * Draw commands as native `.lbx` objects: rectangles, open polylines, plain text boxes. Each mapper
 * returns undefined for a command it cannot state exactly, and the writer rasterizes that one.
 */
import { mat3, pathCommandCoordCount, PATH_L, PATH_M, type PolygonPath, maxOf, minOf } from '@weasel-js/geom';
import { placedMarkerCommands, resolveStrokeLengths, type PathDrawCommand, type TextDrawCommand } from '@weasel-js/renderer';
import { hasMarker } from '@weasel-js/paint';
import { lossesOf } from '@weasel-js/registry';
import { DEFAULT_TEXT_STYLE, paragraphDirection } from '@weasel-js/text';
import type { ArrowStyle, HorizontalAlignment, LabelObject, LineObject, RectObject, TextObject, VerticalAlignment } from 'bil-lbx';
import { RUN } from './coverage';
import { axisMap, fillColor, mitersAt, plainStroke, uniformScale, type DrawState, type PlainStroke } from './style';

const NO_PEN = { style: 'NULL' as const };
const NO_BRUSH = { style: 'NULL' as const };

/** Whether `cmd`'s stroke paints no line and still draws heads, each in a paint of its own, as drawn under `transform`. */
function drawsOnlyHeads({ path, stroke: raw }: PathDrawCommand, transform: DrawState['transform']): boolean {
  if (!raw || raw.paint !== undefined || !hasMarker(raw)) return false;
  const { cmd: { stroke }, spaces } = resolveStrokeLengths(transform, { kind: 'path', path, stroke: raw }, { quantize: false });
  return placedMarkerCommands(path, stroke, stroke.width ?? 1, undefined, spaces, 'own').length > 0;
}

/** An axis-aligned rect path, filled and stroked in solid colors, as a `draw:rect`. `[]` draws nothing. */
export function rectObject(cmd: PathDrawCommand, state: DrawState): RectObject[] | undefined {
  if (cmd.path.kind !== 'rect' || cmd.vertexColors) return undefined;
  const map = axisMap(state.transform);
  if (!map || drawsOnlyHeads(cmd, state.transform)) return undefined;
  const fill = fillColor(cmd.fill, state.alpha);
  if (fill === undefined) return undefined;
  const scale = cmd.stroke?.paint === undefined ? map.sx : uniformScale(map);
  if (scale === undefined) return undefined;
  const stroke = plainStroke(cmd.stroke, state.alpha, scale);
  if (stroke === undefined || (stroke && !mitersAt(stroke, Math.SQRT2))) return undefined;
  if (fill === null && stroke === null) return [];
  const { path } = cmd;
  const x = Math.min(path.x, path.x + path.width);
  const y = Math.min(path.y, path.y + path.height);
  const width = Math.abs(path.width);
  const height = Math.abs(path.height);
  // P-touch draws the pen inside the object's frame, so the frame reaches the stroke's outer edge.
  const grow = stroke === null ? 0 : stroke.align === 'center' ? stroke.width / 2 : stroke.align === 'outer' ? stroke.width : 0;
  return [{
    type: 'rect',
    shape: 'RECTANGLE',
    position: {
      x: x * map.sx + map.tx - grow,
      y: y * map.sy + map.ty - grow,
      width: width * map.sx + grow * 2,
      height: height * map.sy + grow * 2,
    },
    pen: stroke === null ? NO_PEN : { style: 'INSIDEFRAME', widthX: stroke.width, widthY: stroke.width, color: stroke.color },
    brush: fill === null ? NO_BRUSH : { style: 'SOLID', color: fill },
  }];
}

/** The points of a path made of one `M` and its `L`s, or undefined for curves, closes or more subpaths. */
function polylinePoints(path: PolygonPath): { x: number; y: number }[] | undefined {
  if (path.corners?.some((c) => c !== null)) return undefined;
  const ox = path.origin?.x ?? 0;
  const oy = path.origin?.y ?? 0;
  const points: { x: number; y: number }[] = [];
  let at = 0;
  for (let i = 0; i < path.commands.length; i++) {
    const code = path.commands[i]!;
    if (code !== (i === 0 ? PATH_M : PATH_L)) return undefined;
    points.push({ x: path.coords[at]! + ox, y: path.coords[at + 1]! + oy });
    at += pathCommandCoordCount(code);
  }
  return points.length >= 2 ? points : undefined;
}

// No end style reaches past the point, as a square cap does.
const ARROW_FOR_CAP: Record<'butt' | 'round', ArrowStyle> = { butt: 'SQUARE', round: 'ROUND' };

type Point = { x: number; y: number };

/** How many stroke widths the miter at corner `b` reaches, 1 / sin(θ / 2) at a corner of angle θ; infinite at a degenerate one. */
function miterRatio(a: Point, b: Point, c: Point): number {
  const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y;
  const lengths = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (!(lengths > 0)) return Infinity;
  return 1 / Math.sqrt(Math.max(0, (1 - (ux * vx + uy * vy) / lengths) / 2));
}

/** Whether every interior corner of `points` is drawn mitered, the join P-touch draws a polyline with. */
function cornersMiter(points: readonly Point[], stroke: PlainStroke): boolean {
  for (let i = 1; i < points.length - 1; i++) {
    if (!mitersAt(stroke, miterRatio(points[i - 1]!, points[i]!, points[i + 1]!))) return false;
  }
  return true;
}

/**
 * How far a line's pen reaches from point `i`, on each axis: the pen's half-widths, `widthX` across x and
 * `widthY` across y. At a `SQUARE` end, which stops at the point, only across the segment; at a `ROUND`
 * end the whole half on each axis; at a corner the miter's length. Any other end, or an end whose
 * segment has no length, takes the larger half on both axes, since its shape is not stated.
 */
function penReach(object: LineObject, i: number, hx: number, hy: number): { rx: number; ry: number } {
  const { points } = object;
  const last = points.length - 1;
  if (i > 0 && i < last) {
    const ratio = miterRatio(points[i - 1]!, points[i]!, points[i + 1]!);
    return { rx: hx * ratio, ry: hy * ratio };
  }
  const style = i === 0 ? object.arrowBegin : object.arrowEnd;
  if (style === 'ROUND') return { rx: hx, ry: hy };
  const a = points[i]!, b = points[i === 0 ? 1 : last - 1]!;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (style !== 'SQUARE' || !(length > 0)) {
    const h = Math.max(hx, hy);
    return { rx: h, ry: h };
  }
  // The segment's unit normal is (-dy, dx); the square end spans it.
  return { rx: hx * Math.abs(b.y - a.y) / length, ry: hy * Math.abs(b.x - a.x) / length };
}

/** The box an object's ink covers: its position, or for a line, every point widened by how far its pen reaches from it. */
export function inkBox(object: LabelObject): { x0: number; y0: number; x1: number; y1: number } {
  const p = object.position;
  if (object.type !== 'line') return { x0: p.x, y0: p.y, x1: p.x + p.width, y1: p.y + p.height };
  const { points } = object;
  const pen = !object.pen || object.pen.style === 'NULL' ? undefined : object.pen;
  const hx = (pen?.widthX ?? 0) / 2;
  const hy = (pen?.widthY ?? pen?.widthX ?? 0) / 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const { rx, ry } = points.length < 2 ? { rx: Math.max(hx, hy), ry: Math.max(hx, hy) } : penReach(object, i, hx, hy);
    const { x, y } = points[i]!;
    x0 = Math.min(x0, x - rx);
    x1 = Math.max(x1, x + rx);
    y0 = Math.min(y0, y - ry);
    y1 = Math.max(y1, y + ry);
  }
  return { x0, y0, x1, y1 };
}

/** An open polyline stroked in a solid color, unfilled, as a `draw:poly`. `[]` draws nothing. */
export function lineObject(cmd: PathDrawCommand, state: DrawState): LineObject | [] | undefined {
  if (cmd.path.kind !== 'polygon' || cmd.vertexColors || cmd.fill?.paint !== undefined) return undefined;
  const map = axisMap(state.transform);
  const scale = map && uniformScale(map);
  if (!map || scale === undefined) return undefined;
  const local = polylinePoints(cmd.path);
  const stroke = plainStroke(cmd.stroke, state.alpha, scale);
  // No pen and no heads of their own: nothing paints.
  if (local && stroke === null && !(cmd.stroke && hasMarker(cmd.stroke))) return [];
  if (!local || !stroke || stroke.align !== 'center' || stroke.cap === 'square') return undefined;
  const points = local.map((p) => {
    const [x, y] = mat3.transformPoint(state.transform, p.x, p.y);
    return { x, y };
  });
  if (!cornersMiter(points, stroke)) return undefined;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = minOf(xs);
  const y = minOf(ys);
  const arrow = ARROW_FOR_CAP[stroke.cap];
  return {
    type: 'line',
    position: { x, y, width: maxOf(xs) - x, height: maxOf(ys) - y },
    points,
    arrowBegin: arrow,
    arrowEnd: arrow,
    pen: { style: 'SOLID', widthX: stroke.width, widthY: stroke.width, color: stroke.color },
    brush: NO_BRUSH,
  };
}

// UAX #14's mandatory breaks, which P-touch writes as one `\n` each.
const HARD_BREAK = /\r\n|[\r\u000b\u000c\u0085\u2028\u2029]/g;
// What XML 1.0 cannot carry even escaped: most C0 controls, lone surrogates, U+FFFE and U+FFFF.
const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udfff]/u;
// In an attribute, which a font name is written in, a reader also turns a tab or a break into a space.
const NOT_XML_ATTR = /[\u0000-\u001f\ufffe\uffff]|[\ud800-\udfff]/u;

const H_ALIGN: Record<string, HorizontalAlignment> = { left: 'LEFT', start: 'LEFT', center: 'CENTER', right: 'RIGHT', end: 'RIGHT', justify: 'JUSTIFY' };
const V_ALIGN: Record<string, VerticalAlignment> = { top: 'TOP', center: 'CENTER', bottom: 'BOTTOM' };

/**
 * Text in one face, size and solid color, laid in a box of known size, as a `text:text`. P-touch
 * sets it again with its own copy of the face, so the lines can break where the canvas did not.
 */
export function textObject(cmd: TextDrawCommand, state: DrawState): TextObject | [] | undefined {
  const map = axisMap(state.transform);
  const scale = map && uniformScale(map);
  const boxWidth = cmd.width ?? cmd.maxWidth;
  if (!map || scale === undefined || boxWidth === undefined || cmd.height === undefined) return undefined;
  // A box states one width, which P-touch both aligns in and wraps at.
  if (Number.isFinite(cmd.maxWidth) && cmd.maxWidth !== boxWidth) return undefined;
  if (cmd.runs.length === 0) return undefined;
  // P-touch draws all of a box's text.
  if (cmd.inkCells) return undefined;
  const [first] = cmd.runs;
  // A text box has one color; a run with no fill paints nothing, so a box of only those is no object at all.
  if (cmd.runs.every((run) => fillColor(run.fill, state.alpha) === null && lossesOf(RUN, run).length === 0)) return [];
  let color: string | undefined;
  for (const run of cmd.runs) {
    if (run.fontFamily !== first!.fontFamily || run.fontSize !== first!.fontSize) return undefined;
    if (run.fontWeight !== first!.fontWeight || run.fontStyle !== first!.fontStyle) return undefined;
    if (run.underline !== first!.underline || run.strikethrough !== first!.strikethrough) return undefined;
    if (lossesOf(RUN, run).length > 0) return undefined;
    const hex = fillColor(run.fill, state.alpha);
    if (!hex || (color !== undefined && hex !== color)) return undefined;
    color = hex;
  }
  const data = cmd.runs.map((run) => run.text).join('').replace(HARD_BREAK, '\n');
  if (NOT_XML.test(data) || NOT_XML_ATTR.test(first!.fontFamily)) return undefined;
  // P-touch spaces lines and tab stops its own way, which only the defaults are taken to match.
  // A lone line's half-leading moves it too, except in a centered box, where it cancels.
  const spacingShows = data.includes('\n') || Number.isFinite(cmd.maxWidth) || (cmd.verticalAlign ?? 'top') !== 'center';
  if (spacingShows && (cmd.style.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight) !== DEFAULT_TEXT_STYLE.lineHeight) return undefined;
  if (data.includes('\t') && (cmd.style.tabSize ?? DEFAULT_TEXT_STYLE.tabSize) !== DEFAULT_TEXT_STYLE.tabSize) return undefined;
  // Only text the canvas lays out left to right is an object: `start` and `end` map to LEFT and RIGHT.
  const direction = cmd.direction ?? cmd.style.direction ?? 'auto';
  if (data.split('\n').some((line) => paragraphDirection(line, direction) === 'rtl')) return undefined;
  const align = cmd.align ?? cmd.style.align ?? DEFAULT_TEXT_STYLE.align;
  // The canvas sets a line it does not spread by `align`; P-touch sets a justified box's at the left.
  const spreads = (cmd.justify || align === 'justify') && Number.isFinite(cmd.maxWidth);
  if (spreads && H_ALIGN[align] !== 'LEFT' && align !== 'justify') return undefined;
  return {
    type: 'text',
    position: { x: cmd.x * map.sx + map.tx, y: cmd.y * map.sy + map.ty, width: boxWidth * scale, height: cmd.height * scale },
    font: { name: first!.fontFamily, size: first!.fontSize * scale, weight: first!.fontWeight, italic: first!.fontStyle === 'italic' },
    textStyle: { color, underline: first!.underline ? 1 : 0, strikeout: first!.strikethrough ? 1 : 0 },
    control: 'FIXEDFRAME',
    shrink: false,
    autoLF: Number.isFinite(cmd.maxWidth),
    horizontalAlignment: spreads ? 'JUSTIFY' : (H_ALIGN[align === 'justify' ? 'left' : align] ?? 'LEFT'),
    verticalAlignment: V_ALIGN[cmd.verticalAlign ?? 'top'] ?? 'TOP',
    data,
  };
}
