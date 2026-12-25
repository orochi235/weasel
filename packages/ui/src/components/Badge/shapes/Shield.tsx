import { useState } from 'react';
import { clampParam, withDefaults } from './params';
import type { ShapeModule } from '../types';
import { useSvgBox } from '../useSvgBox';
import { lerp, trimNumber } from '@weasel-js/geom';
import { polygonSampler } from '../bases/polygonSampler';
import { arcTo, quadTo, type Vertex } from './outline';

/** What `shapeParams` takes on a `shield` badge. */
export interface BadgeShieldShapeParams {
  pointDepth?: number;
  shoulderY?: number;
  curveTightness?: number;
  /** 0..1 fraction of max top-corner rounding. */
  erosion?: number;
}

const DEFAULTS: Required<BadgeShieldShapeParams> = {
  pointDepth: 100,
  shoulderY: 55,
  curveTightness: 0.7,
  erosion: 0.33,
};

interface ShieldGeometry { rxC: number; ryC: number; sh: number; cpY: number; pd: number }

/** The shield's measurements in its viewBox, its top corners kept round on a `box` CSS px badge. */
function shieldGeometry(params: BadgeShieldShapeParams, box: { width: number; height: number }): ShieldGeometry {
  const cfg = withDefaults(DEFAULTS, params);
  const pd = clampParam(cfg.pointDepth, 60, 110, DEFAULTS.pointDepth);
  const sh = clampParam(cfg.shoulderY, 20, pd - 5, DEFAULTS.shoulderY);
  const cpY = lerp(sh, pd, clampParam(cfg.curveTightness, 0.1, 1, DEFAULTS.curveTightness));
  // Aspect-aware top corner radii (so the rounded corners stay circular in CSS).
  const cornerCss = Math.min(clampParam(cfg.erosion, 0, 1, DEFAULTS.erosion) * 12, box.width / 2, (sh / 100) * box.height);
  return { rxC: (cornerCss / box.width) * 100, ryC: (cornerCss / box.height) * 100, sh, cpY, pd };
}

/** The outline the shield draws, its corners and curves sampled. */
function shieldVerts({ rxC, ryC, sh, cpY, pd }: ShieldGeometry): Vertex[] {
  return [
    [rxC, 0], [100 - rxC, 0],
    ...arcTo([100 - rxC, ryC], rxC, ryC, -Math.PI / 2, 0),
    [100, sh],
    ...quadTo([100, sh], [100, cpY], [50, pd]),
    ...quadTo([50, pd], [0, cpY], [0, sh]),
    [0, ryC],
    ...arcTo([rxC, ryC], rxC, ryC, Math.PI, (3 * Math.PI) / 2).slice(0, -1),
  ];
}

function ShieldComponent({ variant, params }: {
  variant: 'outline' | 'solid' | 'subtle';
  params: BadgeShieldShapeParams;
}) {
  const [g, setG] = useState<SVGGElement | null>(null);
  const { rxC, ryC, sh, cpY, pd } = shieldGeometry(params, useSvgBox(g));
  const d = [
    `M ${trimNumber(rxC, 3)} 0`,
    `L ${trimNumber(100 - rxC, 3)} 0`,
    `A ${trimNumber(rxC, 3)} ${trimNumber(ryC, 3)} 0 0 1 100 ${trimNumber(ryC, 3)}`,
    `L 100 ${sh}`,
    `Q 100 ${cpY} 50 ${pd}`,
    `Q 0 ${cpY} 0 ${sh}`,
    `L 0 ${trimNumber(ryC, 3)}`,
    `A ${trimNumber(rxC, 3)} ${trimNumber(ryC, 3)} 0 0 1 ${trimNumber(rxC, 3)} 0`,
    'Z',
  ].join(' ');
  return (
    <g ref={setG}>
      {(variant === 'solid' || variant === 'subtle') && <path className="badge-fill" d={d} />}
      {(variant === 'outline' || variant === 'solid') && <path className="badge-stroke" d={d} />}
    </g>
  );
}

const Shield: ShapeModule<BadgeShieldShapeParams> = {
  Component: ShieldComponent,
  build: (params, boxW, boxH) => polygonSampler(shieldVerts(shieldGeometry(params, { width: boxW, height: boxH })), boxW, boxH),
  insets: { top: 2, right: 8, bottom: 14, left: 8 },
  stretches: true,
  defaults: DEFAULTS,
};

export default Shield;
