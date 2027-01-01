/**
 * Carry an axis-aligned box through an affine matrix and back, for the nodes
 * that are a box in a frame of their own (`<text>`, `<image>`) and so cannot
 * have a matrix baked into their geometry the way a path can.
 */
import type { SvgDraftPose } from '../unpack/draftPose';
import { IDENTITY_MATRIX, type Matrix } from '../types';
import { RAD_TO_DEG, invert, multiply, rotate, transformPoint, type Rect } from '@weasel-js/geom';
import { poseFrameOf, poseLinearOf, type PoseLinear } from '@weasel-js/core';
import { applyMatrix, formatMatrix, isIdentity, rotationOfBox, trimNumber } from './transform';

export interface BoxPlacement extends Rect {
  /** Radians, about the placed box's center. */
  rotation: number;
  /** The matrix's uniform scale, `sqrt(|det|)`: what a font size or stroke
   *  width inside the box is multiplied by. */
  scale: number;
  flipX: boolean;
  flipY: boolean;
  /** What the matrix holds beyond the box, rotation, and flips, in the
   *  `PoseLinear` convention; absent when they hold all of it. */
  transform?: PoseLinear;
}

const near = (v: number, target: number): boolean => Math.abs(v - target) <= 1e-9;

/**
 * Split a non-singular `m` into the box it makes of `box`, a rotation, flips,
 * and the residual `transform` that none of them hold.
 *
 * `stretch` says the node can scale its two axes independently and mirror
 * (an image), which leaves only a skew for the residual; without it the box
 * takes the uniform scale alone (text).
 */
export function placeBox(box: Rect, m: Matrix, stretch: boolean): BoxPlacement {
  const [a, b, c, d] = m;
  const scale = Math.sqrt(Math.abs(a * d - b * c));
  // The skew and stretch the shortcut drops, measured as how far they move the box's corners: a coefficient small
  // against the matrix's can still move the far side of a wide box.
  const span = 1e-6 * Math.max(1, Math.abs(a) * box.width, Math.abs(d) * box.height);
  const uniform = Math.abs(a - scale) <= 1e-6 * scale && Math.abs(d - scale) <= 1e-6 * scale
    && Math.abs(a - scale) * box.width <= span && Math.abs(d - scale) * box.height <= span;
  const aligned = Math.abs(b) <= 1e-6 * Math.abs(a) && Math.abs(c) <= 1e-6 * Math.abs(d)
    && Math.abs(b) * box.width <= span && Math.abs(c) * box.height <= span;
  if (aligned && (stretch || (uniform && a > 0))) {
    const center = applyMatrix(m, box.x + box.width / 2, box.y + box.height / 2);
    const width = Math.abs(a) * box.width;
    const height = Math.abs(d) * box.height;
    return {
      x: center.x - width / 2,
      y: center.y - height / 2,
      width,
      height,
      rotation: 0,
      scale,
      flipX: a < 0,
      flipY: d < 0,
    };
  }
  // Turned back by the x axis's angle, the linear part is `[[p, q], [0, r]]`.
  const p = Math.hypot(a, b);
  const q = (a * c + b * d) / p;
  const r = (a * d - b * c) / p;
  // A scale within the rounding of a written `matrix(...)` is no scale, or a
  // font size would drift a little on every export and import.
  const settle = (v: number): number => (Math.abs(v - 1) <= 1e-5 ? 1 : v);
  const sx = settle(stretch ? p : scale);
  const sy = settle(stretch ? Math.abs(r) : scale);
  const flipY = stretch && r < 0;
  const ry = flipY ? -sy : sy;
  const linear: PoseLinear = [p / sx, 0, q / ry, r / ry];
  const center = applyMatrix(m, box.x + box.width / 2, box.y + box.height / 2);
  const width = box.width * sx;
  const height = box.height * sy;
  const placed: BoxPlacement = {
    x: center.x - width / 2,
    y: center.y - height / 2,
    width,
    height,
    rotation: Math.atan2(b, a),
    scale: settle(scale),
    flipX: false,
    flipY,
  };
  if (!near(linear[0], 1) || !near(linear[2], 0) || !near(linear[3], 1)) placed.transform = linear;
  return placed;
}

/**
 * Take the box `node` holds in its element's own coordinates through `m`,
 * the element's whole transform (inherited and own): the box moves and
 * scales, a rotation lands on `node.rotation`, and a skew or a scale the
 * box cannot take lands on `node.transform`.
 *
 * Returns the uniform scale the caller owes the lengths inside the box, or `null`, `node` as it was, where `m` has no
 * inverse: SVG draws nothing there, and no box holds it.
 */
export function placeNode(
  node: Rect & { rotation?: number; flipX?: boolean; flipY?: boolean; transform?: PoseLinear },
  m: Matrix,
  stretch: boolean,
): number | null {
  if (isIdentity(m)) return 1;
  if (!invert(m)) return null;
  // The form `boxTransformAttr` writes for a rotation: the box stays put, to the last bit.
  const turn = rotationOfBox(m, node);
  if (turn != null) {
    node.rotation = turn;
    return 1;
  }
  const placed = placeBox(node, m, stretch);
  node.x = placed.x;
  node.y = placed.y;
  node.width = placed.width;
  node.height = placed.height;
  if (Math.abs(placed.rotation) > 1e-9) node.rotation = placed.rotation;
  if (placed.flipX) node.flipX = !node.flipX;
  if (placed.flipY) node.flipY = !node.flipY;
  if (placed.transform) node.transform = placed.transform;
  return placed.scale;
}

/** `node`'s box and frame alone. */
export const poseOfBox = ({ x, y, width, height, rotation, transform }: SvgDraftPose): SvgDraftPose =>
  ({ x, y, width, height, ...(rotation ? { rotation } : {}), ...(transform ? { transform } : {}) });

/** `rest` moved by `by`, a map in its own frame's coordinates: its center carried and its linear part turned into its `transform`. */
export function poseMovedBy(rest: SvgDraftPose, by: Matrix): SvgDraftPose {
  const cx = rest.x + rest.width / 2;
  const cy = rest.y + rest.height / 2;
  const [x, y] = transformPoint(by, cx, cy);
  const turn = rest.rotation ? rotate(rest.rotation) : null;
  const [a, b, c, d] = rest.transform ?? [1, 0, 0, 1];
  let linear: Matrix = multiply([by[0], by[1], by[2], by[3], 0, 0], turn ?? IDENTITY_MATRIX);
  if (turn) linear = multiply(invert(turn)!, linear);
  linear = multiply(linear, [a, b, c, d, 0, 0]);
  const transform: PoseLinear = [linear[0], linear[1], linear[2], linear[3]];
  return { ...rest, x: rest.x + x - cx, y: rest.y + y - cy, transform };
}

/**
 * The `transform` attribute a text or image node's own frame is written as,
 * or `null` when it has none. A rotation alone is `rotate(deg cx cy)`; with a
 * `transform` it is the whole frame as a `matrix(...)`, which `placeNode`
 * splits back into the same parts.
 */
export function boxTransformAttr(
  node: Rect & { rotation?: number; transform?: PoseLinear },
): string | null {
  if (poseLinearOf(node)) {
    const frame = poseFrameOf(node);
    const m = frame && formatMatrix(frame);
    return m ? `transform="${m}"` : null;
  }
  if (!node.rotation) return null;
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const deg = node.rotation * RAD_TO_DEG;
  return `transform="rotate(${trimNumber(deg)} ${trimNumber(cx)} ${trimNumber(cy)})"`;
}
