/** Lowering a basic shape element (`<rect>`, `<path>`, …) to a kit path. */

import { getOwn, setOwn } from '@weasel-js/registry';
import {
  boundsOfPath, type Path, type PolygonPath, PATH_L, PATH_M, PATH_Z, pathFromD, transformPath,
} from '@weasel-js/core';
import {
  autoRadii, rectElementToPath, circleToPath, ellipseToPath, lineToPath, parsePoints, polylineToPath,
  polygonToPath,
} from './shapes';
import { hasOpenSubpath, worldCoords, type Rect } from '@weasel-js/geom';
import { IDENTITY_MATRIX, type Matrix } from '../types';
import { readLength, type LengthAxis } from '../properties/lengths';
import { geometryAttribute } from '../cssAnimation/cssGeometry';
import { cornersOnBarePath } from '../meta/sceneMetaCorners';
import { cutStamp } from '../stroke/cutStamp';
import { isAnimated } from '../smil/smilShapes';
import { weaselAttr } from './svgTag';

// Every tag set here is compared against `tagOf` (svgTag.ts), lowercased.
export { SUPPORTED_LEAF_TAGS } from './svgTag';

export const IGNORED_TAGS = new Set([
  'defs', 'lineargradient', 'radialgradient', 'pattern', 'marker', 'clippath',
  'title', 'desc', 'metadata', 'style', 'symbol',
  // Drawn only where something uses one, which is reported of what does.
  'filter', 'mask',
]);

/** The geometry of a shape element, through `m`, or null for none. A shape the kernel cannot store, its
 *  coordinates past float32's range from the path's origin, is dropped with a warning rather than kept as
 *  `Infinity` and `NaN`. */
export function lowerLeaf(
  el: Element,
  tag: string,
  m: Matrix,
  onWarn: (msg: string) => void,
  fontSize?: number,
): Path | null {
  return storable(lowerLeafPath(el, tag, m, onWarn, fontSize), tag, onWarn);
}

/** The box of `el`'s geometry as written, before any transform: what a box-relative paint on it fills. */
export function writtenBoxOf(el: Element, tag: string, fontSize?: number): Rect | null {
  const own = lowerLeafPath(el, tag, IDENTITY_MATRIX, () => {}, fontSize);
  return own && boundsOfPath(own);
}

/** `path`, or null with a warning when a number it stores is not finite: a `<tag>` whose geometry reaches
 *  past float32's range from its origin, or a transform that carries it there. */
export function storable(path: Path | null, tag: string, onWarn: (msg: string) => void): Path | null {
  if (path === null || storedFinite(path)) return path;
  onWarn(`<${tag}> reaches past the coordinates a path can store; it is dropped`);
  return null;
}

/** Whether every number `path` stores is finite. */
function storedFinite(path: Path): boolean {
  if (path.kind === 'rect') return [path.x, path.y, path.width, path.height].every(Number.isFinite);
  if (path.origin && !(Number.isFinite(path.origin.x) && Number.isFinite(path.origin.y))) return false;
  for (let i = 0; i < path.coords.length; i++) if (!Number.isFinite(path.coords[i])) return false;
  return true;
}

function lowerLeafPath(
  el: Element,
  tag: string,
  m: Matrix,
  onWarn: (msg: string) => void,
  fontSize: number | undefined,
): Path | null {
  const g = shapeGeometry(el, tag, onWarn, fontSize);
  // A size SMIL animates keeps its node, which the animation drives through sizes that draw.
  if (sizeDisables(tag, g) && !(getOwn(SIZES, tag) ?? []).some((name) => isAnimated(el, name))) return null;
  return shapePath(tag, g, m, onWarn);
}

/** The attributes whose size can disable a shape's rendering. */
const SIZES: Readonly<Partial<Record<string, readonly string[]>>> = {
  rect: ['width', 'height'], circle: ['r'], ellipse: ['rx', 'ry'],
};

/** Whether geometry `g` gives a `<tag>` a size SVG draws nothing at: a `width`, `height`, or radius of zero or less. */
export function sizeDisables(tag: string, g: ShapeGeometry): boolean {
  const n = (name: string): number => Number(getOwn(g, name) ?? 0);
  if (tag === 'rect') return !(n('width') > 0 && n('height') > 0);
  if (tag === 'circle') return !(n('r') > 0);
  if (tag === 'ellipse') return !autoRadii(n('rx'), n('ry')).every((r) => r > 0);
  return false;
}

/** A shape element's geometry attributes by name: lengths in user units, `points` and `d` as written. */
export type ShapeGeometry = Readonly<Record<string, number | string>>;

/** Each shape's length attributes, and the axis a percentage of it resolves along; `auto` marks a
 *  radius whose absence is `NaN`, for `autoRadii`. */
const LENGTHS: Readonly<Record<string, readonly (readonly [string, 'x' | 'y' | 'other', ('auto')?])[]>> = {
  rect: [['x', 'x'], ['y', 'y'], ['width', 'x'], ['height', 'y'], ['rx', 'x', 'auto'], ['ry', 'y', 'auto']],
  circle: [['cx', 'x'], ['cy', 'y'], ['r', 'other']],
  ellipse: [['cx', 'x'], ['cy', 'y'], ['rx', 'x', 'auto'], ['ry', 'y', 'auto']],
  line: [['x1', 'x'], ['y1', 'y'], ['x2', 'x'], ['y2', 'y']],
};

/** The axis a percentage of `<tag>`'s length attribute `name` resolves along; undefined where `name` is none of its lengths. */
export function lengthAxisOf(tag: string, name: string): LengthAxis | undefined {
  return getOwn(LENGTHS, tag)?.find(([n]) => n === name)?.[1];
}

/** The attributes `shapePath` lowers a `<tag>` from, read off `el`. */
export function shapeGeometry(el: Element, tag: string, onWarn: (msg: string) => void, fontSize?: number): ShapeGeometry {
  const out: Record<string, number | string> = {};
  for (const [name, axis, auto] of getOwn(LENGTHS, tag) ?? []) setOwn(out, name, readLength(el, name, axis, auto ? NaN : 0, onWarn, fontSize));
  if (tag === 'polyline' || tag === 'polygon') out.points = el.getAttribute('points') ?? '';
  if (tag === 'path') {
    const drawn = geometryAttribute(el, 'd');
    const corners = weaselAttr(el, 'corners');
    const anchors = weaselAttr(el, 'corner-anchors');
    out.d = authoredD(el, drawn) ?? drawn ?? '';
    if (corners && anchors && matchesCutStamp(el, drawn)) {
      out.corners = corners;
      out.cornerAnchors = anchors;
    }
  }
  return out;
}

export function matchesCutStamp(el: Element, drawn = geometryAttribute(el, 'd')): boolean {
  return drawn != null && weaselAttr(el, 'cut') === cutStamp(drawn);
}

/** The path as authored that a shaft the serializer cut back carries, while `drawn`, the `d` the cascade draws, is
 *  still the cut it wrote. A file written before the stamp cannot tell, so its `wzl:d` is taken unless CSS replaces
 *  the `d` attribute. */
function authoredD(el: Element, drawn: string | null): string | null {
  const authored = weaselAttr(el, 'd');
  if (authored == null) return null;
  const stamp = weaselAttr(el, 'cut');
  if (stamp != null) return matchesCutStamp(el, drawn) ? authored : null;
  return drawn === el.getAttribute('d') ? authored : null;
}

/** A `<tag>` of geometry `g` lowered through `m`, or null where it draws nothing. */
export function shapePath(tag: string, g: ShapeGeometry, m: Matrix, onWarn: (msg: string) => void): Path | null {
  const n = (name: string): number => Number(getOwn(g, name) ?? 0);
  if (tag === 'rect') return rectElementToPath(n('x'), n('y'), n('width'), n('height'), n('rx'), n('ry'), m);
  if (tag === 'circle') return circleToPath(n('cx'), n('cy'), n('r'), m);
  if (tag === 'ellipse') {
    const [rx, ry] = autoRadii(n('rx'), n('ry'));
    return ellipseToPath(n('cx'), n('cy'), rx, ry, m);
  }
  if (tag === 'line') return svgFilled(lineToPath(n('x1'), n('y1'), n('x2'), n('y2'), m));
  if (tag === 'polyline') return svgFilled(polylineToPath(parsePoints(String(g.points ?? ''), onWarn), m));
  if (tag === 'polygon') return polygonToPath(parsePoints(String(g.points ?? ''), onWarn), m);
  if (tag === 'path') {
    const d = String(g.d ?? '');
    if (!d.trim()) {
      onWarn('<path> with empty d=');
      return null;
    }
    const expanded = pathFromD(d, onWarn);
    const authored = g.corners && g.cornerAnchors
      ? cornersOnBarePath(pathFromD(String(g.cornerAnchors), onWarn), String(g.corners))
      : null;
    if (authored) return svgFilled(transformPath(authored, m));
    const transformed = transformPath(expanded, m);
    // Reconstitute axis-aligned rectangles so a `{ kind: 'rect' }` source
    // node round-trips back into a `{ kind: 'rect' }` parsed node.
    if (transformed.kind === 'polygon') {
      const rect = polygonToRectIfAxisAligned(transformed);
      if (rect) return rect;
    }
    return svgFilled(transformed);
  }
  return null;
}

/** SVG closes an open subpath to fill it, whatever the engine's default says. */
function svgFilled(path: Path): Path {
  return hasOpenSubpath(path) ? { ...(path as PolygonPath), openFill: 'close' } : path;
}

/**
 * Detect a polygon whose 4 vertices form an axis-aligned rectangle traced
 * clockwise from its top-left corner (the order a `RectPath` is drawn in), and
 * reconstitute it as a `RectPath`. Returns null on any deviation.
 */
function polygonToRectIfAxisAligned(p: PolygonPath): Path | null {
  const cmds = p.commands;
  if (cmds.length !== 5) return null;
  if (cmds[0] !== PATH_M) return null;
  if (cmds[1] !== PATH_L || cmds[2] !== PATH_L || cmds[3] !== PATH_L) return null;
  if (cmds[4] !== PATH_Z) return null;
  const c = worldCoords(p);
  if (c.length !== 8) return null;
  const x0 = c[0], y0 = c[1];
  const x1 = c[2], y1 = c[3];
  const x2 = c[4], y2 = c[5];
  const x3 = c[6], y3 = c[7];
  // A rect is drawn clockwise from its top-left corner; any other start or
  // direction moves where the stroke's dashes and trim begin.
  if (y0 !== y1 || x1 !== x2 || y2 !== y3 || x3 !== x0) return null;
  if (!(x1 > x0 && y2 > y1)) return null;
  return { kind: 'rect', x: x0, y: y0, width: x1 - x0, height: y2 - y1 };
}
