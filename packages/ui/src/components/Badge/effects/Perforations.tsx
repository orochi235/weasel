import type { BaseSampler, EffectModule } from '../bases/types';
import { OUTLINE_SAMPLES } from '../composeOutline';
import { lastAtOrBefore, stationsOf } from '../outlineStations';
import { lerp, wrapPositive } from '@weasel-js/geom';
import { finiteOr } from '@weasel-js/registry';
import { clampParam } from '../shapes/params';
import { rangeMask, type BadgeRangeMaskParams } from './rangeMask';

/** What an effect of type `perforations` takes as `params`. */
export interface BadgePerforationsEffectParams extends BadgeRangeMaskParams {
  /** Hole radius in CSS px, held to the box's longer side. */
  holeRadius?: number;
  /**
   * Spacing between hole centers along the perimeter, in CSS px. Fewer holes are drawn where a tight
   * corner would otherwise bring two closer than twice `holeRadius` in a straight line.
   */
  holeSpacing?: number;
}

const DEFAULTS: Required<Omit<BadgePerforationsEffectParams, 'range'>> = {
  holeRadius: 3,
  holeSpacing: 11,
};
/** The closest holes sit, in CSS px, so a zero spacing and radius cannot mint holes without end. */
const MIN_HOLE_PITCH = 1;

/** An outline walked at its stations: where each is in CSS px, and the drawn length up to it. */
interface DrawnWalk {
  s: number[];
  pts: { x: number; y: number }[];
  /** Drawn length at each station, closing at `drawn`. */
  at: number[];
  drawn: number;
  /** The sampler's own `totalCss`. */
  total: number;
}

function walkOf(sampler: BaseSampler, boxW: number, boxH: number): DrawnWalk {
  const s = stationsOf(sampler, OUTLINE_SAMPLES);
  const pts = s.map((sm) => {
    const p = sampler.perimeterAt(sm);
    return { x: (p.x * boxW) / 100, y: (p.y * boxH) / 100 };
  });
  const at = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    at.push(at[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { s, pts, at, drawn: at[at.length - 1], total: sampler.totalCss };
}

/** Where on the walk `len` of drawn length reaches: the sampler's arc length and the point, in CSS px. */
function along(walk: DrawnWalk, len: number): { s: number; x: number; y: number } {
  const l = wrapPositive(len, walk.drawn);
  let i = Math.max(0, lastAtOrBefore(walk.at, l));
  if (i >= walk.pts.length) i = walk.pts.length - 1;
  const span = walk.at[i + 1] - walk.at[i];
  const t = span > 0 ? (l - walk.at[i]) / span : 0;
  const a = walk.pts[i];
  const b = walk.pts[(i + 1) % walk.pts.length];
  const s0 = walk.s[i];
  const s1 = i + 1 < walk.s.length ? walk.s[i + 1] : walk.s[0] + walk.total;
  return { s: lerp(s0, s1, t), x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** The drawn length at a range endpoint, interpolated on the same walk as the holes. */
function drawnAt(walk: DrawnWalk, fraction: number): number {
  const s = wrapPositive(fraction * walk.total, walk.total);
  const i = Math.max(0, lastAtOrBefore(walk.s, s));
  const end = walk.s[i + 1] ?? walk.total;
  return lerp(walk.at[i], walk.at[i + 1], (s - walk.s[i]) / (end - walk.s[i]));
}

/**
 * How many holes fit round `walk` a drawn `pitch` apart, fewer where a tight corner would bring two
 * neighbors closer than `clearance` in a straight line wherever along the outline they sit, so the
 * count holds as the holes crawl. Each station is tried as the first hole, the second, and the
 * midpoint between them: two holes straddling a corner come closest when they sit evenly about it.
 */
function holeCount(walk: DrawnWalk, pitch: number, clearance: number, range: BadgeRangeMaskParams['range']): number {
  const ratio = walk.drawn / pitch;
  // Summing the walk's segments can put an exact multiple of the pitch just below an integer.
  let n = Math.max(1, Math.floor(ratio + 4 * Number.EPSILON * ratio));
  const ends = range?.every(Number.isFinite) ? range.map((fraction) => drawnAt(walk, fraction)) : [];
  const clear = (count: number) => {
    const gap = walk.drawn / count;
    const apart = (from: number) => {
      const a = along(walk, from);
      const b = along(walk, from + gap);
      if (rangeMask(a.s, walk.total, range) === 0 || rangeMask(b.s, walk.total, range) === 0) return true;
      return Math.hypot(b.x - a.x, b.y - a.y) >= clearance - 1e-9;
    };
    return walk.at.every((len) => apart(len) && apart(len - gap) && apart(len - gap / 2))
      && ends.every((len) => apart(len) && apart(len - gap));
  };
  while (n > 1 && !clear(n)) n--;
  return n;
}

const Perforations: EffectModule<BadgePerforationsEffectParams> = {
  Component: ({ sampler, boxW, boxH, params, phase }) => {
    const cfg = { ...DEFAULTS, ...params };
    const sx = 100 / boxW;
    const sy = 100 / boxH;
    // A radius past the box's longer side already masks the whole badge; the `perforated` shape is this effect.
    const holeRadius = clampParam(cfg.holeRadius, 0, Math.max(boxW, boxH), DEFAULTS.holeRadius);
    const holeSpacing = finiteOr(cfg.holeSpacing, DEFAULTS.holeSpacing);
    const pitch = Math.max(MIN_HOLE_PITCH, 2 * holeRadius, holeSpacing);
    // Holes sit evenly along the outline as drawn, which a composed outline's arc length is not.
    const walk = walkOf(sampler, boxW, boxH);
    const N = holeCount(walk, pitch, 2 * holeRadius, cfg.range);
    const step = walk.drawn / N;
    const holes: { cx: number; cy: number }[] = [];
    const shift = wrapPositive(phase, N);
    for (let i = 0; i < N; i++) {
      const at = along(walk, (i + 0.5 + shift) * step);
      if (rangeMask(at.s, sampler.totalCss, cfg.range) === 0) continue;
      holes.push({ cx: at.x * sx, cy: at.y * sy });
    }
    const rx = holeRadius * sx;
    const ry = holeRadius * sy;
    return (
      <>
        {holes.map((h, i) => (
          <ellipse key={i} cx={h.cx} cy={h.cy} rx={rx} ry={ry} fill="black" />
        ))}
      </>
    );
  },
  zone: 'mask',
  defaults: DEFAULTS as BadgePerforationsEffectParams,
};

export default Perforations;
