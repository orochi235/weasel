/**
 * A polygon path's coords read in the path's own space: each pair plus
 * `PolygonPath.origin`, added in doubles. Every reader that answers in that
 * space (hit tests, anchors, booleans, SVG data) reads through here.
 */
import { PATH_M, PATH_Z } from '../commands';
import { fillsOpenSubpaths } from '../openFill';
import type { PathFillRule, PathOpenFill, PolygonPath } from '../path';
import { flatAnchorIndices } from './cornerCarry';
import { compactCorners, type CornerSpec } from './cornerSpec';
import type { Point } from './cubicMath';

const ZERO: { readonly x: number; readonly y: number } = Object.freeze({ x: 0, y: 0 });

/** The point `path`'s coords are measured from: `(0, 0)` when it has none. */
export function originOf(path: PolygonPath): { readonly x: number; readonly y: number } {
  return path.origin ?? ZERO;
}

/** Coordinate pair `i` of `path` (coords `2i`, `2i + 1`) in the path's own space. */
export function pathPoint(path: PolygonPath, i: number): Point {
  const o = originOf(path);
  return { x: o.x + path.coords[2 * i], y: o.y + path.coords[2 * i + 1] };
}

/**
 * `path.coords` in the path's own space, in doubles: the coords themselves
 * when the path has no origin, else a `Float64Array` of each pair plus it.
 */
export function worldCoords(path: PolygonPath): Float32Array | Float64Array {
  return path.origin ? addOrigin(path, Float64Array.from(path.coords)) : path.coords;
}

/** `xy`, interleaved pairs measured from `path`'s origin, moved into the
 *  path's own space in place: for a reader that derived offsets from the coords. */
export function addOrigin<T extends { [i: number]: number; readonly length: number }>(path: PolygonPath, xy: T): T {
  const o = path.origin;
  if (o === undefined) return xy;
  for (let i = 0; i + 1 < xy.length; i += 2) {
    xy[i] += o.x;
    xy[i + 1] += o.y;
  }
  return xy;
}

/** `world`, interleaved pairs in a path's own space, as the float32 coords
 *  of a path measured from `origin`: the inverse of {@link worldCoords}. */
export function coordsFrom(origin: { readonly x: number; readonly y: number } | undefined, world: ArrayLike<number>): Float32Array {
  const ox = origin?.x ?? 0, oy = origin?.y ?? 0;
  const out = new Float32Array(world.length);
  for (let i = 0; i + 1 < world.length; i += 2) {
    out[i] = world[i] - ox;
    out[i + 1] = world[i + 1] - oy;
  }
  return out;
}

/** A polygon path of `commands` through `world`, interleaved pairs in the path's own space, measured from
 *  the origin {@link originFor} picks for them. */
export function polygonPathFrom(commands: ArrayLike<number>, world: ArrayLike<number>, fillRule: PathFillRule): PolygonPath {
  const origin = originFor(world);
  return {
    kind: 'polygon', commands: commands instanceof Uint8Array ? commands : Uint8Array.from(commands), coords: coordsFrom(origin, world), fillRule, ...(origin ? { origin } : {}),
  };
}

/**
 * How far from 0 a coordinate may sit before a producer that picks its own
 * origin (`PathBuilder.build`, `transformPath`'s `autoOrigin`) gives the
 * path one: 2^14. Past it a float32 coordinate's step is 1/512 world unit or
 * coarser, so its rounding reaches 1/16 px at 64x zoom; inside it, paths in a
 * document near 0 stay as they always were.
 */
export const ORIGIN_THRESHOLD = 16_384;

/** The origin a path through the interleaved pairs `xy` is measured from: none
 *  while every coordinate is within {@link ORIGIN_THRESHOLD} of 0, else the
 *  center of their bounds, rounded to whole units. */
export function originFor(xy: ArrayLike<number>): { x: number; y: number } | undefined {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i + 1 < xy.length; i += 2) {
    const x = xy[i], y = xy[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const reach = Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY));
  if (!(reach >= ORIGIN_THRESHOLD) || !Number.isFinite(reach)) return undefined;
  return { x: Math.round(minX / 2 + maxX / 2), y: Math.round(minY / 2 + maxY / 2) };
}

/**
 * `parts` as one `'nonzero'` compound path. It is measured from the first
 * part's origin while every part lies within {@link ORIGIN_THRESHOLD} of it,
 * else from {@link originFor} over every part; a part measured from another
 * origin is re-measured in doubles. A part that opens with a drawing command
 * gains an `M` at its own start, and any part's leading closes, which have
 * no subpath of their own to close, are dropped. Each part's corner specs move with its
 * anchors. `openFill` is the one the parts holding an open subpath share; where
 * they disagree it is the first such part's, with a warning.
 */
export function joinPaths(parts: readonly PolygonPath[]): PolygonPath {
  let nk = 0;
  for (const p of parts) nk += p.coords.length;
  return joinPathsFrom(parts, joinedOrigin(parts, nk));
}

/** {@link joinPaths}, measured from `origin` whatever the parts hold: for a caller rejoining pieces
 *  of one path, whose coordinates its own frame already stores. */
export function joinPathsFrom(
  parts: readonly PolygonPath[],
  origin: { readonly x: number; readonly y: number } | undefined,
): PolygonPath {
  let nc = 0, nk = 0;
  for (const p of parts) { nc += p.commands.length; nk += p.coords.length; }
  const leads = parts.map((p, i) => leadOf(p, i, origin));
  for (const l of leads) { nc += (l.move ? 1 : 0) - l.skip; nk += l.move ? 2 : 0; }
  const commands = new Uint8Array(nc);
  const coords = new Float32Array(nk);
  let ci = 0, ki = 0;
  parts.forEach((p, i) => {
    const { skip, move } = leads[i];
    if (move) { commands[ci++] = PATH_M; coords.set(move, ki); ki += 2; }
    commands.set(p.commands.subarray(skip), ci); ci += p.commands.length - skip;
    coords.set(sameOrigin(p.origin, origin) ? p.coords : coordsFrom(origin, worldCoords(p)), ki); ki += p.coords.length;
  });
  const joined: PolygonPath = { kind: 'polygon', commands, coords, fillRule: 'nonzero' };
  const corners = joinedCorners(parts, leads, joined);
  const openFill = joinedOpenFill(parts);
  return {
    ...joined,
    ...(openFill !== undefined ? { openFill } : {}),
    ...(corners ? { corners } : {}),
    ...(origin ? { origin } : {}),
  };
}

/** How part `i` opens in the joined stream: how many leading closes it drops, and
 *  the `M`, measured from `origin`, it needs at its own start. */
interface Lead { skip: number; move: Float32Array | null }

function leadOf(p: PolygonPath, i: number, origin: Origin): Lead {
  // A leading close has no subpath of its own: joined it would close the part before, and given an `M` a dot.
  let skip = 0;
  while (skip < p.commands.length && p.commands[skip] === PATH_Z) skip++;
  const first = p.commands[skip];
  // Alone, a part with no `M` starts at its origin; joined, it would start where the part before left the pen.
  const needs = first !== undefined && first !== PATH_M && (i > 0 || !sameOrigin(p.origin, origin));
  return { skip, move: needs ? coordsFrom(origin, [p.origin?.x ?? 0, p.origin?.y ?? 0]) : null };
}

type Origin = { readonly x: number; readonly y: number } | undefined;

const sameOrigin = (a: Origin, b: Origin): boolean =>
  a === b || ((a?.x ?? 0) === (b?.x ?? 0) && (a?.y ?? 0) === (b?.y ?? 0));

function joinedOrigin(parts: readonly PolygonPath[], nk: number): Origin {
  const first = parts[0]?.origin;
  const fx = first?.x ?? 0, fy = first?.y ?? 0;
  // A part opening with a drawing command starts at its own origin, which the joined path stores in an `M`.
  const starts = parts.filter(startsAtOrigin);
  const world = new Float64Array(nk + 2 * starts.length);
  let at = 0;
  for (const p of parts) {
    const w = worldCoords(p);
    world.set(w, at); at += w.length;
  }
  for (const p of starts) { world[at++] = p.origin?.x ?? 0; world[at++] = p.origin?.y ?? 0; }
  for (let i = 0; i + 1 < world.length; i += 2) {
    if (!(Math.abs(world[i] - fx) < ORIGIN_THRESHOLD && Math.abs(world[i + 1] - fy) < ORIGIN_THRESHOLD)) return originFor(world);
  }
  return first;
}

function startsAtOrigin(p: PolygonPath): boolean {
  for (let i = 0; i < p.commands.length; i++) if (p.commands[i] !== PATH_Z) return p.commands[i] !== PATH_M;
  return false;
}

function joinedCorners(parts: readonly PolygonPath[], leads: readonly Lead[], joined: PolygonPath): (CornerSpec | null)[] | undefined {
  if (!parts.some((p) => p.corners)) return undefined;
  const next: (CornerSpec | null)[] = [];
  const joinedFlat = flatAnchorIndices(joined);
  let command = 0;
  for (const [i, part] of parts.entries()) {
    if (leads[i].move) command++;
    const sourceFlat = flatAnchorIndices(part);
    for (const source of sourceFlat) {
      const target = joinedFlat[command++];
      const spec = part.corners?.[source];
      if (!spec || target < 0 || next[target]) continue;
      while (next.length < target) next.push(null);
      next[target] = spec;
    }
  }
  return compactCorners(next);
}

/** Whether a subpath draws a segment without the `Z` that closes it. */
function holdsOpenSubpath(commands: Uint8Array): boolean {
  let open = false;
  for (let i = 0; i < commands.length; i++) {
    const c = commands[i];
    if (c === PATH_Z) open = false;
    else if (c === PATH_M) { if (open) return true; }
    else open = true;
  }
  return open;
}

function joinedOpenFill(parts: readonly PolygonPath[]): PathOpenFill | undefined {
  const open = parts.filter((p) => holdsOpenSubpath(p.commands));
  if (open.length === 0) return parts.find((p) => p.openFill !== undefined)?.openFill;
  if (open.some((p) => fillsOpenSubpaths(p) !== fillsOpenSubpaths(open[0]))) {
    console.warn('joinPaths: parts disagree on openFill; the joined path takes the first open part\'s');
    return open[0].openFill;
  }
  // They agree today; an explicit rule is a request, so it outlasts a later change of default.
  return open.find((p) => p.openFill !== undefined)?.openFill;
}
