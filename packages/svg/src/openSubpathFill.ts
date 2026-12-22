/**
 * Writing a path as SVG draws it. SVG closes every open subpath it fills, and
 * places a stroke's markers by the whole `<path>` where the renderer places
 * them by subpath.
 */

import { paintToLocalUnits } from '@weasel-js/core';
import {
  boundsOfPath, fillsOpenSubpaths, forEachSegment, PATH_M, PATH_Z, pathLengthTable, rotateAboutPoint, splitByClosure, splitSubpaths,
  worldCoords, type Path, type PolygonPath,
} from '@weasel-js/geom';
import type { StrokeTrim } from '@weasel-js/paint';
import { resolveTrim } from '@weasel-js/stroke';
import { pathBounds } from './serializeBounds';
import { withoutInherited } from './resolvedDashes';
import type { SvgGroupNode, SvgPaint, SvgPathNode, SvgStroke } from './types';

const capsEnds = (stroke: SvgStroke | undefined): boolean =>
  stroke?.markerStart !== undefined || stroke?.markerEnd !== undefined;

const marked = (stroke: SvgStroke | undefined): boolean =>
  capsEnds(stroke) || stroke?.markerMid !== undefined;

/** `stroke` with no start or end marker, as a closed subpath takes it. */
export function withoutEndMarkers(stroke: SvgStroke): SvgStroke {
  const { markerStart: _start, markerEnd: _end, ...rest } = stroke;
  return rest;
}

/** The stroke a part with no open subpath is written with: SVG caps the ends
 *  of a closed `<path>`, and the renderer caps none. */
const closedStroke = (stroke: SvgStroke | undefined): SvgStroke | undefined =>
  stroke && capsEnds(stroke) ? withoutEndMarkers(stroke) : stroke;

const isClosed = (part: PolygonPath): boolean => splitByClosure(part).open === null;

function samePath(a: PolygonPath, b: PolygonPath): boolean {
  if (a === b) return true;
  const ac = worldCoords(a), bc = worldCoords(b);
  return a.commands.length === b.commands.length && ac.length === bc.length
    && a.commands.every((c, i) => c === b.commands[i]) && ac.every((v, i) => v === bc[i]);
}

/** One `<path>` of the result: a part of the node's path, what paints it, and, for a part that is not the
 *  whole path, the anchor of the whole each of its anchor commands stands for. */
interface Piece {
  path: PolygonPath;
  fill: SvgPaint;
  stroke: SvgStroke | undefined;
  anchors?: readonly number[];
  /** The subpaths of the whole, by index, it is made of. */
  subs?: readonly number[];
}

/** A part of the node's path, the anchors of the whole it holds, as {@link Piece} counts them, and the subpaths
 *  of the whole it is made of. */
interface Part { path: PolygonPath; anchors: readonly number[]; subs: readonly number[] }

/** For each subpath `splitSubpaths` cuts `path` into, the anchor of `path` each of its anchor commands
 *  stands for. An `M` the cut adds, where a subpath opens at the pen, stands for the anchor the pen is
 *  on: the `M` of the subpath a `Z` closed, or none (-1) where the path opens without one. */
function anchorsBySubpath(path: PolygonPath): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  let anchor = 0, start = -1;
  forEachSegment(path.commands, path.coords, (cmd, _ci, _px, _py, _i, opens) => {
    if (cmd === PATH_M || opens) {
      if (cur.length > 0) out.push(cur);
      cur = opens ? [start] : [];
    }
    if (cmd === PATH_M) start = anchor;
    if (cmd !== PATH_Z) cur.push(anchor++);
  }, { x: 0, y: 0 });
  // A slice with no anchor holds no subpath, as `splitSubpaths` reads it.
  if (cur.length > 0) out.push(cur);
  return out;
}

/** `path`'s subpaths, its closed and open ones each joined as `splitByClosure` joins them, and whether
 *  every closed one comes before every open one, so stroking the two joins in turn keeps the path's order. */
function partsOf(path: PolygonPath): { subs: Part[]; closed: Part | null; open: Part | null; closedFirst: boolean } {
  const anchors = anchorsBySubpath(path);
  const subs = splitSubpaths(path).map((sub, i) => ({ path: sub, anchors: anchors[i] ?? [], subs: [i] }));
  const { closed, open } = splitByClosure(path);
  const joined = (side: PolygonPath | null, closes: boolean): Part | null => {
    if (!side) return null;
    const held = subs.filter((p) => p.anchors.length > 0 && isClosed(p.path) === closes);
    return { path: side, anchors: held.flatMap((p) => p.anchors), subs: held.flatMap((p) => p.subs) };
  };
  const held = subs.filter((p) => p.anchors.length > 0);
  const firstOpen = held.findIndex((p) => !isClosed(p.path));
  const closedFirst = firstOpen < 0 || held.slice(firstOpen).every((p) => !isClosed(p.path));
  return { subs, closed: joined(closed, true), open: joined(open, false), closedFirst };
}

/**
 * The parts `path` is stroked in. A marked stroke goes one subpath to a part,
 * since SVG draws one start and one end marker per `<path>` and a mid marker
 * on every vertex between them, subpath joins included. An unmarked one stays
 * whole unless its fill covers `closed` alone, which then takes its own part
 * where that keeps the strokes in the path's order.
 */
function strokeParts(
  path: PolygonPath, stroke: SvgStroke | undefined, filled: PolygonPath | null,
  { subs, closed, open, closedFirst }: ReturnType<typeof partsOf>,
): Piece[] {
  const none: SvgPaint = { kind: 'none' };
  if (marked(stroke) && subs.length > 1) {
    return subs.map(({ path: sub, anchors, subs: of }) => ({ path: sub, anchors, subs: of, fill: none, stroke: isClosed(sub) ? closedStroke(stroke) : stroke }));
  }
  if (closed && open && filled === closed.path && closedFirst) {
    return [{ ...closed, fill: none, stroke: closedStroke(stroke) }, { ...open, fill: none, stroke }];
  }
  return [{ path, fill: none, stroke: open ? stroke : closedStroke(stroke) }];
}

/** `stroke`'s vertex widths and trim, the whole path's, as the part holding `anchors` and the subpaths
 *  `subs` of `whole` reads them. */
function strokeOnPart(
  stroke: SvgStroke | undefined, anchors: readonly number[] | undefined, subs: readonly number[] | undefined, whole: PolygonPath,
): SvgStroke | undefined {
  const widths = stroke?.vertexWidths;
  const widthed = !widths || !anchors ? stroke : { ...stroke!, vertexWidths: anchors.map((i) => (i >= 0 ? widths[i] : undefined) ?? NaN) };
  return widthed?.trim === undefined || !subs ? widthed : { ...widthed, trim: trimOnPart(widthed.trim, subs, whole) };
}

const NOTHING_DRAWN = { start: 1, end: 0 } as const;

/** `trim`, which runs over the whole of `whole`, as the lengths it draws along the part made of the subpaths
 *  `subs`: their stretches of the window, joined in order, so the part is not trimmed again from its own start. */
function trimOnPart(trim: StrokeTrim, subs: readonly number[], whole: PolygonPath): StrokeTrim {
  const span = resolveTrim(pathLengthTable(whole), trim);
  if (!span) return NOTHING_DRAWN;
  let at = 0;
  let own = 0;
  let from: number | undefined;
  let to = 0;
  const lengths = splitSubpaths(whole).map((sub) => pathLengthTable(sub).total);
  lengths.forEach((length, i) => {
    if (subs.includes(i)) {
      const lo = Math.max(span.from, at);
      const hi = Math.min(span.to, at + length);
      if (hi > lo) {
        from ??= own + lo - at;
        to = own + hi - at;
      }
      own += length;
    }
    at += length;
  });
  return from === undefined ? NOTHING_DRAWN : { start: { length: from }, end: { length: to } };
}

/**
 * `node` as SVG can draw it: one `<path>`, or a group of them that takes the
 * node's opacity, rotation, and metadata.
 *
 * A fill covers the whole path, or its closed subpaths alone where the fill
 * leaves open ones empty, and is written once, under every stroke: with the
 * part of the stroke that traces exactly what it fills, or with no stroke.
 */
export function pathAsSvgDraws(node: SvgPathNode): SvgPathNode | SvgGroupNode {
  const { path, fill, stroke } = node;
  if (path.kind !== 'polygon') {
    if (!capsEnds(stroke)) return node;
    const { inherits, ...rest } = node;
    const kept = withoutInherited(inherits, 'stroke');
    return { ...rest, stroke: closedStroke(stroke), ...(kept ? { inherits: kept } : {}) };
  }
  if (path.commands.length === 0) return node;
  const split = partsOf(path);
  const filled = fill.kind === 'none' ? null : fillsOpenSubpaths(path) ? path : split.closed?.path ?? null;
  // With no stroke to trace them, open subpaths the fill leaves empty draw nothing.
  const parts = filled && !stroke ? [] : strokeParts(path, stroke, filled, split);
  const pieces = (filled ? withFill(parts, filled, fill) : parts)
    .map((p) => (p.path === path ? p : framedOn({ ...p, stroke: strokeOnPart(p.stroke, p.anchors, p.subs, path) }, path)));
  if (pieces.length === 1) {
    const only = pieces[0];
    if (only.path === path && only.fill === fill && only.stroke === stroke) return node;
    // A node turns about its own path's center, which a part of it does not share.
    const turned = node.rotation != null && node.rotation !== 0;
    if (only.path === path || !turned) {
      const { stroke: _stroke, inherits, ...rest } = node;
      // A paint the part restates is its own, not the group's.
      let kept = only.fill === fill ? inherits : withoutInherited(inherits, 'fill');
      if (only.stroke !== stroke) kept = withoutInherited(kept, 'stroke');
      return { ...rest, path: only.path, fill: only.fill, ...(only.stroke ? { stroke: only.stroke } : {}), ...(kept ? { inherits: kept } : {}) };
    }
  }
  return drawsAsGroup(
    node,
    pieces.map((p): SvgPathNode => ({ kind: 'path', path: p.path, fill: p.fill, ...(p.stroke ? { stroke: p.stroke } : {}) })),
  );
}

/** `children`, the elements `node` is drawn as, in one group that takes its
 *  rotation about its path's center, its opacity, visibility, id, and metadata. */
export function drawsAsGroup(node: SvgPathNode, children: SvgPathNode[]): SvgGroupNode {
  const group: SvgGroupNode = {
    kind: 'group',
    children: children.map((child) => node.inherits?.fill && child.path === node.path && child.fill === node.fill
      ? { ...child, inherits: { ...child.inherits, fill: true } }
      : child),
  };
  if (node.rotation != null && node.rotation !== 0) {
    const b = pathBounds(node.path);
    group.transform = rotateAboutPoint((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, node.rotation);
  }
  if (node.opacity != null) group.opacity = node.opacity;
  if (node.hidden) group.hidden = true;
  if (node.id !== undefined) group.id = node.id;
  if (node.meta) group.meta = node.meta;
  return group;
}

/** `paint` with a box-relative gradient or pattern placed on `whole`'s box, so a part of `whole` it
 *  paints keeps the frame `whole` gives it; any other paint as it is. */
export function paintOnWhole(paint: SvgPaint, whole: Path): SvgPaint {
  if (paint.kind !== 'gradient') return paint;
  const placed = paintToLocalUnits(paint.paint, boundsOfPath(whole));
  return placed === paint.paint ? paint : { ...paint, paint: placed };
}

/** `piece`, a part of `whole`, with its paints placed on `whole`'s box. */
function framedOn(piece: Piece, whole: Path): Piece {
  const { fill, stroke } = piece;
  const strokePaint = stroke && paintOnWhole(stroke.paint, whole);
  return { ...piece, fill: paintOnWhole(fill, whole), stroke: stroke && strokePaint !== stroke.paint ? { ...stroke, paint: strokePaint! } : stroke };
}

/** `parts` with `fill` on `filled`, first so it lies under every stroke: on the first part where that
 *  traces it, and otherwise a part of its own, since moving a later part ahead would reorder the strokes. */
function withFill(parts: Piece[], filled: PolygonPath, fill: SvgPaint): Piece[] {
  if (parts.length > 0 && samePath(parts[0].path, filled)) return [{ ...parts[0], fill }, ...parts.slice(1)];
  return [{ path: filled, fill, stroke: undefined }, ...parts];
}
