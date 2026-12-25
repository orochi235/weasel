import type { ShapeModule } from '../types';
import { clampParam, withDefaults } from './params';
import { polygonSampler } from '../bases/polygonSampler';
import { quadTo, type Vertex } from './outline';

/** What `shapeParams` takes on a `crest` badge. */
export interface BadgeCrestShapeParams {
  topInset?: number;
  pointDepth?: number;
}

const DEFAULTS: Required<BadgeCrestShapeParams> = { topInset: 12, pointDepth: 100 };

function crestPath(topInset: number, pointDepth: number) {
  const ti = clampParam(topInset, 0, 35, DEFAULTS.topInset);
  const pd = clampParam(pointDepth, 60, 110, DEFAULTS.pointDepth);
  // 5-sided shield silhouette with rounded shoulders and a bottom point.
  return [
    `M ${ti} 6`,
    `Q ${ti / 2} 0 ${ti + 4} 0`,
    `L ${100 - ti - 4} 0`,
    `Q ${100 - ti / 2} 0 ${100 - ti} 6`,
    `L ${100 - ti * 0.4} ${pd * 0.35}`,
    `Q ${100 - ti} ${pd * 0.7} 50 ${pd}`,
    `Q ${ti} ${pd * 0.7} ${ti * 0.4} ${pd * 0.35}`,
    'Z',
  ].join(' ');
}

/** The outline `crestPath` draws, its shoulders and curves sampled. */
function crestVerts(topInset: number, pointDepth: number): Vertex[] {
  const ti = clampParam(topInset, 0, 35, DEFAULTS.topInset);
  const pd = clampParam(pointDepth, 60, 110, DEFAULTS.pointDepth);
  const leftShoulder: Vertex = [ti * 0.4, pd * 0.35];
  return [
    [ti, 6],
    ...quadTo([ti, 6], [ti / 2, 0], [ti + 4, 0]),
    [100 - ti - 4, 0],
    ...quadTo([100 - ti - 4, 0], [100 - ti / 2, 0], [100 - ti, 6]),
    [100 - ti * 0.4, pd * 0.35],
    ...quadTo([100 - ti * 0.4, pd * 0.35], [100 - ti, pd * 0.7], [50, pd]),
    ...quadTo([50, pd], [ti, pd * 0.7], leftShoulder),
  ];
}

const Crest: ShapeModule<BadgeCrestShapeParams> = {
  Component: ({ variant, params }) => {
    const cfg = withDefaults(DEFAULTS, params);
    const d = crestPath(cfg.topInset, cfg.pointDepth);
    return (
      <>
        {(variant === 'solid' || variant === 'subtle') && <path className="badge-fill" d={d} />}
        {(variant === 'outline' || variant === 'solid') && <path className="badge-stroke" d={d} />}
      </>
    );
  },
  build: (params, boxW, boxH) => {
    const cfg = withDefaults(DEFAULTS, params);
    return polygonSampler(crestVerts(cfg.topInset, cfg.pointDepth), boxW, boxH);
  },
  insets: { top: 4, right: 10, bottom: 14, left: 10 },
  stretches: true,
  defaults: DEFAULTS,
};

export default Crest;
