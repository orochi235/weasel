import type { ShapeModule } from '../types';
import { finiteOr } from '@weasel-js/registry';
import { clampParam, repeatCount, withDefaults } from './params';
import { DEG_TO_RAD, lerp, trimNumber } from '@weasel-js/geom';
import { polygonSampler } from '../bases/polygonSampler';
import { clockwise, polygonPath, quadTo, type Vertex } from './outline';

/** What `shapeParams` takes on a `starburst` badge. */
export interface BadgeStarburstShapeParams {
  points?: number;
  outerR?: number;
  innerR?: number;
  rotation?: number;
  erosion?: number;
}

const DEFAULTS: Required<BadgeStarburstShapeParams> = {
  points: 12,
  outerR: 48,
  innerR: 36,
  rotation: -7,
  erosion: 0,
};

interface Star { pts: Vertex[]; rounding: number }

function starOf(params: BadgeStarburstShapeParams): Star {
  const cfg = withDefaults(DEFAULTS, params);
  const outerR = finiteOr(cfg.outerR, DEFAULTS.outerR);
  const innerR = finiteOr(cfg.innerR, DEFAULTS.innerR);
  const rotation = finiteOr(cfg.rotation, DEFAULTS.rotation);
  const cx = 50, cy = 50;
  const total = repeatCount(cfg.points, 3) * 2;
  const step = (Math.PI * 2) / total;
  const start = rotation * DEG_TO_RAD;
  const pts: Vertex[] = [];
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = start + i * step;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return { pts, rounding: clampParam(cfg.erosion, 0, 1, DEFAULTS.erosion) * 0.45 };
}

/** Where the curve round point `i` of `pts` starts and ends, `t` of the way to each neighbor. */
function cornerEnds(pts: readonly Vertex[], i: number, t: number): { enter: Vertex; exit: Vertex } {
  const prev = pts[(i + pts.length - 1) % pts.length];
  const curr = pts[i];
  const next = pts[(i + 1) % pts.length];
  return {
    enter: [lerp(curr[0], prev[0], t), lerp(curr[1], prev[1], t)],
    exit: [lerp(curr[0], next[0], t), lerp(curr[1], next[1], t)],
  };
}

function starburstPath({ pts, rounding }: Star) {
  if (rounding <= 0) return polygonPath(pts, 2);
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    const { enter, exit } = cornerEnds(pts, i, rounding);
    d += `${i === 0 ? 'M' : ' L'} ${trimNumber(enter[0], 2)} ${trimNumber(enter[1], 2)}`;
    d += ` Q ${trimNumber(pts[i][0], 2)} ${trimNumber(pts[i][1], 2)} ${trimNumber(exit[0], 2)} ${trimNumber(exit[1], 2)}`;
  }
  return d + ' Z';
}

/** The outline `starburstPath` draws, each rounded point sampled. */
function starburstVerts({ pts, rounding }: Star): Vertex[] {
  if (rounding <= 0) return pts;
  return pts.flatMap((curr, i) => {
    const { enter, exit } = cornerEnds(pts, i, rounding);
    return [enter, ...quadTo(enter, curr, exit)];
  });
}

const Starburst: ShapeModule<BadgeStarburstShapeParams> = {
  Component: ({ variant, params }) => {
    const d = starburstPath(starOf(params));
    return (
      <>
        {(variant === 'solid' || variant === 'subtle') && <path className="badge-fill" d={d} />}
        {(variant === 'outline' || variant === 'solid') && <path className="badge-stroke" d={d} />}
      </>
    );
  },
  build: (params, boxW, boxH) => polygonSampler(clockwise(starburstVerts(starOf(params))), boxW, boxH),
  insets: { top: 8, right: 8, bottom: 8, left: 8 },
  stretches: true,
  defaults: DEFAULTS,
};

export default Starburst;
