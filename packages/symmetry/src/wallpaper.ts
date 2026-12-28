import type { SymmetrySpec, WallpaperCell } from './kinds';
import { maxOf, minOf } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';

/** The most copies a wallpaper draws. Past it, the lattice points nearest the
 *  center are kept, so a lattice finer than its extent warrants still draws.
 *  It also caps a repeat's copies and sets the wedge limit (half of it) for
 *  radial and kaleidoscope. */
export const MAX_WALLPAPER_COPIES = 4096;

/** One point of a wallpaper's lattice: `i` steps along `angle` and `j` rows
 *  along the row angle, which together put it at `x`, `y` from the center. */
export interface LatticePoint {
  i: number;
  j: number;
  x: number;
  y: number;
}

/** How many lines and in-extent points a lattice search visits at most, so a nearly
 *  collapsed lattice cannot make the search itself unbounded. */
const SEARCH_BUDGET = 1025 * 1025;

type Ranges = readonly [readonly [number, number], readonly [number, number]];

/** `ranges` cut to the indices within `reach[k]` of 0 on each axis: a lattice index box around the center. */
function indexBox(ranges: Ranges, reach: readonly [number, number]): Ranges {
  const cut = (k: 0 | 1): [number, number] =>
    [Math.max(ranges[k][0], Math.ceil(-reach[k])), Math.min(ranges[k][1], Math.floor(reach[k]))];
  return [cut(0), cut(1)];
}

/**
 * The largest world radius whose lattice index box, cut to `ranges`, holds at most {@link SEARCH_BUDGET} pairs and lines, where
 * a point `r` from the center is at most `r * perUnit[k]` indices from 0 on axis `k`. Every point that radius takes in
 * is in the box, so a point the search skips is farther out than every point it keeps.
 */
function budgetRadius(ranges: Ranges, perUnit: readonly [number, number]): number {
  const size = (r: number): number => {
    const [[i0, i1], [j0, j1]] = indexBox(ranges, [r * perUnit[0], r * perUnit[1]]);
    const ni = Math.max(0, i1 - i0 + 1);
    const nj = Math.max(0, j1 - j0 + 1);
    return ni * nj + Math.min(ni, nj);
  };
  let lo = 0;
  let hi = 1;
  while (size(hi) <= SEARCH_BUDGET && hi < Number.MAX_VALUE / 2) hi *= 2;
  for (let k = 0; k < 200 && lo < hi; k++) {
    const mid = lo + (hi - lo) / 2;
    if (mid === lo || mid === hi) break;
    if (size(mid) <= SEARCH_BUDGET) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** `range`, or `null` when an end of it is not a safe integer. */
const safeRange = ([a, b]: readonly [number, number]): [number, number] | null =>
  Number.isSafeInteger(a) && Number.isSafeInteger(b) ? [a, b] : null;

/** `Math.cos` and `Math.sin` leave 1e-16 where a quarter turn has an exact
 *  0, which a preset axis then carries into every coordinate it mirrors. */
export const exact = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : v);

/**
 * The lattice points of `spec` inside its extent, as offsets from the center,
 * rows in order and steps in order along each. Empty when the lattice has
 * collapsed onto a line or a point. At most `limit` of them, the nearest the
 * center kept.
 */
export function latticePoints(spec: SymmetrySpec, limit = MAX_WALLPAPER_COPIES + 1): LatticePoint[] {
  const ux = exact(Math.cos(spec.angle));
  const uy = exact(Math.sin(spec.angle));
  const vx = exact(Math.cos(spec.angle + spec.rowAngle));
  const vy = exact(Math.sin(spec.angle + spec.rowAngle));
  const ax = ux * spec.spacing;
  const ay = uy * spec.spacing;
  const bx = vx * spec.rowSpacing;
  const by = vy * spec.rowSpacing;
  // The cross product of the unit directions, so a lattice spaced near the double range's end does not overflow it.
  const cross = ux * vy - uy * vx;
  // A box given from its far corner is the same box, as the guide outlines it.
  const e = spec.extent;
  const x = Math.min(e.x, e.x + e.width);
  const y = Math.min(e.y, e.y + e.height);
  const width = Math.abs(e.width);
  const height = Math.abs(e.height);
  // Collapsed when its axes are parallel or a spacing is zero, measured apart so a lattice's scale does not decide it.
  const collapsed = !(Math.abs(cross) > 1e-9) || !(Math.abs(spec.spacing) > 0) || !(Math.abs(spec.rowSpacing) > 0);
  if (collapsed || !(width >= 0) || !(height >= 0)) return [];
  // The extent's corners in lattice coordinates bound the indices worth trying.
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]
    .map(([px, py]) => [(px * vy - py * vx) / cross / spec.spacing, (ux * py - uy * px) / cross / spec.rowSpacing]);
  const lo = (k: 0 | 1) => Math.floor(minOf(corners, (c) => c[k]));
  const hi = (k: 0 | 1) => Math.ceil(maxOf(corners, (c) => c[k]));
  const ranges: Ranges = [[lo(0), hi(0)], [lo(1), hi(1)]];
  // Each axis's rounding is measured against its own coordinates, so a wide extent does not widen a thin one.
  const ex = 1e-9 * Math.max(1, Math.abs(x), Math.abs(x + width));
  const ey = 1e-9 * Math.max(1, Math.abs(y), Math.abs(y + height));
  const extent: Ranges = [[x - ex, x + width + ex], [y - ey, y + height + ey]];
  const steps: Ranges = [[ax, ay], [bx, by]];
  let out = scanLines(ranges, steps, extent, Infinity);
  if (out === null) {
    const perUnit = [1 / Math.abs(cross * spec.spacing), 1 / Math.abs(cross * spec.rowSpacing)] as const;
    const radius = budgetRadius(ranges, perUnit);
    out = scanLines(indexBox(ranges, [radius * perUnit[0], radius * perUnit[1]]), steps, extent, radius);
  }
  if (out === null) return [];
  const nearest = out.points.length <= limit ? out.points : nearestOf(out.points, limit, out.transpose);
  return out.transpose ? nearest.sort(rowOrder) : nearest;
}

/** The step interval where a line meets an axis slab. */
function slab([lo, hi]: readonly [number, number], fixed: number, step: number): readonly [number, number] {
  if (step === 0) return fixed >= lo && fixed <= hi ? [-Infinity, Infinity] : [Infinity, -Infinity];
  return step > 0 ? [(lo - fixed) / step, (hi - fixed) / step] : [(hi - fixed) / step, (lo - fixed) / step];
}

const rowOrder = (a: LatticePoint, b: LatticePoint): number => a.j - b.j || a.i - b.i;

function scanLines(
  ranges: Ranges, steps: Ranges, extent: Ranges, radius: number,
): { points: LatticePoint[]; transpose: boolean } | null {
  const transpose = ranges[0][1] - ranges[0][0] < ranges[1][1] - ranges[1][0];
  const lines = safeRange(transpose ? ranges[0] : ranges[1]);
  const indices = safeRange(transpose ? ranges[1] : ranges[0]);
  if (!lines || !indices) return null;
  const [[ax, ay], [bx, by]] = transpose ? [steps[1], steps[0]] : steps;
  const [xs, ys] = extent;
  let budget = SEARCH_BUDGET - Math.max(0, lines[1] - lines[0] + 1);
  if (budget < 0) return null;
  const out: LatticePoint[] = [];
  for (let row = lines[0]; row <= lines[1]; row++) {
    const x = row * bx;
    const y = row * by;
    const [ix0, ix1] = slab(xs, x, ax);
    const [iy0, iy1] = slab(ys, y, ay);
    const lo = Math.max(indices[0], Math.floor(Math.max(ix0, iy0)));
    const hi = Math.min(indices[1], Math.ceil(Math.min(ix1, iy1)));
    for (let col = lo; col <= hi; col++) {
      const px = col * ax + x;
      const py = col * ay + y;
      if (!(px >= xs[0] && px <= xs[1] && py >= ys[0] && py <= ys[1])) continue;
      if (--budget < 0) return null;
      if (radius !== Infinity && Math.hypot(px, py) > radius) continue;
      out.push({ i: transpose ? row : col, j: transpose ? col : row, x: px, y: py });
    }
  }
  return { points: out, transpose };
}

/** The `limit` of `points` nearest the center, in their order, a tie at the cut keeping the earlier: found by
 *  selection rather than a sort, since a dense lattice holds up to a million points on every evaluation. */
function nearestOf(points: readonly LatticePoint[], limit: number, transpose: boolean): LatticePoint[] {
  const n = Math.max(0, Math.floor(limit));
  if (n === 0) return [];
  const d = Float64Array.from(points, (p) => {
    const r = Math.hypot(p.x, p.y);
    return Number.isNaN(r) ? Infinity : r;
  });
  const cut = kthSmallest(Float64Array.from(d), n - 1);
  let ties = n;
  for (const v of d) if (v < cut) ties--;
  if (!transpose) return points.filter((_, k) => d[k]! < cut || (d[k] === cut && ties-- > 0));
  const onCut = points.filter((_, k) => d[k] === cut).sort(rowOrder).slice(0, ties);
  return points.filter((_, k) => d[k]! < cut).concat(onCut);
}

/** The `k`th smallest of `a`, counted from 0, by Hoare's selection; `a` is reordered. */
function kthSmallest(a: Float64Array, k: number): number {
  let lo = 0;
  let hi = a.length - 1;
  while (hi > lo) {
    const pivot = a[(lo + hi) >> 1]!;
    let i = lo;
    let j = hi;
    while (i <= j) {
      while (a[i]! < pivot) i++;
      while (a[j]! > pivot) j--;
      if (i <= j) {
        const t = a[i]!;
        a[i++] = a[j]!;
        a[j--] = t;
      }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else break;
  }
  return a[k]!;
}

/** A wallpaper group's name, in the crystallographers' short notation. */
export type WallpaperGroup =
  | 'p1' | 'p2' | 'pm' | 'pg' | 'cm' | 'pmm' | 'pmg' | 'pgg' | 'cmm'
  | 'p4' | 'p4m' | 'p4g' | 'p3' | 'p3m1' | 'p31m' | 'p6' | 'p6m';

/** The spec fields that make a wallpaper one of the groups. `rowRatio` is the
 *  row spacing as a multiple of the step's. */
export interface WallpaperPreset {
  readonly cell: WallpaperCell;
  readonly count?: number;
  readonly cellAngle?: number;
  readonly glide?: boolean;
  readonly glideRows?: boolean;
  readonly rowAngle: number;
  readonly rowRatio: number;
}

const OBLIQUE = { rowAngle: (5 * Math.PI) / 12, rowRatio: 0.8 };
const RECTANGLE = { rowAngle: Math.PI / 2, rowRatio: 0.75 };
// A row offset by half a step: the rectangle with a point at its middle.
const CENTERED = { rowAngle: Math.atan2(0.8, 0.5), rowRatio: Math.hypot(0.5, 0.8) };
const SQUARE = { rowAngle: Math.PI / 2, rowRatio: 1 };
// A square turned an eighth: rows offset by half a step, half a step apart.
const CENTERED_SQUARE = { rowAngle: Math.PI / 4, rowRatio: Math.SQRT1_2 };
const HEXAGON = { rowAngle: Math.PI / 3, rowRatio: 1 };

/**
 * The seventeen wallpaper groups, each as a cell and a lattice it fits. pgg
 * and p4g mirror alternate rows of a centered lattice, which puts their glide
 * axes between the rows and off the cell's centers.
 */
export const WALLPAPER_GROUPS: Readonly<Record<WallpaperGroup, WallpaperPreset>> = {
  p1: { cell: 'none', ...OBLIQUE },
  p2: { cell: 'point', ...OBLIQUE },
  pm: { cell: 'mirror', ...RECTANGLE },
  pg: { cell: 'none', glide: true, ...RECTANGLE },
  cm: { cell: 'mirror', ...CENTERED },
  pmm: { cell: 'both', ...RECTANGLE },
  pmg: { cell: 'point', glide: true, ...RECTANGLE },
  pgg: { cell: 'point', glide: true, glideRows: true, ...CENTERED },
  cmm: { cell: 'both', ...CENTERED },
  p4: { cell: 'radial', count: 4, ...SQUARE },
  p4m: { cell: 'kaleidoscope', count: 4, ...SQUARE },
  p4g: { cell: 'radial', count: 4, glide: true, glideRows: true, ...CENTERED_SQUARE },
  p3: { cell: 'radial', count: 3, ...HEXAGON },
  p3m1: { cell: 'kaleidoscope', count: 3, cellAngle: Math.PI / 2, ...HEXAGON },
  p31m: { cell: 'kaleidoscope', count: 3, ...HEXAGON },
  p6: { cell: 'radial', count: 6, ...HEXAGON },
  p6m: { cell: 'kaleidoscope', count: 6, ...HEXAGON },
};

/** The spec fields that make a wallpaper of group `name`, stepping `spacing`
 *  apart. Its angle, center and extent are left as they are. */
export function wallpaperSpec(name: WallpaperGroup, spacing: number): Partial<SymmetrySpec> {
  const p = WALLPAPER_GROUPS[name];
  return {
    kind: 'wallpaper',
    cell: p.cell,
    ...(p.count !== undefined ? { count: p.count } : {}),
    cellAngle: p.cellAngle ?? 0,
    glide: p.glide ?? false,
    glideRows: p.glideRows ?? false,
    spacing,
    rowAngle: p.rowAngle,
    rowSpacing: spacing * p.rowRatio,
  };
}

/** How far apart two of a spec's numbers may be and still read as one, against rounding in a round trip. */
const SAME_WITHIN = 1e-9;

const same = (a: unknown, b: unknown): boolean =>
  typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= SAME_WITHIN * Math.max(1, Math.abs(a), Math.abs(b)) : a === b;

/**
 * The wallpaper group `spec` is, the inverse of {@link wallpaperSpec}: the group whose fields at
 * `spec.spacing` all match it, comparing only the fields that group sets. Null for a spec that is not a
 * wallpaper or that no group's fields match, one edited after it was picked, say.
 */
export function wallpaperGroupOf(spec: SymmetrySpec): WallpaperGroup | null {
  if (spec.kind !== 'wallpaper') return null;
  const have: Readonly<Record<string, unknown>> = { ...spec, glideRows: spec.glideRows ?? false };
  for (const name of Object.keys(WALLPAPER_GROUPS) as WallpaperGroup[]) {
    if (Object.entries(wallpaperSpec(name, spec.spacing)).every(([k, v]) => same(getOwn(have, k), v))) return name;
  }
  return null;
}

