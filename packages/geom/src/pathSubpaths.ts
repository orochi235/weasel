/**
 * A path flattened into runs of points, sorted by whether each subpath
 * encloses area: what the hit tests in `pathHitTest.ts` walk.
 */
import { forEachSegment, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from './commands';
import { DEFAULT_FLATTEN_TOLERANCE, flattenCubic, flattenQuadratic } from './flatten';
import { fillsOpenSubpaths } from './openFill';
import type { PolygonPath } from './path';
import { resolveCorners } from './paths/corners';
import { originOf, worldCoords } from './paths/pathOrigin';
import { createPart } from '@weasel-js/registry';

/** How many tolerances' flattenings one path keeps. */
const TOLERANCES_KEPT = 4;

/**
 * `path` flattened to interleaved `[x, y, …]` runs, sorted by whether each
 * subpath encloses area. A `Z` closing fewer than three points yields an open
 * run, as does any subpath a `Z` never ends; a lone point draws nothing and is
 * left out. The closing edge of a closed run back to its first vertex is
 * implicit. Corner shapes are walked expanded. A path keeps the flattenings
 * of its last few tolerances.
 */
export function flatSubpaths(path: PolygonPath, tolerance: number): FlatSubpaths {
  const byTolerance = flattened(path);
  let flat = byTolerance.get(tolerance);
  if (!flat) {
    // A tolerance can follow the zoom, so a long-lived path keeps only its latest few.
    const oldest = byTolerance.keys().next();
    if (byTolerance.size >= TOLERANCES_KEPT && !oldest.done) byTolerance.delete(oldest.value);
    byTolerance.set(tolerance, (flat = flatten(path, tolerance)));
  }
  return flat;
}

/** A path's flattened runs; shared between callers, so never written to. */
export interface FlatSubpaths {
  closed: readonly (readonly number[])[];
  open: readonly (readonly number[])[];
}

const flattened = createPart<PolygonPath, Map<number, FlatSubpaths>>(() => new Map());

function flatten(path: PolygonPath, tolerance: number): FlatSubpaths {
  const drawn = resolveCorners(path);
  const { commands } = drawn;
  const coords = worldCoords(drawn);
  const closed: number[][] = [];
  const open: number[][] = [];
  let sub: number[] = [];

  forEachSegment(commands, coords, (cmd, ci, curX, curY, _i, opensSubpath) => {
    if (opensSubpath) sub = [curX, curY];
    switch (cmd) {
      case PATH_M:
        if (sub.length >= 4) open.push(sub);
        sub = [coords[ci], coords[ci + 1]];
        break;
      case PATH_L:
        sub.push(coords[ci], coords[ci + 1]);
        break;
      case PATH_C:
        flattenCubic(
          curX, curY,
          coords[ci], coords[ci + 1],
          coords[ci + 2], coords[ci + 3],
          coords[ci + 4], coords[ci + 5],
          tolerance, sub,
        );
        break;
      case PATH_Q:
        flattenQuadratic(
          curX, curY,
          coords[ci], coords[ci + 1],
          coords[ci + 2], coords[ci + 3],
          tolerance, sub,
        );
        break;
      case PATH_Z:
        if (sub.length >= 6) closed.push(sub);
        else if (sub.length >= 4) open.push(sub);
        sub = [];
        break;
      default:
        throw new Error(`pathHitTest: unknown command ${cmd}`);
    }
  }, originOf(drawn));
  if (sub.length >= 4) open.push(sub);
  return { closed, open };
}

/** `flatSubpaths`, with each open run a fill closes moved among the closed. */
export function regionSubpaths(path: PolygonPath, opts: { flattenTolerance?: number }): FlatSubpaths {
  const flat = flatSubpaths(path, opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE);
  if (!fillsOpenSubpaths(path)) return flat;
  return {
    closed: [...flat.closed, ...flat.open.filter((sub) => sub.length >= 6)],
    open: flat.open.filter((sub) => sub.length < 6),
  };
}

export function closedSubpaths(
  path: PolygonPath,
  opts: { flattenTolerance?: number },
): readonly (readonly number[])[] {
  return regionSubpaths(path, opts).closed;
}
