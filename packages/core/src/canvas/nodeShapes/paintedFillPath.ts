import { fillsOpenSubpaths, joinPaths, PATH_Z, splitSubpaths, type Path, type PolygonPath } from '@weasel-js/geom';

const closedFill = new WeakMap<PolygonPath, PolygonPath | null>();

/** The contours a path fills, with the original winding rule. */
export function paintedFillPath(path: Path): Path | null {
  if (path.kind === 'rect') return path;
  if (path.commands.length === 0) return null;
  if (fillsOpenSubpaths(path)) return path;
  const held = closedFill.get(path);
  if (held !== undefined) return held;
  const subpaths = splitSubpaths(path);
  const closed = subpaths.filter((part) => part.commands.at(-1) === PATH_Z);
  const fill = closed.length === 0 ? null
    : closed.length === subpaths.length ? path : { ...joinPaths(closed), fillRule: path.fillRule };
  closedFill.set(path, fill);
  return fill;
}
