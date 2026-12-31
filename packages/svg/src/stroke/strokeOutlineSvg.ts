/**
 * A stroke SVG cannot draw natively — one whose width varies (per-vertex
 * widths, a nib, or both), or one aligned inside or outside its edge — written
 * as its outline.
 *
 * The path is written with its stroke attributes as usual but at
 * `stroke-width="0"`, which SVG draws as no stroke, and the real width, the
 * per-vertex widths, the nib, the alignment, and the trim ride in the private namespace. Straight after
 * it comes the stroke's outline as a filled path in the stroke's paint, marked
 * so the parser drops it and reads the stroke back off the path instead. The
 * outline draws the marker heads, a head with a paint of its own as elements
 * after it marked the same (`headParts`), so the path carries its markers in the
 * private namespace, where no viewer draws them a second time. A node with an
 * opacity wraps the two in one group holding it, so they composite as one
 * layer, and a node with an id in one the id names, so what is set on the id
 * reaches all the node draws.
 *
 * A see-through stroke SVG would draw as more than one element (markers over
 * several subpaths, or a trim cut into runs) is written as its outline too,
 * so it blends once where its parts overlap, as the renderer draws it: see
 * `outlinedStroke.ts`, which decides which strokes are outlined.
 */
import {
  dashPattern, isSolidPaint, vertexHalfWidths, type Paint, type Stroke, type VertexWidth,
} from '@weasel-js/paint';
import { paintToLocalUnits } from '@weasel-js/renderer';
import { boundsOfPath, pathToD, type Path } from '@weasel-js/geom';
import { WEASEL_NS_PREFIX, weaselAttr } from '../read/svgTag';
import { setsOwn } from '../cascade/cascade';
import { corePaint } from '../paint/readPaint';
import { headParts, withoutHeadsApart, type HeadPart, type StrokeToPathOptions, strokeToPath } from '@weasel-js/stroke';
import { formatMatrix, trimNumber } from '../geometry/transform';
import { instanceParentOf } from '../cascade/useInstances';
import type { Matrix, SvgGroupNode, SvgInherits, SvgNode, SvgPaint, SvgStroke } from '../types';

const VERTEX_WIDTHS = 'vertex-widths';
const NIB = 'nib';
const JOIN_THRESHOLD = 'varying-width-join-threshold';
const ALIGN = 'stroke-align';
const TRIM = 'stroke-trim';
const DASH = 'stroke-dasharray';
const WIDTH = 'stroke-width';
const ROLE = 'role';
const OUTLINE = 'stroke-outline';
const MARKS = 'stroke-marks';
const GROUP = 'stroke-group';
const MARKER_ATTR = /^(marker-(?:start|mid|end))=/;
/** An entry, or one side of a pair, that falls back to the stroke's `width`. */
const UNSET = '-';
/** Between a pair's left and right edge distances. */
const SIDES = '/';

/** Whether `stroke` is written as an outline. */
export function writesOutline(stroke: SvgStroke | undefined): boolean {
  return (stroke?.vertexWidths?.length ?? 0) > 0 || stroke?.nib !== undefined
    || stroke?.align === 'inner' || stroke?.align === 'outer'
    // No line, and heads still to draw: only the outline holds them alone.
    || (stroke?.dash !== undefined && dashPattern(stroke.dash) === 'non-finite');
}

/** One entry as a token: a width, `left/right` for a pair, `-` for unset. */
function widthToken(entry: VertexWidth): string {
  const { left, right } = vertexHalfWidths(entry, NaN);
  const side = (v: number) => (Number.isNaN(v) ? UNSET : trimNumber(v));
  if (typeof entry === 'number') return Number.isNaN(left) ? UNSET : trimNumber(left + right);
  return Number.isNaN(left) && Number.isNaN(right) ? UNSET : `${side(left)}${SIDES}${side(right)}`;
}

function widthOfToken(token: string): VertexWidth {
  const side = (v: string) => (v === UNSET ? NaN : Number(v));
  if (!token.includes(SIDES)) return side(token);
  const [left, right] = token.split(SIDES);
  return { left: side(left), right: side(right) };
}

/** A stroke's nib in the private namespace, for an outlined path stroke or a text stroke, which SVG draws uniform. */
export function nibAttr(nib: NonNullable<SvgStroke['nib']>): string {
  // Unrounded: an angle in radians is rarely a short decimal.
  return `${WEASEL_NS_PREFIX}:${NIB}="${String(nib.angle)} ${String(nib.ratio)}"`;
}

/** A dash with a non-finite entry, which no SVG dash list holds, in the private namespace, each entry as written. */
export function nonFiniteDashAttr(dash: readonly number[]): string {
  return `${WEASEL_NS_PREFIX}:${DASH}="${dash.map(String).join(' ')}"`;
}

/** `stroke` with the dash {@link nonFiniteDashAttr} wrote restored, off `el` or the nearest element above it that
 *  sets a dash, as the native one inherits. */
export function withNonFiniteDash(el: Element, stroke: SvgStroke): SvgStroke {
  for (let at: Element | null = el; at; at = instanceParentOf(at)) {
    const text = weaselAttr(at, DASH)?.trim();
    if (text) return { ...stroke, dash: text.split(/[\s,]+/).map(Number) };
    if (setsOwn(at, 'stroke-dasharray')) break;
  }
  return stroke;
}

/** `strokeAttrs` for an outlined stroke: the drawn width zeroed, the
 *  markers moved aside, and what the outline was made from beside them. */
export function outlinedStrokeAttrs(stroke: SvgStroke, strokeAttrs: readonly string[]): string[] {
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width.px;
  const out = [
    ...strokeAttrs.map((a) => (a.startsWith('stroke-width=') ? 'stroke-width="0"'
      : MARKER_ATTR.test(a) ? `${WEASEL_NS_PREFIX}:${a}` : a)),
    `${WEASEL_NS_PREFIX}:${WIDTH}="${trimNumber(width)}"`,
  ];
  out.push(...varyingAttrs(stroke));
  if (stroke.nib) out.push(nibAttr(stroke.nib));
  if (stroke.align === 'inner' || stroke.align === 'outer') out.push(`${WEASEL_NS_PREFIX}:${ALIGN}="${stroke.align}"`);
  return out;
}

/** A stroke's per-vertex widths, the taper its joins allow, and its trim, in the private namespace. */
export function varyingAttrs(stroke: Pick<Stroke, 'vertexWidths' | 'varyingWidthJoinThreshold' | 'trim'>): string[] {
  const out: string[] = [];
  if (stroke.vertexWidths?.length) {
    // Array.from visits a sparse list's holes, which map skips, so each writes as unset in its place.
    const list = Array.from(stroke.vertexWidths, (e) => (e === undefined ? UNSET : widthToken(e))).join(' ');
    out.push(`${WEASEL_NS_PREFIX}:${VERTEX_WIDTHS}="${list}"`);
  }
  if (stroke.varyingWidthJoinThreshold !== undefined) {
    out.push(`${WEASEL_NS_PREFIX}:${JOIN_THRESHOLD}="${String(stroke.varyingWidthJoinThreshold)}"`);
  }
  if (stroke.trim) out.push(strokeTrimAttr(stroke.trim));
  return out;
}

type Trim = NonNullable<SvgStroke['trim']>;
type TrimAt = NonNullable<Trim['start']>;

export const strokeTrimAttr = (trim: Trim): string => `${WEASEL_NS_PREFIX}:${TRIM}="${trimText(trim)}"`;

/** A trim as its edges' tokens and its pace where that is anchors: a bare fraction, or `l`, `a`, or `s` before a
 *  length, an anchor, or a subpath. */
function trimText(trim: Trim): string {
  const at = (edge: TrimAt): string => (typeof edge === 'number' ? String(edge)
    : 'length' in edge ? `l${String(edge.length)}` : 'anchor' in edge ? `a${String(edge.anchor)}` : `s${String(edge.subpath)}`);
  return `${at(trim.start ?? 0)} ${at(trim.end ?? 1)}${trim.pace === 'anchor' ? ' anchor' : ''}`;
}

/** The trim {@link trimText} wrote, or undefined where `text` is not one. */
function trimOfText(text: string): Trim | undefined {
  const [start, end, pace, ...rest] = text.trim().split(/\s+/);
  const at = (token: string | undefined): TrimAt | undefined => {
    const m = /^([las]?)(.+)$/.exec(token ?? '');
    const n = m ? Number(m[2]) : NaN;
    if (!m || !Number.isFinite(n)) return undefined;
    return m[1] === 'l' ? { length: n } : m[1] === 'a' ? { anchor: n } : m[1] === 's' ? { subpath: n } : n;
  };
  const [from, to] = [at(start), at(end)];
  if (from === undefined || to === undefined || rest.length > 0 || (pace !== undefined && pace !== 'anchor')) return undefined;
  return { start: from, end: to, ...(pace ? { pace } : {}) };
}

/** `stroke` as the kit's `Stroke`: its geometry, and its paint where it has one, at the stroke's own opacity where it
 *  states one, which a marker's callback may read. */
export function kitStroke(stroke: SvgStroke): Stroke {
  const own = corePaint(stroke.paint);
  const paint = own && stroke.opacity !== undefined ? { ...own, opacity: stroke.opacity } : own;
  return {
    ...(paint ? { paint } : {}),
    width: stroke.width,
    ...(stroke.vertexWidths ? { vertexWidths: stroke.vertexWidths } : {}),
    ...(stroke.nib ? { nib: stroke.nib } : {}),
    ...(stroke.varyingWidthJoinThreshold !== undefined ? { varyingWidthJoinThreshold: stroke.varyingWidthJoinThreshold } : {}),
    ...(stroke.cap ? { cap: stroke.cap } : {}),
    ...(stroke.join ? { join: stroke.join } : {}),
    ...(stroke.dash ? { dash: stroke.dash } : {}),
    ...(stroke.dashOffset ? { dashOffset: stroke.dashOffset } : {}),
    ...(stroke.miterLimit != null ? { miterLimit: stroke.miterLimit } : {}),
    ...(stroke.align ? { align: stroke.align } : {}),
    ...(stroke.markerStart ? { markerStart: stroke.markerStart } : {}),
    ...(stroke.markerMid ? { markerMid: stroke.markerMid } : {}),
    ...(stroke.markerEnd ? { markerEnd: stroke.markerEnd } : {}),
    ...(stroke.trim ? { trim: stroke.trim } : {}),
  };
}

/** The elements drawn for an outlined stroke along `path`: its outline, the marker heads painted in the line's paint
 *  alone unioned into it, then each part of every other head. `fillAttrs` paint in the stroke's paint, `paintAttrs` in
 *  a head's own; `transform` is the path's own. */
export function strokeOutlineXml(
  path: Path, stroke: SvgStroke, fillAttrs: readonly string[], transform: string | null,
  paintAttrs: (paint: SvgPaint, name: 'fill' | 'stroke') => string[],
  options: StrokeToPathOptions = {},
): string {
  const kit = kitStroke(stroke);
  const xml = (drawn: Path, paints: readonly string[], placed: string | null): string => {
    const attrs = [`d="${pathToD(drawn)}"`, ...paints];
    if (drawn.kind === 'polygon' && drawn.fillRule === 'evenodd') attrs.push('fill-rule="evenodd"');
    if (placed) attrs.push(placed);
    attrs.push(`${WEASEL_NS_PREFIX}:${ROLE}="${OUTLINE}"`);
    return `<path ${attrs.join(' ')}/>`;
  };
  const inLine = (drawn: Path): string => xml(drawn, [...fillAttrs, 'stroke="none"'], transform);
  const part = (p: HeadPart): string => {
    if (p.paint === 'line') return inLine(p.path);
    const paint = svgPaintOf(boxed(p.paint, p.path));
    const paints = p.ring === undefined ? [...paintAttrs(paint, 'fill'), 'stroke="none"']
      : ['fill="none"', ...paintAttrs(paint, 'stroke'), `stroke-width="${trimNumber(p.ring)}"`, 'stroke-linecap="round"', 'stroke-linejoin="round"'];
    return xml(p.path, paints, under(transform, p.map));
  };
  return inLine(strokeToPath(path, withoutHeadsApart(kit), options)) + headParts(path, kit, options).map(part).join('');
}

/** `transform`, a path's own attribute, with `map` applied first. */
function under(transform: string | null, map: Matrix): string | null {
  const matrix = formatMatrix(map);
  if (!matrix) return transform;
  return transform ? transform.replace(/"$/, ` ${matrix}"`) : `transform="${matrix}"`;
}

/** `paint` placed on `shape`'s box where that has no width or no height, which SVG paints no box-relative paint on. */
function boxed(paint: Paint, shape: Path): Paint {
  const box = boundsOfPath(shape);
  return box.width > 0 && box.height > 0 ? paint : paintToLocalUnits(paint, box);
}

/** A head's own paint as the serializer writes paints. */
function svgPaintOf(paint: Paint): SvgPaint {
  if (!isSolidPaint(paint)) return { kind: 'gradient', paint };
  return paint.opacity != null ? { kind: 'solid', color: paint.color, opacity: paint.opacity } : { kind: 'solid', color: paint.color };
}

/** `pathXml` and its outline in one group carrying `opacity`, where it has one. */
export function strokeGroupXml(opacity: string | null, inner: string): string {
  return `<g ${opacity ? `${opacity} ` : ''}${WEASEL_NS_PREFIX}:${ROLE}="${GROUP}">${inner}</g>`;
}

/** Whether `xml`, a path's elements, is a {@link strokeGroupXml} group already. */
export const isStrokeGroupXml = (xml: string): boolean => xml.startsWith('<g ');

/** The fields of a parsed {@link strokeGroupXml} group that its child already holds, or takes as it stands in for it. */
const CARRIED: ReadonlySet<string> = new Set<keyof SvgGroupNode>(['kind', 'children', 'opacity', 'fill', 'stroke', 'inherits']);

/** The path or text a parsed {@link strokeGroupXml} group holds, carrying the group's opacity; the group itself where
 *  it holds more, such as a clip an editor put on it; anything else as it is. */
export function unwrapStrokeGroup(el: Element, node: SvgNode | SvgNode[] | null): SvgNode | SvgNode[] | null {
  if (weaselAttr(el, ROLE) !== GROUP || !node || Array.isArray(node) || node.kind !== 'group') return node;
  const [only] = node.children;
  if (node.children.length !== 1 || (only.kind !== 'path' && only.kind !== 'text')) return node;
  if (Object.entries(node).some(([field, value]) => value !== undefined && !CARRIED.has(field))) return node;
  // A paint the group itself sets is the child's own once the group is gone.
  const { inherits: taken, ...rest } = only;
  const inherits: SvgInherits = {
    ...(taken?.fill && node.inherits?.fill ? { fill: true } : {}), ...(taken?.stroke && node.inherits?.stroke ? { stroke: true } : {}),
  };
  return {
    ...rest, ...(inherits.fill || inherits.stroke ? { inherits } : {}),
    ...(node.opacity != null ? { opacity: node.opacity * (only.opacity ?? 1) } : {}),
  };
}

/** Whether `el` is an outline written for an outlined stroke, or a carrier of a cut shaft's mid markers
 *  (`stroke-marks`), which the path before it already carries. */
export function isStrokeOutline(el: Element): boolean {
  const role = weaselAttr(el, ROLE);
  return role === OUTLINE || role === MARKS;
}

/** Preserve marker references on a shaft whose width leaves them invisible. */
export function privateMarkerAttrs(strokeAttrs: readonly string[]): string[] {
  return strokeAttrs.map((a) => MARKER_ATTR.test(a) ? `${WEASEL_NS_PREFIX}:${a}` : a);
}

/** `strokeAttrs` with their mid and end markers kept in the private namespace, where no viewer draws it: the
 *  attributes of a shaft whose mid and end markers a {@link strokeMarksXml} path draws. */
export function privateCarrierMarkers(strokeAttrs: readonly string[]): string[] {
  return strokeAttrs.map((a) => (/^(?:marker-mid|marker-end)=/.test(a) ? `${WEASEL_NS_PREFIX}:${a}` : a));
}

/** A path along `path` that draws a stroke's separated markers, after the shaft {@link privateCarrierMarkers} cut:
 *  `strokeAttrs`' paint and width, which the markers are drawn in, an invisible line, and the role the parser
 *  drops it by. */
export function strokeMarksXml(path: Path, strokeAttrs: readonly string[], transform: string | null): string {
  const attrs = [
    `d="${pathToD(path)}"`, 'fill="none"', ...strokeAttrs.filter((a) => !a.startsWith('stroke-opacity=')), 'stroke-opacity="0"',
  ];
  if (transform) attrs.push(transform);
  attrs.push(`${WEASEL_NS_PREFIX}:${ROLE}="${MARKS}"`);
  return `<path ${attrs.join(' ')}/>`;
}

/** `stroke` as read off `el`, with the width, per-vertex widths, join threshold, nib,
 *  alignment, trim, and markers an outlined stroke or a cut shaft keeps in the private namespace restored. */
export function withOutlinedStroke(el: Element, stroke: SvgStroke | undefined, restoreTrim = true): SvgStroke | undefined {
  const width = parseFloat(weaselAttr(el, WIDTH) ?? '');
  if (!stroke) return stroke;
  const out: SvgStroke = { ...withNonFiniteDash(el, stroke) };
  // A text stroke keeps these with no outline beside it.
  const [angle, ratio] = (weaselAttr(el, NIB) ?? '').trim().split(/\s+/).map(Number);
  if (Number.isFinite(angle) && Number.isFinite(ratio)) out.nib = { angle: angle!, ratio: ratio! };
  const list = weaselAttr(el, VERTEX_WIDTHS);
  if (list) out.vertexWidths = list.trim().split(/\s+/).map(widthOfToken);
  const threshold = parseFloat(weaselAttr(el, JOIN_THRESHOLD) ?? '');
  if (!Number.isNaN(threshold)) out.varyingWidthJoinThreshold = threshold;
  const trim = restoreTrim ? trimOfText(weaselAttr(el, TRIM) ?? '') : undefined;
  if (trim) {
    out.trim = trim;
    const dashOffset = parseFloat(weaselAttr(el, 'trim-dash-offset') ?? '');
    if (Number.isFinite(dashOffset)) out.dashOffset = dashOffset;
  }
  if (!Number.isFinite(width)) return withPrivateMarkers(el, out);
  out.width = typeof stroke.width === 'number' ? width : { px: width };
  const align = weaselAttr(el, ALIGN);
  if (align === 'inner' || align === 'outer') out.align = align;
  return withPrivateMarkers(el, out);
}

const MARKER_ATTRS = [['marker-start', 'markerStart'], ['marker-mid', 'markerMid'], ['marker-end', 'markerEnd']] as const;

/** Whether `el` keeps a marker in the private namespace, as an outlined stroke or a cut shaft does. */
export function hasPrivateMarkers(el: Element): boolean {
  return MARKER_ATTRS.some(([attr]) => weaselAttr(el, attr) !== null);
}

/** `stroke` with the markers `el` keeps in the private namespace restored. */
function withPrivateMarkers(el: Element, stroke: SvgStroke): SvgStroke {
  let out = stroke;
  for (const [attr, field] of MARKER_ATTRS) {
    const id = /^url\(\s*#([^)\s]+)\s*\)$/.exec(weaselAttr(el, attr)?.trim() ?? '')?.[1];
    if (id) out = { ...out, [field]: id };
  }
  return out;
}
