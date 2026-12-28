import { fillsOpenSubpaths, splitByClosure, type Path } from '@weasel-js/geom';

export function clipSilhouette(path: Path): Path | null {
  return path.kind === 'polygon' && !fillsOpenSubpaths(path) ? splitByClosure(path).closed : path;
}
