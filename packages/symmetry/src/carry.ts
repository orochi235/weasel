import { transformPoint, multiply, poseFrameOf, type Affine, type PoseLinear } from '@weasel-js/geom';

/** A box pose {@link carryPose} carries: its bounds and any turn or linear frame it already has. */
export interface BoxPose {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  transform?: PoseLinear;
}

export const isBox = (pose: unknown): pose is BoxPose => {
  const p = pose as Partial<BoxPose> | null | undefined;
  return typeof p?.x === 'number' && typeof p.y === 'number'
    && typeof p.width === 'number' && typeof p.height === 'number';
};

/** Rounding left by a quarter turn's cosine, and `-0`, would otherwise reach a
 *  saved pose. */
const clean = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : Math.abs(v - Math.round(v)) < 1e-12 ? Math.round(v) : v);

/** {@link clean} for one column of a linear frame, its rounding measured against the column's own length, so an
 *  authored scale too small for {@link clean}'s absolute bound is kept rather than made singular. */
function cleanColumn(x: number, y: number): [number, number] {
  const tiny = 1e-12 * Math.hypot(x, y);
  const one = (v: number): number => {
    if (Math.abs(v) <= tiny) return 0;
    const r = Math.round(v);
    return r !== 0 && Math.abs(v - r) < 1e-12 ? r : v;
  };
  return [one(x), one(y)];
}

const cleanLinear = (a: number, b: number, c: number, d: number): PoseLinear => [...cleanColumn(a, b), ...cleanColumn(c, d)];

/** The pose {@link carryPose} returns for a `P`: its own fields, with the position and frame typed as {@link BoxPose}'s,
 *  since those are computed rather than carried over. */
export type CarriedPose<P extends BoxPose> = Omit<P, 'x' | 'y' | 'rotation' | 'transform'> &
  Pick<BoxPose, 'x' | 'y' | 'rotation' | 'transform'>;

/**
 * `pose` carried through `m`: the same box, centered where `m` takes its
 * center, and a frame that is `m`'s turn or mirror composed with the pose's
 * own. A frame wraps everything the node draws, so text, an image and a paint
 * laid out in the box all land where the live copy drew them.
 */
export function carryPose<P extends BoxPose>(
  pose: P,
  m: Affine,
): CarriedPose<P> {
  const frame = poseFrameOf(pose) ?? [1, 0, 0, 1, 0, 0];
  const [m0, m1, m2, m3] = multiply(m, frame);
  const [a, b, c, d] = cleanLinear(m0, m1, m2, m3);
  const [cx, cy] = transformPoint(m, pose.x + pose.width / 2, pose.y + pose.height / 2);
  const { x: _x, y: _y, rotation: _r, transform: _t, ...rest } = pose;
  const out: CarriedPose<P> = {
    ...rest, x: clean(cx - pose.width / 2), y: clean(cy - pose.height / 2),
  };
  if (b === 0 && c === 0 && (a > 0 || d > 0)) {
    if (a !== 1 || d !== 1) out.transform = [a, 0, 0, d];
    return out;
  }
  const turn = Math.atan2(b, a);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  // What is left once the turn is taken back out: a mirror, or a skew the pose already had.
  const t = cleanLinear(cos * a + sin * b, -sin * a + cos * b, cos * c + sin * d, -sin * c + cos * d);
  out.rotation = turn;
  if (t[0] !== 1 || t[1] !== 0 || t[2] !== 0 || t[3] !== 1) out.transform = t;
  return out;
}
