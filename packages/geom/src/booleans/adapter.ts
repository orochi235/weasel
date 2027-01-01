/**
 * Adapter between `Path` and `polygon-clipping`'s `MultiPolygon` format.
 *
 * `polygon-clipping` expects:
 *   MultiPolygon = Polygon[]
 *   Polygon      = Ring[]   (first ring outer, subsequent rings holes)
 *   Ring         = [x, y][] (closed — first vertex repeated as last)
 *
 * Bezier inputs are flattened. A boolean works on what a fill covers: an open
 * contour is closed where a fill closes it (`fillsOpenSubpaths`) and left out
 * where one does not.
 *
 * The `[x,y][]` nested-array form here is the one place geom's flat-everywhere
 * rule is suspended — it is the third-party clipper's required API.
 */
import { PATH_M, PATH_L, PATH_C, PATH_Q, PATH_Z } from '../commands';
import { elevateQuadraticToCubic } from '../curve';
import { DEFAULT_FLATTEN_TOLERANCE, flattenCubic } from '../flatten';
import { fillsOpenSubpaths } from '../openFill';
import type { Path, PolygonPath } from '../path';
import { resolveCorners } from '../paths/corners';
import { originOf, polygonPathFrom, worldCoords } from '../paths/pathOrigin';
import { ringSignedArea } from '../polyline';
import type { Contour } from './contourSegments';
import { resolveRingFill } from './ringFill';

/** A `[x, y]` 2-tuple. */
export type Pair = [number, number];
/** Closed ring (first vertex repeated as last). */
export type Ring = Pair[];
/** Polygon: one outer ring optionally followed by hole rings. */
export type Polygon = Ring[];
/** MultiPolygon: list of polygons (used for boolean op I/O). */
export type MultiPolygon = Polygon[];

/** Options for `pathToMultiPolygon`. */
export interface PathToMultiPolygonOptions {
  /** Flattening tolerance for bezier segments. Default: `DEFAULT_FLATTEN_TOLERANCE`. */
  flattenTolerance?: number;
}

/** Convert a `Path` to a `MultiPolygon` suitable for `polygon-clipping`. */
export function pathToMultiPolygon(
  given: Path,
  opts: PathToMultiPolygonOptions = {},
): MultiPolygon {
  const path = resolveCorners(given);
  if (path.kind === 'rect') {
    const { x, y, width, height } = path;
    const ring: Ring = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
      [x, y],
    ];
    return ringsToMultiPolygon([ring], 'nonzero');
  }

  const tolerance = opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE;
  const rings: Ring[] = [];
  let current: Ring | null = null;
  const origin = originOf(path);
  let cx = origin.x, cy = origin.y;
  // Where `Z` returns the pen, and so where a command after it starts.
  let startX = cx, startY = cy;
  let ci = 0;
  const { commands } = path;
  const coords = worldCoords(path);

  const fillsOpen = fillsOpenSubpaths(path);
  const finalizeCurrent = (closed = fillsOpen) => {
    if (!closed) current = null;
    if (!current || current.length === 0) return;
    // Close the ring by repeating the first vertex if not already closed.
    const first = current[0];
    const last = current[current.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      current.push([first[0], first[1]]);
    }
    if (current.length >= 4) rings.push(current); // 3 unique + 1 closing
    current = null;
  };

  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i];
    switch (cmd) {
      case PATH_M: {
        finalizeCurrent();
        cx = coords[ci]; cy = coords[ci + 1];
        startX = cx; startY = cy;
        current = [[cx, cy]];
        ci += 2;
        break;
      }
      case PATH_L: {
        current ??= [[cx, cy]];
        cx = coords[ci]; cy = coords[ci + 1];
        current.push([cx, cy]);
        ci += 2;
        break;
      }
      case PATH_C: {
        const x1 = coords[ci], y1 = coords[ci + 1];
        const x2 = coords[ci + 2], y2 = coords[ci + 3];
        const x3 = coords[ci + 4], y3 = coords[ci + 5];
        const out: number[] = [];
        flattenCubic(cx, cy, x1, y1, x2, y2, x3, y3, tolerance, out);
        current ??= [[cx, cy]];
        for (let k = 0; k < out.length; k += 2) current.push([out[k], out[k + 1]]);
        cx = x3; cy = y3;
        ci += 6;
        break;
      }
      case PATH_Q: {
        const x1 = coords[ci], y1 = coords[ci + 1];
        const x2 = coords[ci + 2], y2 = coords[ci + 3];
        const [c1x, c1y, c2x, c2y] = elevateQuadraticToCubic(cx, cy, x1, y1, x2, y2);
        const out: number[] = [];
        flattenCubic(cx, cy, c1x, c1y, c2x, c2y, x2, y2, tolerance, out);
        current ??= [[cx, cy]];
        for (let k = 0; k < out.length; k += 2) current.push([out[k], out[k + 1]]);
        cx = x2; cy = y2;
        ci += 4;
        break;
      }
      case PATH_Z: {
        finalizeCurrent(true);
        cx = startX; cy = startY;
        break;
      }
      default:
        throw new Error(`pathToMultiPolygon: unknown command ${cmd}`);
    }
  }
  finalizeCurrent();

  return ringsToMultiPolygon(rings, path.fillRule);
}

/** `rings`' fill under `fillRule` as `polygon-clipping` polygons; a contour that bounds no area contributes none. */
export function ringsToMultiPolygon(given: readonly Ring[], fillRule: PolygonPath['fillRule']): MultiPolygon {
  // A ring whose points all coincide has no edge for the cut to see, so nothing else would drop it.
  const rings = given.filter((ring) => ring.some(([x, y]) => x !== ring[0][0] || y !== ring[0][1]));
  if (rings.length === 0) return [];
  const resolved = resolveRingFill(rings, fillRule);
  return resolved ? groupRings(resolved, 'nonzero') : groupRings(rings, fillRule);
}

/** A point the clipper's coordinates are measured from, so geometry far from 0 keeps its detail there. */
export type About = { readonly x: number; readonly y: number } | undefined;

/** `path` with every coordinate measured from `about`. */
export function measuredFrom(path: Path, about: About): Path {
  if (!about) return path;
  if (path.kind === 'rect') return { ...path, x: path.x - about.x, y: path.y - about.y };
  const o = originOf(path);
  return { ...path, origin: { x: o.x - about.x, y: o.y - about.y } };
}

/** What `contours` cover under `fillRule`, each flattened within what `toleranceOf` answers for it. */
export function contoursToMultiPolygon(
  contours: readonly Contour[], fillRule: PolygonPath['fillRule'], toleranceOf: (contour: Contour) => number,
): MultiPolygon {
  const rings = contours.map((contour): Ring => {
    const tolerance = toleranceOf(contour);
    const flat = [contour[0][0].x, contour[0][0].y];
    for (const s of contour) {
      if (s.length === 2) flat.push(s[1].x, s[1].y);
      else if (s.length === 3) {
        flattenCubic(s[0].x, s[0].y, ...elevateQuadraticToCubic(s[0].x, s[0].y, s[1].x, s[1].y, s[2].x, s[2].y), s[2].x, s[2].y, tolerance, flat);
      } else flattenCubic(s[0].x, s[0].y, s[1].x, s[1].y, s[2].x, s[2].y, s[3].x, s[3].y, tolerance, flat);
    }
    const ring: Ring = [];
    for (let i = 0; i < flat.length; i += 2) ring.push([flat[i], flat[i + 1]]);
    return ring;
  });
  // 3 unique + 1 closing: fewer bounds nothing.
  return ringsToMultiPolygon(rings.filter((ring) => ring.length >= 4), fillRule);
}

const ringArea = (ring: Ring): number => ringSignedArea(ring.flat(), 0, ring.length - 1);

type RingBox = [number, number, number, number];

function ringBox(ring: Ring): RingBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/** Even-odd ray cast; used only to decide ring nesting, never to fill. */
function ringContainsPoint(ring: Ring, px: number, py: number): boolean {
  let inside = false;
  for (let i = 0, n = ring.length - 1; i < n; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[i + 1];
    if ((ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Nesting test by majority vote over three sample vertices — a single sample
 * gives the wrong answer whenever it lands exactly on the outer ring.
 */
function ringContains(outer: Ring, outerBox: RingBox, inner: Ring, innerBox: RingBox): boolean {
  if (innerBox[0] < outerBox[0] || innerBox[1] < outerBox[1]
    || innerBox[2] > outerBox[2] || innerBox[3] > outerBox[3]) return false;
  const n = inner.length - 1;
  let votes = 0;
  for (const k of [0, Math.floor(n / 3), Math.floor((2 * n) / 3)]) {
    if (ringContainsPoint(outer, inner[k][0], inner[k][1])) votes++;
  }
  return votes >= 2;
}

/**
 * Resolve rings that do not meet into `polygon-clipping` polygons (outer
 * ring first, hole rings after) by nesting depth and `fillRule`.
 *
 * Without this a path's own holes are lost: separate polygons in a
 * MultiPolygon are unioned, so a donut arrives at the clipper as a solid disc.
 *
 * Rings that bound no boundary of the filled region — a same-winding ring
 * nested inside a nonzero fill — are dropped; they contribute nothing.
 */
function groupRings(rings: readonly Ring[], fillRule: 'nonzero' | 'evenodd'): MultiPolygon {
  const n = rings.length;
  if (n === 1) return [[rings[0]]];

  const boxes = rings.map(ringBox);
  const orient = rings.map((r) => (ringArea(r) >= 0 ? 1 : -1));
  const parent = new Array<number>(n).fill(-1);
  const children: number[][] = rings.map(() => []);

  for (let i = 0; i < n; i++) {
    let best = -1;
    let bestArea = Infinity;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (!ringContains(rings[j], boxes[j], rings[i], boxes[i])) continue;
      const area = (boxes[j][2] - boxes[j][0]) * (boxes[j][3] - boxes[j][1]);
      if (area < bestArea) { bestArea = area; best = j; }
    }
    parent[i] = best;
  }
  for (let i = 0; i < n; i++) if (parent[i] >= 0) children[parent[i]].push(i);

  const filled = new Array<boolean>(n);
  for (let i = 0; i < n; i++) {
    let depth = 0;
    let winding = 0;
    for (let a: number = i; a >= 0; a = parent[a]) {
      winding += orient[a];
      if (a !== i) depth++;
    }
    filled[i] = fillRule === 'evenodd' ? depth % 2 === 0 : winding !== 0;
  }

  const out: MultiPolygon = [];
  for (let i = 0; i < n; i++) {
    if (!filled[i]) continue;
    if (parent[i] >= 0 && filled[parent[i]]) continue;
    const polygon: Polygon = [rings[i]];
    const queue = [...children[i]];
    while (queue.length > 0) {
      const c = queue.pop() as number;
      // An unfilled child bounds a hole; a filled one merges into this
      // region, so its own children are what may punch holes in it.
      if (filled[c]) for (const k of children[c]) queue.push(k);
      else polygon.push(rings[c]);
    }
    out.push(polygon);
  }
  return out;
}

/** Convert a `MultiPolygon` to a polygon path with `fillRule: 'nonzero'` that fills the union of its polygons. Every
 *  shell turns the way the first one does, and every hole the other way. */
export function multiPolygonToPath(mp: MultiPolygon): PolygonPath {
  return multiPolygonToPathAbout(mp, undefined);
}

/** {@link multiPolygonToPath} for a `mp` measured from `about`: the path's origin is moved there. */
export function multiPolygonToPathAbout(mp: MultiPolygon, about: About): PolygonPath {
  const path = ringsAsDrawn(alignedRings(mp));
  if (!about || path.coords.length === 0) return path;
  const o = originOf(path);
  return { ...path, origin: { x: about.x + o.x, y: about.y + o.y } };
}

/** The rings of `mp`, turned so that a point's winding counts the polygons covering it: overlapping shells of
 *  opposite winding would cancel instead. A polygon with a degenerate shell contributes none. */
function alignedRings(mp: MultiPolygon): Ring[] {
  const out: Ring[] = [];
  let shellSign = 0;
  for (const [shell, ...holes] of mp) {
    if (!shell || shell.length < 4) continue;
    const sign = Math.sign(ringArea(shell));
    if (sign === 0) {
      const resolved = ringsToMultiPolygon([shell], 'nonzero');
      if (resolved.length === 0) continue;
      const shells = alignedRings(resolved);
      shellSign ||= Math.sign(ringArea(shells[0]));
      for (const ring of shells) out.push(Math.sign(ringArea(resolved[0][0])) === shellSign ? ring : ring.slice().reverse());
    } else {
      shellSign ||= sign;
      out.push(sign === shellSign ? shell : shell.slice().reverse());
    }
    for (const hole of holes) {
      out.push(hole.length >= 4 && Math.sign(ringArea(hole)) === shellSign ? hole.slice().reverse() : hole);
    }
  }
  return out;
}

/** @internal Closed `rings` as one nonzero path, each keeping the direction it is given in; one of fewer than three
 *  points is dropped. */
export function ringsAsDrawn(rings: readonly Ring[]): PolygonPath {
  const kept = rings.filter((ring) => ring.length >= 4); // 3 unique + 1 closing minimum
  const points = kept.reduce((n, ring) => n + ring.length - 1, 0);
  const commands = new Uint8Array(points + kept.length);
  const world = new Float64Array(points * 2);
  let ci = 0;
  let pi = 0;
  for (const ring of kept) {
    // The repeated closing vertex is dropped: M, an L to each other point, then Z.
    for (let k = 0; k < ring.length - 1; k++) {
      commands[ci++] = k === 0 ? PATH_M : PATH_L;
      world[pi++] = ring[k][0];
      world[pi++] = ring[k][1];
    }
    commands[ci++] = PATH_Z;
  }
  return polygonPathFrom(commands, world, 'nonzero');
}
