import { forEachSegment, PATH_M, PATH_Z, pathCommandCoordCount } from '../commands';
import type { Path, PolygonPath } from '../path';
import { resolveCornersWithSources } from '../paths/corners';
import { extractPolylines, IMPLICIT_ANCHOR } from '../tessellate/polyline';
import { lengthTable, type LengthRun, type LengthTable } from './lengthTable';
import { createPart } from '@weasel-js/registry';

/**
 * The exact length table of `path` as a stroke draws it: corners resolved,
 * each curve measured by its arc length rather than by any flattening of it,
 * anchors in authored numbering. Its runs are `extractPolylines`' subpaths,
 * one point per anchor, with each curve's control points, so a curve position
 * on it names the same place on every flattening of the path. A flattening drops
 * every point at a closed run's end that repeats the first, and names each in
 * `closeAnchors`, so it counts the same segments. Its points are
 * the path's coords, measured from the path's origin, which the table carries
 * as its own `origin`. Kept per path.
 */
export const pathLengthTable: (path: Path) => LengthTable<2> = createPart((path: Path): LengthTable<2> => {
  let table: LengthTable<2>;
  if (path.kind === 'rect') {
    table = lengthTable(extractPolylines(path), 2);
  } else {
    const { path: resolved, anchorSources } = resolveCornersWithSources(path);
    table = lengthTable(authoredRuns(resolved), 2, anchorSources);
    if (path.origin) table = { ...table, origin: path.origin };
  }
  return table;
});

/** A subpath of a path as its commands author it, being built: a point per anchor, a control entry per segment. */
interface AuthoredRun {
  points: number[];
  ids: number[];
  controls: (number[] | null)[];
  closed: boolean;
  closeAnchor?: number;
}

/** The subpaths of a corner-resolved `path`, in the order and numbering `extractPolylines` gives them. */
function authoredRuns(path: PolygonPath): LengthRun[] {
  const { commands, coords } = path;
  const runs: AuthoredRun[] = [];
  let run: AuthoredRun | undefined;
  let anchor = 0;
  let startAnchor = IMPLICIT_ANCHOR;
  const begin = (x: number, y: number, id: number): void => {
    run = { points: [x, y], ids: [id], controls: [], closed: false };
    runs.push(run);
  };
  forEachSegment(commands, coords, (cmd, ci, penX, penY, _i, opensSubpath) => {
    if (opensSubpath) begin(penX, penY, startAnchor);
    if (cmd === PATH_M) {
      startAnchor = anchor++;
      begin(coords[ci], coords[ci + 1], startAnchor);
    } else if (cmd === PATH_Z) {
      if (run && !run.closed) close(run);
    } else if (run) {
      const count = pathCommandCoordCount(cmd);
      if (count === undefined) return;
      const at = ci + count - 2;
      run.controls.push(at > ci ? Array.from(coords.subarray(ci, at)) : null);
      run.points.push(coords[at], coords[at + 1]);
      run.ids.push(anchor++);
    }
  }, { x: 0, y: 0 });
  return runs.map(({ ids, ...rest }) => ({ ...rest, anchorA: ids, anchorB: ids, anchorT: new Float32Array(ids.length) }));
}

/** Close `run`. A last anchor repeating the first point is dropped, so the segment into it is the closing edge; an
 *  earlier one there stays, as its segment is drawn whether or not a flattening keeps it. */
function close(run: AuthoredRun): void {
  const { points, ids, controls } = run;
  run.closed = true;
  const last = points.length - 2;
  if (last === 0) return;
  if (points[last] === points[0] && points[last + 1] === points[1]) {
    points.length = last;
    run.closeAnchor = ids.pop();
  } else {
    controls.push(null);
  }
}
