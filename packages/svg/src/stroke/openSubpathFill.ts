/**
 * Writing a path as SVG draws it. SVG closes every open subpath it fills, and
 * places a stroke's markers by the whole `<path>` where the renderer places
 * them by subpath.
 */

import { paintToLocalUnits } from '@weasel-js/core';
import {
  boundsOfPath, fillsOpenSubpaths, rotateAboutPoint, splitByClosure, splitSubpaths, worldCoords, type Path, type PolygonPath,
} from '@weasel-js/geom';
import { marked, seeThrough, writesOutlineOn } from './outlinedStroke';
import { pathBounds } from '../geometry/pathBounds';
import { withoutInherited } from './resolvedDashes';
import type { SvgGroupNode, SvgPaint, SvgPathNode, SvgStroke } from '../types';

const capsEnds = (stroke: SvgStroke | undefined): boolean =>
  stroke?.markerStart !== undefined || stroke?.markerEnd !== undefined;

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

/** One `<path>` of the result: a part of the node's path and what paints it. */
interface Piece {
  path: PolygonPath;
  fill: SvgPaint;
  stroke: SvgStroke | undefined;
}

/** `path`'s subpaths, its closed and open ones each joined as `splitByClosure` joins them, and whether
 *  every closed one comes before every open one, so stroking the two joins in turn keeps the path's order. */
function partsOf(path: PolygonPath): { subs: PolygonPath[]; closed: PolygonPath | null; open: PolygonPath | null; closedFirst: boolean } {
  const subs = splitSubpaths(path);
  const { closed, open } = splitByClosure(path);
  const firstOpen = subs.findIndex((sub) => !isClosed(sub));
  const closedFirst = firstOpen < 0 || subs.slice(firstOpen).every((sub) => !isClosed(sub));
  return { subs, closed, open, closedFirst };
}

/**
 * The parts `path` is stroked in. A marked stroke goes one subpath to a part,
 * since SVG draws one start and one end marker per `<path>` and a mid marker
 * on every vertex between them, subpath joins included. An unmarked one stays
 * whole unless its fill covers `closed` alone, which then takes its own part
 * where that keeps the strokes in the path's order and the stroke hides what
 * it overlaps. A stroke written as its
 * outline stays whole, as the outline places markers, widths, and a trim by
 * subpath as the renderer does.
 */
function strokeParts(
  path: PolygonPath, stroke: SvgStroke | undefined, filled: PolygonPath | null,
  { subs, closed, open, closedFirst }: ReturnType<typeof partsOf>,
): Piece[] {
  const none: SvgPaint = { kind: 'none' };
  if (writesOutlineOn(path, stroke)) return [{ path, fill: none, stroke: open ? stroke : closedStroke(stroke) }];
  if (marked(stroke) && subs.length > 1) {
    return subs.map((sub) => ({ path: sub, fill: none, stroke: isClosed(sub) ? closedStroke(stroke) : stroke }));
  }
  // A see-through stroke stays whole, as two would darken where they meet.
  if (closed && open && filled === closed && closedFirst && !(stroke && seeThrough(stroke))) {
    return [{ path: closed, fill: none, stroke: closedStroke(stroke) }, { path: open, fill: none, stroke }];
  }
  return [{ path, fill: none, stroke: open ? stroke : closedStroke(stroke) }];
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
  if (path.commands.length === 0 || (!marked(stroke) && (fill.kind === 'none' || fillsOpenSubpaths(path)))) return node;
  const split = partsOf(path);
  const filled = fill.kind === 'none' ? null : fillsOpenSubpaths(path) ? path : split.closed;
  // With no stroke to trace them, open subpaths the fill leaves empty draw nothing.
  const parts = filled && !stroke ? [] : strokeParts(path, stroke, filled, split);
  const pieces = (filled ? withFill(parts, filled, fill) : parts)
    .map((p) => (p.path === path ? p : framedOn(p, path)));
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
  if (node.copyOf !== undefined) group.copyOf = node.copyOf;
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
