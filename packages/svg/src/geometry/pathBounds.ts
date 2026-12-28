import { boundsOfPath, type Path } from '@weasel-js/geom';

export function pathBounds(path: Path): { minX: number; minY: number; maxX: number; maxY: number } {
  const b = boundsOfPath(path);
  return { minX: b.x, minY: b.y, maxX: b.x + b.width, maxY: b.y + b.height };
}
