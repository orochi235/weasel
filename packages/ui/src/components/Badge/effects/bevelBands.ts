import { trimNumber } from '@weasel-js/geom';
import type { BaseSampler } from '../bases/types';
import { insetLimit, stationsOf } from '../outlineStations';

const SAMPLES = 240;
/** Below this sine of the angle between two inset lines, they are read as parallel and get no miter. */
const PARALLEL = 0.05;
/** The farthest a miter point lies from its outline sample, in bevel widths, as SVG's default `stroke-miterlimit`. */
const MITER_LIMIT = 4;

type Pt = { x: number; y: number };

/** One band of a bevel: a run of the perimeter that shares a shade, inset by the bevel's width. */
export interface BevelBand<K> {
  key: K;
  /** Closed path data in viewBox units. */
  d: string;
}

function cross(a: Pt, b: Pt): number {
  return a.x * b.y - a.y * b.x;
}

const tangentOf = (n: Pt): Pt => ({ x: -n.y, y: n.x });

/** Whether two unit normals point the same way, within `PARALLEL`. */
function parallel(a: Pt, b: Pt): boolean {
  return Math.abs(cross(a, b)) < PARALLEL && a.x * b.x + a.y * b.y > 0;
}

/**
 * Where the inset line through `inner[i]` meets the one through `inner[j]`, each running along its
 * station's tangent; null where they are near parallel or meet past the miter limit.
 */
function miter(outer: readonly Pt[], inner: readonly Pt[], normals: readonly Pt[], i: number, j: number, bevelWidth: number): Pt | null {
  const ti = tangentOf(normals[i]);
  const tj = tangentOf(normals[j]);
  const sin = cross(ti, tj);
  if (Math.abs(sin) < PARALLEL) return null;
  const a = cross({ x: inner[j].x - inner[i].x, y: inner[j].y - inner[i].y }, tj) / sin;
  const m = { x: inner[i].x + a * ti.x, y: inner[i].y + a * ti.y };
  return Math.hypot(m.x - outer[j].x, m.y - outer[j].y) > MITER_LIMIT * bevelWidth ? null : m;
}

/**
 * The inner edge of a bevel, station by station: each station's inset point, and the joint after
 * it toward the next. Wherever two neighbors' inset lines turn, they meet at their miter, and the
 * inset points of either line that run past it, into the loop the turn cuts off, answer the miter
 * too, so the edge never crosses itself.
 */
function innerEdge(outer: readonly Pt[], inner: readonly Pt[], normals: readonly Pt[], bevelWidth: number) {
  const n = outer.length;
  const at = [...inner];
  const joints: (Pt | null)[] = Array.from({ length: n }, () => null);
  const past = (k: number, m: Pt, t: Pt) => (inner[k].x - m.x) * t.x + (inner[k].y - m.y) * t.y;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const m = miter(outer, inner, normals, i, j, bevelWidth);
    if (!m) continue;
    joints[i] = m;
    const ti = tangentOf(normals[i]);
    for (let k = i, steps = 0; steps < n && parallel(normals[k], normals[i]) && past(k, m, ti) > 0; k = (k - 1 + n) % n, steps++) at[k] = m;
    const tj = tangentOf(normals[j]);
    for (let k = j, steps = 0; steps < n && parallel(normals[k], normals[j]) && past(k, m, tj) < 0; k = (k + 1) % n, steps++) at[k] = m;
  }
  return { at, joints };
}

/** `keys` split into runs of one key round a closed outline, a run crossing the start joined into one. */
function runsOf<K>(keys: readonly K[]): { key: K; idxs: number[] }[] {
  const runs: { key: K; idxs: number[] }[] = [];
  for (let i = 0; i < keys.length; i++) {
    const last = runs[runs.length - 1];
    if (last && last.key === keys[i]) last.idxs.push(i);
    else runs.push({ key: keys[i], idxs: [i] });
  }
  if (runs.length > 1 && runs[0].key === runs[runs.length - 1].key) {
    runs[runs.length - 1].idxs.push(...runs[0].idxs);
    runs.shift();
  }
  return runs;
}

/**
 * Splits a bevel `bevelWidth` CSS px wide into bands by `keyFor` of the outward normal. The outline is
 * walked through its breaks (`stationsOf`), and each stretch between two stations takes the key of
 * the normal inside it, so a corner falls between bands rather than inside one. Neighbors share the
 * station between them and its inner point, so the seams leave no gap and no stretch is painted
 * twice; and the bevel stops where the face runs out, insets from opposite sides meeting midway.
 */
export function bevelBands<K>(
  sampler: BaseSampler,
  boxW: number,
  boxH: number,
  bevelWidth: number,
  keyFor: (nx: number, ny: number) => K,
): BevelBand<K>[] {
  const sx = 100 / boxW;
  const sy = 100 / boxH;
  const total = sampler.totalCss;
  const stations = stationsOf(sampler, SAMPLES);
  const n = stations.length;
  // In CSS px, where the normals are.
  const outer: Pt[] = [];
  const normals: Pt[] = [];
  const keys: K[] = [];
  for (let i = 0; i < n; i++) {
    const pt = sampler.perimeterAt(stations[i]);
    outer.push({ x: pt.x / sx, y: pt.y / sy });
    normals.push({ x: pt.nx, y: pt.ny });
    const next = i + 1 < n ? stations[i + 1] : stations[0] + total;
    const mid = sampler.perimeterAt((stations[i] + next) / 2);
    keys.push(keyFor(mid.nx, mid.ny));
  }
  const inner = outer.map((p, i) => {
    const d = { x: -normals[i].x, y: -normals[i].y };
    const inset = Math.min(bevelWidth, insetLimit(outer, p, d, [(i - 1 + n) % n, i]));
    return { x: p.x + d.x * inset, y: p.y + d.y * inset };
  });
  const edge = innerEdge(outer, inner, normals, bevelWidth);

  const at = (p: Pt) => `${trimNumber(p.x * sx, 3)} ${trimNumber(p.y * sy, 3)}`;
  return runsOf(keys).map(({ key, idxs }) => {
    const span = [...idxs, (idxs[idxs.length - 1] + 1) % n];
    const innerPts: Pt[] = [];
    span.forEach((k, pos) => {
      innerPts.push(edge.at[k]);
      const joint = edge.joints[k];
      if (pos < span.length - 1 && joint) innerPts.push(joint);
    });
    const pts = [...span.map((i) => outer[i]), ...innerPts.reverse()];
    let d = `M ${at(pts[0])}`;
    for (let i = 1; i < pts.length; i++) d += ` L ${at(pts[i])}`;
    return { key, d: `${d} Z` };
  });
}
