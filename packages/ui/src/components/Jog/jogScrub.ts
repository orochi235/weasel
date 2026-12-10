import { arcShape, ellipseShape, lineShape, type ArcTrackShape, type EllipseTrackShape, type TrackShape } from '@weasel-js/geom';

const flip = (direction: 'cw' | 'ccw' | undefined): 'cw' | 'ccw' => (direction === 'ccw' ? 'cw' : 'ccw');
const negate = (v: { x: number; y: number }) => ({ x: -v.x, y: -v.y });

/** `shape` run the other way, its start where its end was. An arc stays an arc and an ellipse an ellipse, so each still
 *  draws as one. */
export function reversedShape(shape: TrackShape): TrackShape {
  if (shape.kind === 'arc' && 'arc' in shape) {
    const { center, radius, start, end, direction } = (shape as ArcTrackShape).arc;
    return arcShape({ center, radius, start: end, end: start, direction: flip(direction) });
  }
  if (shape.kind === 'ellipse' && 'ellipse' in shape) {
    const { center, radiusX, radiusY, start, end, direction } = (shape as EllipseTrackShape).ellipse;
    return ellipseShape({ center, radiusX, radiusY, start: end, end: start, direction: flip(direction) });
  }
  if (shape.kind === 'line') return lineShape(shape.at(1).point, shape.at(0).point);
  return {
    kind: shape.kind,
    length: shape.length,
    closed: shape.closed,
    at(f, options) {
      const { point, tangent, normal } = shape.at(1 - f, options);
      return { point, tangent: negate(tangent), normal: negate(normal) };
    },
    nearest(p, options) {
      const about = options?.about === undefined ? undefined : 1 - options.about;
      const { f, distance } = shape.nearest(p, options && { ...options, ...(about === undefined ? {} : { about }) });
      return { f: 1 - f, distance };
    },
  };
}
