/**
 * The mesh a pin warp deforms: the path's filled region triangulated with
 * its outline as the triangles' edges, so two parts of the shape share a
 * triangle only where the fill joins them. Interior points on an even lattice
 * keep the triangles near equilateral, and each pin gets a vertex of its own.
 */
import earcut from 'earcut';
import type { PolygonPath } from '../path';
import type { Point } from '../paths/cubicMath';
import { resolveCorners } from '../paths/corners';
import { boundsOfPath } from '../paths/bounds';
import { polygonContainsPoint } from '../polyline';
import { flattenPolygon } from '../tessellate/tessellate';
import { nonzeroContours, resolveEvenOdd, type FlattenedContours } from '../tessellate/crossings';
import { evenOddContours } from '../tessellate/evenOdd';
import { nestRings, type Ring } from '../tessellate/nesting';
import type { ArapMesh } from './arap';
import { refineTriangulation } from './refine';
import { addOrigin } from '../paths/pathOrigin';
import { nearestOnSegment } from '../nearest';
import { pointSegmentDistance } from '../points2';
import { lerp } from '../scalar';
import { forEachSegment, PATH_M, PATH_Q, PATH_C, PATH_Z } from '../commands';
import { DEFAULT_FLATTEN_TOLERANCE } from '../flatten';

/** A pin warp's mesh, and the vertex standing for each pin. */
export interface PinWarpMesh extends ArapMesh {
  pinVertex: Int32Array;
}

/** Options for {@link pinWarpMesh}. */
export interface PinWarpMeshOptions {
  /** Roughly how many vertices to spread over the region. Default 400. */
  vertices?: number;
}

interface MeshPoint {
  x: number;
  y: number;
  pins: number[];
}

/** One filled piece: its outline, its holes, and the points inside it. */
interface Region {
  rings: MeshPoint[][];
  inner: MeshPoint[];
}

interface Outline {
  flat: FlattenedContours;
  rings: Ring[];
  /** Whether a ring wound `w` times is fill. */
  filled: (w: number) => boolean;
}

function contourFlatness(path: PolygonPath): (command: number) => number {
  const curves = new Map<number, { contour: number; key: string }>();
  const extents: number[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let contour = 0;
  const include = (x: number, y: number) => {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  };
  const finish = () => {
    extents.push(Math.max(maxX - minX, maxY - minY));
    contour++;
    minX = minY = Infinity;
    maxX = maxY = -Infinity;
  };
  const { commands, coords } = path;
  forEachSegment(commands, coords, (cmd, at, x, y, command, opens) => {
    if ((cmd === PATH_M || opens) && minX !== Infinity) finish();
    if (cmd !== PATH_M) include(x, y);
    if (cmd === PATH_Z) return;
    const pairs = cmd === PATH_C ? 3 : cmd === PATH_Q ? 2 : 1;
    for (let i = 0; i < pairs; i++) include(coords[at + 2 * i], coords[at + 2 * i + 1]);
    if (pairs === 1) return;
    const points = [`${x},${y}`];
    for (let i = 0; i < pairs; i++) points.push(`${coords[at + 2 * i]},${coords[at + 2 * i + 1]}`);
    const forward = points.join(';'), reverse = points.reverse().join(';');
    curves.set(command, { contour, key: forward < reverse ? forward : reverse });
  }, { x: 0, y: 0 });
  finish();
  const tolerances = new Map<string, number>();
  for (const { contour, key } of curves.values()) {
    const fine = Math.min(DEFAULT_FLATTEN_TOLERANCE, extents[contour] / 1000) || DEFAULT_FLATTEN_TOLERANCE;
    tolerances.set(key, Math.min(fine, tolerances.get(key) ?? fine));
  }
  return (command) => tolerances.get(curves.get(command)!.key)!;
}

/** `path`'s outline as rings that do not cross, nested, and which windings are fill; as the renderer resolves it. */
function ringsOf(path: PolygonPath): Outline {
  const flat = flattenPolygon(path, contourFlatness(path));
  addOrigin(path, flat.coords);
  const nonzero = (w: number) => w !== 0;
  if (path.fillRule === 'evenodd') {
    const direct = evenOddContours(flat);
    if (direct) return { flat: direct.contours, rings: direct.rings, filled: nonzero };
    // No stencil draws this fill, so its crossings are resolved however many there are.
    const resolved = resolveEvenOdd(flat, Infinity);
    if (resolved) return { flat: resolved, rings: nestRings(resolved), filled: nonzero };
    return { flat, rings: nestRings(flat), filled: (w) => w % 2 !== 0 };
  }
  const { contours, rings } = nonzeroContours(flat);
  return { flat: contours, rings, filled: nonzero };
}

/** The ring from vertex `start` to `end` of `coords`, with no edge longer than `h`. */
function resample(coords: number[], start: number, end: number, h: number): MeshPoint[] {
  const out: MeshPoint[] = [];
  for (let i = start; i < end; i++) {
    const j = i + 1 === end ? start : i + 1;
    const ax = coords[2 * i], ay = coords[2 * i + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(coords[2 * j] - ax, coords[2 * j + 1] - ay) / h));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push({ x: lerp(ax, coords[2 * j], t), y: lerp(ay, coords[2 * j + 1], t), pins: [] });
    }
  }
  return out.filter((p, i) => {
    const q = out[(i + 1) % out.length];
    return out.length < 2 || p.x !== q.x || p.y !== q.y;
  });
}

/** The filled pieces of `outline`, their edges no longer than `h`, and how much they cover. */
function regionsOf({ flat, rings, filled }: Outline, h: number): { regions: Region[]; area: number } {
  const regions = new Map<number, Region>();
  let area = 0;
  rings.forEach((r, i) => {
    if (r.area === 0 || !filled(r.winding)) return;
    if (r.parent >= 0 && filled(rings[r.parent].winding)) return;
    regions.set(i, { rings: [resample(flat.coords, r.start, r.end, h)], inner: [] });
    area += Math.abs(r.area);
  });
  rings.forEach((r) => {
    const outer = r.area !== 0 && !filled(r.winding) ? regions.get(r.parent) : undefined;
    if (!outer) return;
    outer.rings.push(resample(flat.coords, r.start, r.end, h));
    area -= Math.abs(r.area);
  });
  return { regions: [...regions.values()], area };
}

const flatRing = (ring: MeshPoint[]) => ring.flatMap((p) => [p.x, p.y]);

function inside(region: Region, x: number, y: number, flats = region.rings.map(flatRing)): boolean {
  return flats.every((ring, i) => polygonContainsPoint(ring, x, y) === (i === 0));
}

/** The nearest point on any ring of `region` to `(x, y)`. */
function nearestEdge(region: Region, x: number, y: number): { d: number; ring: number; edge: number; t: number } {
  let best = { d: Infinity, ring: 0, edge: 0, t: 0 };
  region.rings.forEach((ring, r) => ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const { t, distance: d } = nearestOnSegment(x, y, a.x, a.y, b.x, b.y);
    if (d < best.d) best = { d, ring: r, edge: i, t };
  }));
  return best;
}

/** Give pin `k` a vertex: on the outline where it is on or outside it, inside where it is inside. */
function placePin(regions: Region[], pin: Point, k: number, h: number): void {
  const home = regions.find((r) => inside(r, pin.x, pin.y));
  const near = (home ? [home] : regions)
    .map((region) => ({ region, ...nearestEdge(region, pin.x, pin.y) }))
    .reduce((a, b) => (b.d < a.d ? b : a));
  const spot = 1e-9 * h;
  if (home && near.d > spot) {
    const same = home.inner.find((p) => Math.hypot(p.x - pin.x, p.y - pin.y) < spot);
    if (same) same.pins.push(k);
    else home.inner.push({ x: pin.x, y: pin.y, pins: [k] });
    return;
  }
  const ring = near.region.rings[near.ring];
  const a = ring[near.edge], b = ring[(near.edge + 1) % ring.length];
  const at = { x: lerp(a.x, b.x, near.t), y: lerp(a.y, b.y, near.t) };
  const da = Math.hypot(at.x - a.x, at.y - a.y), db = Math.hypot(at.x - b.x, at.y - b.y);
  if (Math.min(da, db) <= spot) (da <= db ? a : b).pins.push(k);
  else ring.splice(near.edge + 1, 0, { ...at, pins: [k] });
}

/** Whether any edge of `rings` passes within `r` of a point, through a grid of cells `r` wide. */
function clearanceTest(rings: MeshPoint[][], r: number): (x: number, y: number) => boolean {
  const cells = new Map<string, [MeshPoint, MeshPoint][]>();
  const key = (i: number, j: number) => `${i},${j}`;
  for (const ring of rings) {
    ring.forEach((a, n) => {
      const b = ring[(n + 1) % ring.length];
      for (let i = Math.floor(Math.min(a.x, b.x) / r); i <= Math.floor(Math.max(a.x, b.x) / r); i++) {
        for (let j = Math.floor(Math.min(a.y, b.y) / r); j <= Math.floor(Math.max(a.y, b.y) / r); j++) {
          const k = key(i, j);
          const list = cells.get(k);
          if (list) list.push([a, b]);
          else cells.set(k, [[a, b]]);
        }
      }
    });
  }
  return (x, y) => {
    const ci = Math.floor(x / r), cj = Math.floor(y / r);
    for (let i = ci - 1; i <= ci + 1; i++) {
      for (let j = cj - 1; j <= cj + 1; j++) {
        for (const [a, b] of cells.get(key(i, j)) ?? []) {
          if (pointSegmentDistance(x, y, a.x, a.y, b.x, b.y) < r) return true;
        }
      }
    }
    return false;
  };
}

/** Where the horizontal line at `y` crosses any of `rings`, sorted; a point on it is inside where an odd count lie left of it. */
function crossingsAt(rings: MeshPoint[][], y: number): number[] {
  const xs: number[] = [];
  for (const ring of rings) {
    ring.forEach((a, n) => {
      const b = ring[(n + 1) % ring.length];
      if ((a.y > y) !== (b.y > y)) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    });
  }
  return xs.sort((p, q) => p - q);
}

/** Points of a triangular lattice of spacing `h` inside `region`, clear of its outline and its pins. */
function fillLattice(region: Region, h: number): void {
  const outer = region.rings[0];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of outer) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const pins = [...region.inner];
  const nearOutline = clearanceTest(region.rings, 0.5 * h);
  const rowH = h * Math.sqrt(3) / 2;
  for (let row = 0, y = y0 + rowH / 2; y < y1; row++, y += rowH) {
    const xs = crossingsAt(region.rings, y);
    let left = 0;
    for (let x = x0 + (row % 2 ? 3 * h / 4 : h / 4); x < x1; x += h) {
      while (left < xs.length && xs[left] < x) left++;
      if (left % 2 === 0 || nearOutline(x, y)) continue;
      if (pins.some((p) => Math.hypot(p.x - x, p.y - y) < 0.5 * h)) continue;
      region.inner.push({ x, y, pins: [] });
    }
  }
}

/**
 * The mesh a pin warp with pins at `pins` deforms over `path`'s fill. A pin
 * inside the fill gets a vertex where it is; one on the outline, or off the
 * shape, gets the nearest point of the outline. Pins on one spot share a vertex.
 */
export function pinWarpMesh(path: PolygonPath, pins: readonly Point[], opts: PinWarpMeshOptions = {}): PinWarpMesh {
  const drawn = resolveCorners(path);
  const box = boundsOfPath(drawn);
  const size = Math.max(box.width, box.height);
  const empty = { vertices: new Float64Array(0), triangles: new Uint32Array(0), pinVertex: new Int32Array(pins.length).fill(-1) };
  if (!(size > 0)) return empty;
  const outline = ringsOf(drawn);
  const { area } = regionsOf(outline, size);
  const h = Math.max(Math.sqrt(Math.max(area, 0) / (opts.vertices ?? 400)), size / 400);
  const { regions } = regionsOf(outline, h);
  if (regions.length === 0) return empty;
  pins.forEach((p, k) => placePin(regions, p, k, h));
  const vertices: number[] = [];
  const triangles: number[] = [];
  const pinVertex = new Int32Array(pins.length).fill(-1);
  for (const region of regions) {
    fillLattice(region, h);
    const points = [...region.rings.flat(), ...region.inner];
    const holes: number[] = [];
    let at = 0;
    for (const ring of region.rings) { if (at > 0) holes.push(at); at += ring.length; }
    const offset = vertices.length / 2;
    const coords = points.flatMap((p) => [p.x, p.y]);
    const cut = earcut(coords.slice(0, 2 * at), holes.length > 0 ? holes : undefined);
    const held = new Uint8Array(points.length);
    for (const t of refineTriangulation(coords, cut)) { held[t] = 1; triangles.push(t + offset); }
    // A pin whose point no triangle holds is left unplaced, as one off every region is.
    points.forEach((p, i) => { if (held[i]) for (const k of p.pins) pinVertex[k] = offset + i; });
    for (const coord of coords) vertices.push(coord);
  }
  return { vertices: Float64Array.from(vertices), triangles: Uint32Array.from(triangles), pinVertex };
}
