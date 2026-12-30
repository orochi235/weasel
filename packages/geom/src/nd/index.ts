/** `@weasel-js/geom/nd` — geometry over plain number arrays, in any
 *  dimension, so a tuple `[x, y, z]` passes as it is: the port-curve rule,
 *  dot product, point distance, lerpPoint and the nearest point of a segment,
 *  flats (points, lines and planes as affine subspaces) and the least-squares solve under them, the snap
 *  resolver built on them, a BVH over axis-aligned boxes, and the settled
 *  cache that decides when an index is worth building. The root
 *  barrel and `./3d` wrap the port-curve and point functions in their own
 *  vector types.
 *
 * @packageDocumentation
 */
export { PORT_REACH, cubicPointAt, portControls, portCurvePoints } from '../portCurve';
export {
  nearestPointOnSegment, distance, distance2, dot, lerpPoint, pointSegmentDistance, pointSegmentDistance2, segmentT,
} from '../points';
export {
  nearestBetweenFlats, nearestOnFlat, flatDim, intersectFlats, solveLeastSquares,
  type Flat, type Vec,
} from '../snap/flat';
export { nearestInSpan } from '../snap/boundedSpan';
export {
  resolveSnap,
  type ProbeRole, type SnapCandidate, type SnapProblem, type SnapProbe, type SnapResolution, type SnapTier,
} from '../snap/resolve';
export { stepLine } from '../snap/stepLine';
export { createBvh, type BoxN, type Bvh, type HalfSpace } from '../bvh/bvh';
export { createSettledCache, type SettledCache, type SettledCacheOptions } from '../bvh/settledCache';
export { boxOverlapsQuery, boxMeetsHalfSpaces, rayBoxEntry } from '../bvh/bvhQuery';
