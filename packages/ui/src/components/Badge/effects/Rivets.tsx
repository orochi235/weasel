import { useId } from 'react';
import type { BaseSampler, EffectModule } from '../bases/types';
import { finiteParams } from '../shapes/params';
import type { BadgeCorner } from '../types';
import { OUTLINE_SAMPLES } from '../composeOutline';
import { BREAK_SIDE, stationsOf } from '../outlineStations';
import { lightCorner } from './lightCorner';

/** What an effect of type `rivets` takes as `params`. */
export interface BadgeRivetsEffectParams {
  /** Rivet radius in CSS px; a negative one reads as 0. */
  radius?: number;
  /** Inset in CSS px, along each axis, from where the outline crosses the diagonal running in from a corner of the box. */
  inset?: number;
  /** Light origin (drives which side of each rivet gets the highlight). */
  lightFrom?: BadgeCorner;
}

const DEFAULTS: Required<BadgeRivetsEffectParams> = { radius: 2.4, inset: 7, lightFrom: 'tl' };

/**
 * Where the line in from box corner `(cx, cy)` along `(ux, uy)` (each ±1) first meets the outline, as
 * the distance along each axis, all in CSS px: 0 when the corner is inside the body, `null` if it never does.
 */
function cornerEntry(sampler: BaseSampler, boxW: number, boxH: number, cx: number, cy: number, ux: number, uy: number): number | null {
  const pts = stationsOf(sampler, OUTLINE_SAMPLES).map((s) => {
    const p = sampler.perimeterAt(s);
    const x = (p.x * boxW) / 100 - cx;
    const y = (p.y * boxH) / 100 - cy;
    return { side: ux * y - uy * x, along: (ux * x + uy * y) / 2 };
  });
  const offLine = (side: number) => Math.abs(side) > 3 * BREAK_SIDE;
  const first = pts.findIndex((p) => offLine(p.side));
  if (first < 0) return null;
  let best: number | null = null;
  let behind = 0;
  let last = pts[first];
  let onLine: number | undefined;
  for (let i = 1; i <= pts.length; i++) {
    const point = pts[(first + i) % pts.length];
    if (!offLine(point.side)) {
      onLine ??= point.along;
      continue;
    }
    if (Math.sign(last.side) !== Math.sign(point.side)) {
      const t = last.side / (last.side - point.side);
      const crossing = onLine ?? last.along + (point.along - last.along) * t;
      if (crossing < -3 * BREAK_SIDE) behind++;
      else if (best === null || crossing < best) best = Math.max(0, crossing);
    }
    last = point;
    onLine = undefined;
  }
  // An odd count of crossings behind the corner puts the corner inside the body, where the line enters at once.
  return behind % 2 === 1 ? 0 : best;
}

const Rivets: EffectModule<BadgeRivetsEffectParams> = {
  Component: ({ sampler, boxW, boxH, variant, params }) => {
    const clipId = useId();
    if (variant !== 'solid' && variant !== 'subtle') return null;
    const cfg = finiteParams({ ...DEFAULTS, ...params }, DEFAULTS);
    const sx = 100 / boxW, sy = 100 / boxH;
    const radius = Math.max(0, cfg.radius);
    const rx = radius * sx;
    const ry = radius * sy;
    const lightFrom = lightCorner(cfg.lightFrom, 'rivets');
    const litDx = lightFrom[1] === 'l' ? -radius * 0.32 : radius * 0.32;
    const litDy = lightFrom[0] === 't' ? -radius * 0.32 : radius * 0.32;
    const positions: [number, number][] = [];
    if (radius > 0) for (const [cx, cy, ux, uy] of [[0, 0, 1, 1], [boxW, 0, -1, 1], [0, boxH, 1, -1], [boxW, boxH, -1, -1]]) {
      const entry = cornerEntry(sampler, boxW, boxH, cx, cy, ux, uy);
      if (entry === null) continue;
      const d = entry + cfg.inset;
      positions.push([(cx + ux * d) * sx, (cy + uy * d) * sy]);
    }
    return (
      <>
        <defs>
          <clipPath id={clipId}>
            <path d={sampler.bodyPath} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {positions.map(([cx, cy], i) => (
            <g key={i}>
              <ellipse className="badge-bevel-dark"        cx={cx} cy={cy} rx={rx} ry={ry} />
              <ellipse className="badge-bevel-medium-dark" cx={cx - litDx * 0.6 * sx} cy={cy - litDy * 0.6 * sy} rx={rx * 0.75} ry={ry * 0.75} />
              <ellipse className="badge-bevel-light"       cx={cx + litDx * sx} cy={cy + litDy * sy} rx={rx * 0.45} ry={ry * 0.45} />
            </g>
          ))}
        </g>
      </>
    );
  },
  zone: 'foreground',
  defaults: DEFAULTS,
};

export default Rivets;
