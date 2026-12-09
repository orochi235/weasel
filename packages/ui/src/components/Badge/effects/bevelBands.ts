import { trimNumber } from '@weasel-js/geom';
import type { BaseSampler } from '../bases/types';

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

/**
 * How far in from `outer[i]` along its inward normal the inset may go: half the distance that ray
 * runs before it meets the outline again, so insets from opposite sides meet at the medial axis.
 */
function insetLimit(outer: readonly Pt[], normals: readonly Pt[], i: number): number {
  const { x: px, y: py } = outer[i];
  const dx = -normals[i].x;
  const dy = -normals[i].y;
  let nearest = Infinity;
  for (let j = 0; j < outer.length; j++) {
    const k = (j + 1) % outer.length;
    if (j === i || k === i) continue;
    const ex = outer[k].x - outer[j].x;
    const ey = outer[k].y - outer[j].y;
    const den = dx * ey - dy * ex;
    if (den === 0) continue;
    const wx = outer[j].x - px;
    const wy = outer[j].y - py;
    const t = (wx * ey - wy * ex) / den;
    const u = (wx * dy - wy * dx) / den;
    if (t > 0 && u >= 0 && u <= 1 && t < nearest) nearest = t;
  }
  return nearest / 2;
}

/**
 * Where the inset line through `inner[i]` meets the one through `inner[j]`, each running along its
 * sample's tangent; `inner[j]` where they are near parallel or meet past the miter limit.
 */
function miter(outer: readonly Pt[], inner: readonly Pt[], normals: readonly Pt[], i: number, j: number, bevelWidth: number): Pt {
  const ti = { x: -normals[i].y, y: normals[i].x };
  const tj = { x: -normals[j].y, y: normals[j].x };
  const sin = cross(ti, tj);
  if (Math.abs(sin) < PARALLEL) return inner[j];
  const a = cross({ x: inner[j].x - inner[i].x, y: inner[j].y - inner[i].y }, tj) / sin;
  const m = { x: inner[i].x + a * ti.x, y: inner[i].y + a * ti.y };
  return Math.hypot(m.x - outer[j].x, m.y - outer[j].y) > MITER_LIMIT * bevelWidth ? inner[j] : m;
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
 * Splits a bevel `bevelWidth` CSS px wide into bands by `keyFor` of each sample's outward normal.
 * Each band reaches on to its next neighbor's first sample, and a lone band back round to its own.
 * Neighbors share the inner corner where their inset lines meet, so the seams leave no gap and no
 * stretch is painted twice; and the bevel stops where the face runs out, insets from opposite sides
 * meeting midway.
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
  // In CSS px, where the normals are.
  const outer: Pt[] = [];
  const normals: Pt[] = [];
  const keys: K[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const pt = sampler.perimeterAt((i / SAMPLES) * total);
    outer.push({ x: pt.x / sx, y: pt.y / sy });
    normals.push({ x: pt.nx, y: pt.ny });
    keys.push(keyFor(pt.nx, pt.ny));
  }
  const inner = outer.map((p, i) => {
    const inset = Math.min(bevelWidth, insetLimit(outer, normals, i));
    return { x: p.x - normals[i].x * inset, y: p.y - normals[i].y * inset };
  });

  const runs = runsOf(keys);
  const seams = new Map<number, Pt>();
  if (runs.length > 1) {
    for (const { idxs } of runs) {
      const i = idxs[idxs.length - 1];
      const j = (i + 1) % SAMPLES;
      seams.set(j, miter(outer, inner, normals, i, j, bevelWidth));
    }
  }
  const innerAt = (i: number) => seams.get(i) ?? inner[i];

  return runs.map(({ key, idxs }) => {
    idxs = [...idxs, (idxs[idxs.length - 1] + 1) % SAMPLES];
    const pts = [...idxs.map((i) => outer[i]), ...idxs.map(innerAt).reverse()];
    const at = (p: Pt) => `${trimNumber(p.x * sx, 3)} ${trimNumber(p.y * sy, 3)}`;
    let d = `M ${at(pts[0])}`;
    for (let i = 1; i < pts.length; i++) d += ` L ${at(pts[i])}`;
    return { key, d: `${d} Z` };
  });
}
