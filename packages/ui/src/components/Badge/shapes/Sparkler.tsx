import type { ShapeModule } from '../types';
import { finiteOr } from '@weasel-js/registry';
import { repeatCount, withDefaults } from './params';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { polygonSampler } from '../bases/polygonSampler';
import { clockwise, polygonPath, type Vertex } from './outline';

/** What `shapeParams` takes on a `sparkler` badge. */
export interface BadgeSparklerShapeParams {
  points?: number;
  outerR?: number;
  innerR?: number;
  rotation?: number;
}

const DEFAULTS: Required<BadgeSparklerShapeParams> = {
  points: 16,
  outerR: 58,
  innerR: 50,
  rotation: -5,
};

function sparklerVerts(points: number, outerR: number, innerR: number, rotation: number): Vertex[] {
  const cx = 50, cy = 50;
  const total = repeatCount(points, 3) * 2;
  const step = (Math.PI * 2) / total;
  const start = rotation * DEG_TO_RAD;
  const verts: Vertex[] = [];
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = start + i * step;
    verts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return verts;
}

function vertsOf(params: BadgeSparklerShapeParams): Vertex[] {
  const cfg = withDefaults(DEFAULTS, params);
  return sparklerVerts(
    cfg.points,
    finiteOr(cfg.outerR, DEFAULTS.outerR),
    finiteOr(cfg.innerR, DEFAULTS.innerR),
    finiteOr(cfg.rotation, DEFAULTS.rotation),
  );
}

const Sparkler: ShapeModule<BadgeSparklerShapeParams> = {
  Component: ({ variant, params }) => {
    const d = polygonPath(vertsOf(params), 2);
    return (
      <>
        {(variant === 'solid' || variant === 'subtle') && <path className="badge-fill" d={d} />}
        {(variant === 'outline' || variant === 'solid') && <path className="badge-stroke" d={d} />}
      </>
    );
  },
  build: (params, boxW, boxH) => polygonSampler(clockwise(vertsOf(params)), boxW, boxH),
  insets: { top: 4, right: 4, bottom: 4, left: 4 },
  stretches: true,
  defaults: DEFAULTS,
};

export default Sparkler;
