/**
 * The line a connector's labels stand on: its route as routed. A line jump is only how a route is drawn over another,
 * so a label stands where it would without one, and routing, which runs before jumps are worked out, agrees.
 */
import { polylineFromPoints, type Path, type Vec2 } from '@weasel-js/core/math';
import {
  DEFAULT_FLATTEN_TOLERANCE, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, flattenCubic, flattenQuadratic, forEachSegment, originOf, worldCoords,
} from '@weasel-js/geom';
import { diagramEdgeOf } from '../edgeTrait';

/** The points of each run of `path`, curves flattened: one run for a whole connector, a stub at each end for one split
 *  across pages. `hopped` leaves out each line jump, a curve and the line up to where it starts, so the run goes
 *  straight across where it bows. */
export function runsOf(path: Path | null, hopped = false): Vec2[][] {
  if (path === null || path.kind !== 'polygon') return [];
  const { commands } = path;
  const coords = worldCoords(path);
  const runs: Vec2[][] = [];
  const flat: number[] = [];
  forEachSegment(commands, coords, (cmd, ci, x0, y0, i, opens) => {
    if (cmd === PATH_M) {
      runs.push([{ x: coords[ci]!, y: coords[ci + 1]! }]);
      return;
    }
    if (opens || runs.length === 0) runs.push([{ x: x0, y: y0 }]);
    const run = runs[runs.length - 1]!;
    if (hopped && (cmd === PATH_C || commands[i + 1] === PATH_C)) return;
    flat.length = 0;
    if (cmd === PATH_L) flat.push(coords[ci]!, coords[ci + 1]!);
    else if (cmd === PATH_Q) flattenQuadratic(x0, y0, coords[ci]!, coords[ci + 1]!, coords[ci + 2]!, coords[ci + 3]!, DEFAULT_FLATTEN_TOLERANCE, flat);
    else if (cmd === PATH_C) {
      flattenCubic(
        x0, y0, coords[ci]!, coords[ci + 1]!, coords[ci + 2]!, coords[ci + 3]!, coords[ci + 4]!, coords[ci + 5]!, DEFAULT_FLATTEN_TOLERANCE, flat,
      );
    } else if (cmd === PATH_Z && run.length > 0) flat.push(run[0]!.x, run[0]!.y);
    for (let k = 0; k + 1 < flat.length; k += 2) run.push({ x: flat[k]!, y: flat[k + 1]! });
  }, originOf(path));
  return runs.filter((r) => r.length >= 2);
}

/** The line `edge`'s labels stand on, where it draws `path`: `path` without its line jumps, or `path` itself where it
 *  draws none, a connector split across pages included. */
export function labelRoute(edge: { data: unknown }, path: Path): Path {
  const hops = diagramEdgeOf(edge)?.hops;
  if (hops === undefined || hops.length === 0 || path.kind !== 'polygon' || !path.commands.includes(PATH_C)) return path;
  const [run, ...more] = runsOf(path, true);
  return run === undefined || more.length > 0 ? path : polylineFromPoints(run);
}
