import type { Point } from '../paths/cubicMath';
import type { CurvatureSource } from '../paths/curvature';
import type { CurveRepresentation, SharedAnchor } from './types';
import { segmentAt } from './anchorHandles';

/** Snapshot the curve described by `anchors` for repeated sampling. */
export function curvatureSourceOf(rep: CurveRepresentation, anchors: SharedAnchor[]): CurvatureSource {
  return rep.prepare(anchors);
}

export function piecewiseSource(anchors: readonly SharedAnchor[], pieces: readonly CurvatureSource[]): CurvatureSource {
  if (pieces.length === 0) {
    const x = anchors[0]?.x ?? 0, y = anchors[0]?.y ?? 0;
    return { pointAt: () => ({ x, y }), tangentAt: () => ({ x: 0, y: 0 }), curvatureAt: () => 0 };
  }
  const sample = <Value extends Point | number>(t: number, read: (piece: CurvatureSource, u: number) => Value): Value => {
    const { segIdx, localT } = segmentAt(pieces.length, t);
    return read(pieces[segIdx], localT);
  };
  return {
    pointAt: (t) => sample(t, (piece, u) => piece.pointAt(u)),
    tangentAt: (t) => sample(t, (piece, u) => piece.tangentAt(u)),
    curvatureAt: (t) => sample(t, (piece, u) => piece.curvatureAt(u)),
  };
}
