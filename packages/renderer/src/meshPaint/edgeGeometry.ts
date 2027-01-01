import type { MeshPatch, MeshPoint } from './surface';

export type Edge = [MeshPoint, MeshPoint, MeshPoint, MeshPoint];

/** How far apart two points may sit and still be copies of one: a billionth of the mesh's extent, so the
 *  test means the same wherever the mesh sits and at whatever scale. */
export function pointsMatch(a: MeshPoint, b: MeshPoint, tolerance: number): boolean {
  return Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
}

export function toleranceOf(patches: readonly MeshPatch[]): number {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const patch of patches) {
    for (const p of patch.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
  }
  return patches.length > 0 ? 1e-9 * Math.max(maxX - minX, maxY - minY) : 0;
}

export function straightEdge([a, b, c, d]: Edge, tolerance: number): boolean {
  const dx = d.x - a.x, dy = d.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length <= tolerance) return false;
  return [b, c].every(({ x, y }) => {
    const along = ((x - a.x) * dx + (y - a.y) * dy) / length;
    const away = ((x - a.x) * dy - (y - a.y) * dx) / length;
    return along >= -tolerance && along <= length + tolerance && Math.abs(away) <= tolerance;
  });
}

