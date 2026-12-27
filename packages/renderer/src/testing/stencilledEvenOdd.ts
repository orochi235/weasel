import { MAX_EVENODD_RESOLVE_WORK } from '@weasel-js/geom/tessellate';
import { flatSubpaths, PATH_L, PATH_M, PATH_Z, type PolygonPath } from '@weasel-js/geom';

/** A closed walk along every line between two of its points, once each: enough
 *  of them, however few points, that resolving a fill with them would pass the
 *  tessellator's budget. Steps of each length return to the first point having
 *  met all the others, the number of points being prime. */
const POINTS = 47;
const WALK: number[] = [];
for (let step = 1; step <= (POINTS - 1) / 2; step++) {
  for (let k = 0; k < POINTS; k++) WALK.push((k * step) % POINTS);
}
if (WALK.length ** 2 <= MAX_EVENODD_RESOLVE_WORK) throw new Error('stencilledEvenOdd: the tessellator would resolve this');

/** Two times around, so the edges add up rather than cancel, and every triangle
 *  of the added contour's fan is drawn twice and leaves parity as it was. */
const PADDING = [...WALK, ...WALK];

/** Add a contour of no area along the outline's longest edge, to force the
 * stencil route for fills and clips.
 * Stroking the path would also stroke the added contour. */
export function stencilledEvenOdd(path: Omit<PolygonPath, 'fillRule'> & { fillRule?: string }): PolygonPath {
  const evenOdd: PolygonPath = { ...path, fillRule: 'evenodd' };
  const { open, closed } = flatSubpaths(evenOdd, 0.25);
  const edge = longestEdge([...closed, ...open]);
  if (!edge) return evenOdd;
  const points = pointsAlong(edge, path.origin);
  const c = path.coords;
  const coords = new Float32Array(c.length + PADDING.length * 2);
  coords.set(c);
  PADDING.forEach((p, k) => { coords.set(points[p], c.length + k * 2); });
  const commands = new Uint8Array(path.commands.length + PADDING.length + 1).fill(PATH_L);
  commands.set(path.commands);
  commands[path.commands.length] = PATH_M;
  commands[commands.length - 1] = PATH_Z;
  return { ...evenOdd, commands, coords };
}

type Segment = [x0: number, y0: number, x1: number, y1: number];

function longestEdge(runs: readonly (readonly number[])[]): Segment | null {
  let longest: Segment | null = null;
  let length = 0;
  for (const run of runs) {
    for (let i = 2; i < run.length; i += 2) {
      const edge: Segment = [run[i - 2], run[i - 1], run[i], run[i + 1]];
      const l = Math.hypot(edge[2] - edge[0], edge[3] - edge[1]);
      if (l <= length) continue;
      longest = edge;
      length = l;
    }
  }
  return longest;
}

/** Points spaced evenly along `edge`, as a path with `origin` stores them. */
function pointsAlong([x0, y0, x1, y1]: Segment, origin: PolygonPath['origin']): [number, number][] {
  const ox = origin?.x ?? 0, oy = origin?.y ?? 0;
  const points = Array.from({ length: POINTS }, (_, k): [number, number] => {
    const s = k / (POINTS - 1);
    return [Math.fround(x0 + (x1 - x0) * s - ox), Math.fround(y0 + (y1 - y0) * s - oy)];
  });
  if (new Set(points.map(String)).size < POINTS) {
    throw new Error('stencilledEvenOdd: the outline is too small, this far out, for its points to differ');
  }
  return points;
}
