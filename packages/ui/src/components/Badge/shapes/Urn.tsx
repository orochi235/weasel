import type { ShapeModule } from '../types';
import { polygonSampler } from '../bases/polygonSampler';
import { clockwise, quadTo, type Vertex } from './outline';

const d = 'M 35 0 L 30 12 Q 15 30 15 55 Q 15 75 30 90 L 30 100 L 70 100 L 70 90 Q 85 75 85 55 Q 85 30 70 12 L 65 0 Z';

/** The outline `d` draws, its curves sampled. */
const URN_VERTS: Vertex[] = clockwise([
  [35, 0], [30, 12],
  ...quadTo([30, 12], [15, 30], [15, 55]),
  ...quadTo([15, 55], [15, 75], [30, 90]),
  [30, 100], [70, 100], [70, 90],
  ...quadTo([70, 90], [85, 75], [85, 55]),
  ...quadTo([85, 55], [85, 30], [70, 12]),
  [65, 0],
]);

const Urn: ShapeModule = {
  Component: ({ variant }) => (
    <>
      {(variant === 'solid' || variant === 'subtle') && <path className="badge-fill" d={d} />}
      {(variant === 'outline' || variant === 'solid') && <path className="badge-stroke" d={d} />}
    </>
  ),
  build: (_params, boxW, boxH) => polygonSampler(URN_VERTS, boxW, boxH),
  insets: { top: 4, right: 12, bottom: 4, left: 12 },
  stretches: true,
};

export default Urn;
