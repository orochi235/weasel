import { clampParam, repeatCount, withDefaults } from './params';
import type { ShapeModule } from '../types';
import { polygonSampler } from '../bases/polygonSampler';
import { polygonPath, type Vertex } from './outline';

/** What `shapeParams` takes on a `receipt` badge. */
export interface BadgeReceiptShapeParams {
  teeth?: number;
  /** How far each tear reaches in, 1 to 45 viewBox units. */
  tearDepth?: number;
  sideToTopRatio?: number;
}

const DEFAULTS: Required<BadgeReceiptShapeParams> = { teeth: 11, tearDepth: 4, sideToTopRatio: 3 };

/** The deepest a tear's base reaches, so its deepest tooth (1.1 times it) stops short of the centerline. */
const MAX_TEAR_DEPTH = 45;

/** The receipt's outline: a straight top and bottom, and a torn tooth per tooth step down either side. */
function receiptVerts(teeth: number, depth: number): Vertex[] {
  const N = repeatCount(teeth, 3);
  const baseDepth = clampParam(depth, 1, MAX_TEAR_DEPTH, DEFAULTS.tearDepth);
  const depthAt = (i: number) => baseDepth * (0.55 + 0.55 * Math.abs(Math.sin(i * 1.73 + 0.5)));
  const verts: Vertex[] = [[0, 0], [100, 0]];
  for (let i = 0; i < N; i++) {
    verts.push([100 - depthAt(i), ((i + 0.5) / N) * 100], [100, ((i + 1) / N) * 100]);
  }
  verts.push([0, 100]);
  for (let i = N - 1; i >= 0; i--) {
    verts.push([depthAt(i + N), ((i + 0.5) / N) * 100]);
    // The first tooth step ends where the outline began.
    if (i > 0) verts.push([0, (i / N) * 100]);
  }
  return verts;
}

const vertsOf = (params: BadgeReceiptShapeParams) => {
  const cfg = withDefaults(DEFAULTS, params);
  return receiptVerts(cfg.teeth, cfg.tearDepth);
};

const BASE_TOP = 2;

const Receipt: ShapeModule<BadgeReceiptShapeParams> = {
  Component: ({ variant, params }) => {
    const d = polygonPath(vertsOf(params), 3);
    return (
      <>
        {(variant === 'solid' || variant === 'subtle') && <path className="badge-fill" d={d} />}
        {(variant === 'outline' || variant === 'solid') && <path className="badge-stroke" d={d} />}
      </>
    );
  },
  build: (params, boxW, boxH) => polygonSampler(vertsOf(params), boxW, boxH),
  // Its teeth reach in by a share of the badge's width, so the side insets alone cannot keep a long label clear.
  fitsContent: true,
  insets: (params) => {
    const ratio = clampParam(params.sideToTopRatio ?? DEFAULTS.sideToTopRatio, 0.2, 10, DEFAULTS.sideToTopRatio);
    const top = BASE_TOP;
    const side = Math.round(top * ratio);
    return { top, right: side, bottom: top, left: side };
  },
  stretches: true,
  defaults: DEFAULTS,
};

export default Receipt;
