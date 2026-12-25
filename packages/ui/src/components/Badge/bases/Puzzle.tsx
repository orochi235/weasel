import { wrapPositive } from '@weasel-js/geom';
import { clampParam, MAX_REPEATS, repeatCount, withDefaults } from '../shapes/params';
import type { BaseModule } from './types';
import { polygonSampler } from './polygonSampler';

/** One side of a puzzle piece: straight, a tab out, or a socket in. */
export type BadgePuzzleEdge = 'flat' | 'out' | 'in';

/** What `baseParams` takes on a badge whose `base` is `puzzle`. */
export interface BadgePuzzleBaseParams {
  top?: BadgePuzzleEdge;
  right?: BadgePuzzleEdge;
  bottom?: BadgePuzzleEdge;
  left?: BadgePuzzleEdge;
  /** Tab radius in viewBox units, held to 2..40, and to where two sockets still leave a neck of 4 between them:
   *  about 29.6 for two opposite sockets and 23.2 for two adjacent ones. */
  tabSize?: number;
  /** Samples per tab arc, 6 to 256. */
  arcSamples?: number;
}

const DEFAULTS: Required<BadgePuzzleBaseParams> = {
  top: 'out',
  right: 'in',
  bottom: 'out',
  left: 'in',
  tabSize: 12,
  arcSamples: 18,
};

// Fraction of the tab radius the tab center sits beyond the body edge. A center offset of
// `OFFSET_RATIO * r` gives a tab whose chord (intersection with the edge) has half-length
// √(1 − OFFSET_RATIO²) · r. Smaller offset → wider neck.
const OFFSET_RATIO = 0.62;

const MAX_TAB = 40;

/** The least width, in viewBox units, left between two sockets at the largest tab size, so the piece stays one piece. */
const NECK = 4;

/**
 * The largest tab radius at which two sockets leave a {@link NECK} between them. A socket's circle sits
 * `OFFSET_RATIO * r` inside its edge and reaches `(1 + OFFSET_RATIO) * r` in, so two opposite sockets close in on
 * the center from both sides, and two adjacent ones close the gap between their centers, `√2 (50 − OFFSET_RATIO r)`,
 * less `2r`.
 */
function maxTabSize({ top, right, bottom, left }: Required<BadgePuzzleBaseParams>): number {
  const opposite = (top === 'in' && bottom === 'in') || (left === 'in' && right === 'in');
  const adjacent = (top === 'in' || bottom === 'in') && (left === 'in' || right === 'in');
  let max = MAX_TAB;
  if (opposite) max = Math.min(max, (50 - NECK / 2) / (1 + OFFSET_RATIO));
  if (adjacent) max = Math.min(max, (50 * Math.SQRT2 - NECK) / (2 + OFFSET_RATIO * Math.SQRT2));
  return max;
}

/** Sample a side's vertices walking clockwise from `start` to `end` along the edge, possibly
 *  detouring around a tab. The starting vertex `start` is NOT included; the ending vertex `end`
 *  IS included so successive edge calls chain cleanly. */
function edgeVertices(
  start: [number, number],
  end: [number, number],
  outwardX: number,
  outwardY: number,
  type: BadgePuzzleEdge,
  tabR: number,
  arcSamples: number,
): [number, number][] {
  if (type === 'flat') return [end];
  if (type !== 'out' && type !== 'in') {
    throw new RangeError(`A puzzle edge is 'flat', 'out', or 'in', not ${JSON.stringify(type)}.`);
  }
  const sign = type === 'out' ? 1 : -1;
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  const mx = (start[0] + end[0]) / 2;
  const my = (start[1] + end[1]) / 2;
  const cx = mx + outwardX * sign * tabR * OFFSET_RATIO;
  const cy = my + outwardY * sign * tabR * OFFSET_RATIO;
  const half = tabR * Math.sqrt(Math.max(0, 1 - OFFSET_RATIO * OFFSET_RATIO));
  const p1: [number, number] = [mx - tx * half, my - ty * half];
  const p2: [number, number] = [mx + tx * half, my + ty * half];
  const apex: [number, number] = [
    mx + outwardX * sign * (tabR + tabR * (1 - OFFSET_RATIO)),
    my + outwardY * sign * (tabR + tabR * (1 - OFFSET_RATIO)),
  ];
  const r = Math.hypot(p1[0] - cx, p1[1] - cy);
  const θ1 = Math.atan2(p1[1] - cy, p1[0] - cx);
  const θ2 = Math.atan2(p2[1] - cy, p2[0] - cx);
  const θApex = Math.atan2(apex[1] - cy, apex[0] - cx);
  // Choose the arc direction that sweeps through θApex.
  const TAU = Math.PI * 2;
  const apexFromStart = wrapPositive(θApex - θ1);
  const endFromStart = wrapPositive(θ2 - θ1);
  // If the CCW sweep covers apex before reaching θ2, use CCW; otherwise CW.
  const sweep = apexFromStart < endFromStart ? endFromStart : endFromStart - TAU;

  const out: [number, number][] = [];
  out.push(p1);
  for (let i = 1; i <= arcSamples; i++) {
    const t = i / arcSamples;
    const θ = θ1 + sweep * t;
    out.push([cx + r * Math.cos(θ), cy + r * Math.sin(θ)]);
  }
  out.push(end);
  return out;
}

const Puzzle: BaseModule<BadgePuzzleBaseParams> = {
  build: (params, boxW, boxH) => {
    const cfg = withDefaults(DEFAULTS, params);
    const r = clampParam(cfg.tabSize, 2, maxTabSize(cfg), DEFAULTS.tabSize);
    const N = repeatCount(cfg.arcSamples, 6, MAX_REPEATS);
    // Clockwise traversal of the unit rect: TL → TR → BR → BL → TL.
    const TL: [number, number] = [0, 0];
    const TR: [number, number] = [100, 0];
    const BR: [number, number] = [100, 100];
    const BL: [number, number] = [0, 100];
    const verts: [number, number][] = [TL];
    verts.push(...edgeVertices(TL, TR,  0, -1, cfg.top,    r, N));
    verts.push(...edgeVertices(TR, BR,  1,  0, cfg.right,  r, N));
    verts.push(...edgeVertices(BR, BL,  0,  1, cfg.bottom, r, N));
    verts.push(...edgeVertices(BL, TL, -1,  0, cfg.left,   r, N));
    // Drop the trailing duplicate of TL.
    if (verts.length > 1 && verts[verts.length - 1][0] === TL[0] && verts[verts.length - 1][1] === TL[1]) {
      verts.pop();
    }
    return polygonSampler(verts, boxW, boxH);
  },
  defaults: DEFAULTS,
  insets: { top: 12, right: 16, bottom: 12, left: 16 },
  fitsContent: true,
};

export default Puzzle;
