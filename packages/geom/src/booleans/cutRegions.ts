/** Grouping traced loops into regions, and writing contours back out as paths. */

import type { PolygonPath, PathFillRule } from '../path';
import type { Point } from '../paths/cubicMath';
import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z } from '../commands';
import { type Contour, signedArea } from './contourSegments';
import { type Subpath, contourWithin } from './contours';
import { polygonPathFrom } from '../paths/pathOrigin';

/** Group loops into regions: each positive loop with the holes it immediately contains, on its curves as drawn. */
export function assembleRegions(outers: Contour[], holes: Contour[]): Contour[][] {
  const regions = outers.map((o) => ({ loops: [o], area: signedArea(o) }));
  for (const h of holes) {
    let best: (typeof regions)[number] | null = null;
    for (const r of regions) {
      if ((!best || r.area < best.area) && contourWithin(h, r.loops[0])) best = r;
    }
    best?.loops.push(h);
  }
  return regions.map((r) => r.loops);
}

export const toPath = (loops: readonly Contour[], fillRule: PathFillRule): PolygonPath =>
  writePath(loops.map((loop) => ({ segs: closingTrimmed(loop), closed: true })), fillRule);

function closingTrimmed(loop: Contour): Contour {
  const last = loop[loop.length - 1];
  const start = loop[0][0];
  return loop.length > 1 && last.length === 2 && last[1].x === start.x && last[1].y === start.y
    ? loop.slice(0, -1) : loop;
}

export function writePath(subpaths: Subpath[], fillRule: PathFillRule, origin?: Point): PolygonPath {
  const { cmds, xs } = pathCommands(subpaths);
  return polygonPathFrom(cmds, xs, fillRule, origin);
}

export function pathCommands(subpaths: readonly Subpath[]): { cmds: number[]; xs: number[] } {
  const cmds: number[] = [];
  const xs: number[] = [];
  for (const { segs, closed } of subpaths) {
    cmds.push(PATH_M);
    xs.push(segs[0][0].x, segs[0][0].y);
    for (const s of segs) {
      cmds.push(s.length === 2 ? PATH_L : s.length === 3 ? PATH_Q : PATH_C);
      for (let i = 1; i < s.length; i++) xs.push(s[i].x, s[i].y);
    }
    if (closed) cmds.push(PATH_Z);
  }
  return { cmds, xs };
}
