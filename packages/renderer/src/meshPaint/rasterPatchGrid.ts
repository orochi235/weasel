import type { PatchRaster, PatchVertex } from './patchRaster';
import type { SharedSides } from './sharedBoundary';
import type { MeshPoint } from './surface';

type CellEdges = Map<number, PatchVertex[]>;
type Columns = Map<number, Map<number, CellEdges>>;

function uv(side: number, t: number): [number, number] {
  switch (side) {
    case 0: return [t, 0];
    case 1: return [1, t];
    case 2: return [1 - t, 1];
    default: return [0, 1 - t];
  }
}

/** Substitute the shared points at original grid knots and gather inserted points by boundary cell. */
function stitchBoundary(
  points: PatchVertex[][], grid: number, sides: SharedSides,
  toTexel: (p: MeshPoint) => MeshPoint, color: (u: number, v: number) => number[],
): Columns {
  const columns: Columns = new Map();
  for (const [side, samples] of sides) {
    for (const { t, point } of samples) {
      const [u, v] = uv(side, t);
      const knot = Math.round(t * grid);
      const at = toTexel(point);
      if (knot / grid === t) {
        points[Math.round(u * grid)][Math.round(v * grid)].at = at;
        continue;
      }
      const i = Math.min(grid - 1, Math.floor(u * grid));
      const j = Math.min(grid - 1, Math.floor(v * grid));
      const column = columns.get(i) ?? new Map<number, CellEdges>();
      const cell = column.get(j) ?? new Map<number, PatchVertex[]>();
      const vertices = cell.get(side) ?? [];
      vertices.push({ at, color: color(u, v) });
      cell.set(side, vertices);
      column.set(j, cell);
      columns.set(i, column);
    }
  }
  return columns;
}

function fillRange(raster: PatchRaster, points: PatchVertex[][], i: number, from: number, to: number): void {
  for (let j = from; j < to; j += 1) {
    const a = points[i][j], c = points[i + 1][j + 1];
    raster.fillTriangle(a, points[i + 1][j], c);
    raster.fillTriangle(a, c, points[i][j + 1]);
  }
}

function fillFan(
  raster: PatchRaster, points: PatchVertex[][], grid: number, i: number, j: number, edges: CellEdges,
): void {
  const corners = [points[i][j], points[i + 1][j], points[i + 1][j + 1], points[i][j + 1]];
  const ring: PatchVertex[] = [];
  const inner = i === 0 ? (j === 0 ? 2 : 1) : j === 0 ? (i === grid - 1 ? 3 : 2) : 0;
  let start = 0;
  for (let side = 0; side < 4; side += 1) {
    if (side === inner) start = ring.length;
    ring.push(corners[side]);
    const inserted = edges.get(side);
    if (inserted) ring.push(...inserted);
  }
  for (let k = 1; k < ring.length - 1; k += 1) {
    raster.fillTriangle(ring[start], ring[(start + k) % ring.length], ring[(start + k + 1) % ring.length]);
  }
}

interface BoundaryRaster {
  sides: SharedSides;
  toTexel: (p: MeshPoint) => MeshPoint;
  color: (u: number, v: number) => number[];
}

export function rasterPatchGrid(
  raster: PatchRaster, points: PatchVertex[][], grid: number, seam?: BoundaryRaster,
): void {
  const columns = seam && stitchBoundary(points, grid, seam.sides, seam.toTexel, seam.color);
  for (let i = 0; i < grid; i += 1) {
    const extra = columns?.get(i);
    let first = 0;
    if (extra) {
      for (const [j, edges] of [...extra].sort(([a], [b]) => a - b)) {
        fillRange(raster, points, i, first, j);
        fillFan(raster, points, grid, i, j, edges);
        first = j + 1;
      }
    }
    fillRange(raster, points, i, first, grid);
  }
}
