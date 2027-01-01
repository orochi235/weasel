import { createPart } from '@weasel-js/registry';
import { fillsOpenSubpaths, joinPaths, PATH_Z, splitSubpaths, type Path, type PolygonPath } from '@weasel-js/geom';

/** The closed contours of a path that fills no open one: itself where every contour is closed, `null` where none is. */
const closedContours = createPart((path: PolygonPath): PolygonPath | null => {
  const subpaths = splitSubpaths(path);
  const closed = subpaths.filter((part) => part.commands.at(-1) === PATH_Z);
  if (closed.length === 0) return null;
  return closed.length === subpaths.length ? path : { ...joinPaths(closed), fillRule: path.fillRule };
});

/** The contours a path fills, with the original winding rule. */
export function paintedFillPath(path: Path): Path | null {
  if (path.kind === 'rect') return path;
  if (path.commands.length === 0) return null;
  return fillsOpenSubpaths(path) ? path : closedContours(path);
}
