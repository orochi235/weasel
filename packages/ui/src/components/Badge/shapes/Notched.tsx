import type { ShapeModule } from '../types';
import { clampParam, withDefaults } from './params';
import { polygonSampler } from '../bases/polygonSampler';
import { arcTo, type Vertex } from './outline';

/** What `shapeParams` takes on a `notched` badge. */
export interface BadgeNotchedShapeParams {
  /** 0..1 fraction of max corner radius. */
  erosion?: number;
  /** rx/ry eccentricity of the corner arcs. */
  eccentricity?: number;
}

const DEFAULTS: Required<BadgeNotchedShapeParams> = { erosion: 0.28, eccentricity: 1 };

/** The most a corner arc's radius may be, short of half the box, so opposite arcs never meet. */
const MAX_RADIUS = 49;

/** The corner arcs' radii: the longer `erosion` of the most either may be, the shorter it over `ecc`'s ratio. */
function notchRadii(erosion: number, ecc: number): { rx: number; ry: number } {
  const long = erosion * MAX_RADIUS;
  const short = long / Math.max(ecc, 1 / ecc);
  return ecc >= 1 ? { rx: long, ry: short } : { rx: short, ry: long };
}

function notchedPath({ rx, ry }: { rx: number; ry: number }) {
  const W = 100, H = 100;
  return [
    `M ${rx} 0`,
    `L ${W - rx} 0`,
    `A ${rx} ${ry} 0 0 0 ${W} ${ry}`,
    `L ${W} ${H - ry}`,
    `A ${rx} ${ry} 0 0 0 ${W - rx} ${H}`,
    `L ${rx} ${H}`,
    `A ${rx} ${ry} 0 0 0 0 ${H - ry}`,
    `L 0 ${ry}`,
    `A ${rx} ${ry} 0 0 0 ${rx} 0`,
    'Z',
  ].join(' ');
}

/** The outline `notchedPath` draws, each corner's notch sampled. */
function notchedVerts({ rx, ry }: { rx: number; ry: number }): Vertex[] {
  const W = 100, H = 100;
  return [
    [rx, 0], [W - rx, 0],
    ...arcTo([W, 0], rx, ry, Math.PI, Math.PI / 2),
    [W, H - ry],
    ...arcTo([W, H], rx, ry, (3 * Math.PI) / 2, Math.PI),
    [rx, H],
    ...arcTo([0, H], rx, ry, 0, -Math.PI / 2),
    [0, ry],
    ...arcTo([0, 0], rx, ry, Math.PI / 2, 0).slice(0, -1),
  ];
}

function radiiOf(params: BadgeNotchedShapeParams) {
  const cfg = withDefaults(DEFAULTS, params);
  const e = clampParam(cfg.erosion, 0, 1, DEFAULTS.erosion);
  const ecc = clampParam(cfg.eccentricity, 0.2, 5, DEFAULTS.eccentricity);
  return notchRadii(e, ecc);
}

const Notched: ShapeModule<BadgeNotchedShapeParams> = {
  Component: ({ variant, params }) => {
    const d = notchedPath(radiiOf(params));
    return (
      <>
        {(variant === 'solid' || variant === 'subtle') && (
          <path className="badge-fill" d={d} />
        )}
        {(variant === 'outline' || variant === 'solid') && (
          <path className="badge-stroke" d={d} />
        )}
      </>
    );
  },
  build: (params, boxW, boxH) => polygonSampler(notchedVerts(radiiOf(params)), boxW, boxH),
  insets: { top: 0, right: 4, bottom: 0, left: 4 },
  stretches: true,
  defaults: DEFAULTS,
};

export default Notched;
