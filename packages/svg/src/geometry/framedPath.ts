/**
 * A path under a skew or an uneven scale that stretches its stroke, a rounded corner, or a radial gradient, kept in a
 * frame of its own rather than baked into the document's coordinates. SVG strokes a path before its
 * transform, so the stroke's width, its caps, its dashes, and where a trim cuts it are all measured
 * there, and the transform then stretches them, as it stretches a radial gradient's circle into an
 * ellipse; geometry baked through the transform has no frame left to stroke or paint in.
 *
 * An `SvgPathNode` holds that transform as its `frame`, its path and paints in the document's
 * coordinates (`withFrame`, `framedContentOf`). A scene node draws in its pose's frame
 * (`poseFrameOf`), which holds the same transform about the box's center (`storedFramedOf`).
 */
import { asPolygonPath, boundsOfPath, poseFrameOf, poseLinearOf, transformPath, type Path, type PoseLinear } from '@weasel-js/core';
import { hasCorners, invert, multiply, transformPoint, translate, type Affine, type Rect } from '@weasel-js/geom';
import { isNonUniform, heldIn, heldStrokeIn, paintThroughMatrix, stretchesRadial, strokeThroughMatrix, uniformScaleOf } from './paintThroughMatrix';
import { holdsWorldLength } from './metricScale';
import { writtenSlack, type AxisSlack } from './writtenSlack';
import type { SvgDraftPose } from '../unpack/draftPose';
import type { Matrix, SvgPaint, SvgPathNode, SvgStroke } from '../types';

/** A path's frame as a pose holds it: a turn, and the linear rest inside it. */
export interface PathFrame {
  rotation: number;
  transform: PoseLinear;
}

/** `m`'s linear part as a turn and the rest, `[p, 0, q, r]`: the x axis's angle, then what is left
 *  with that axis laid flat. Null where `m` has no inverse. */
export function pathFrameOf(m: Affine): PathFrame | null {
  const [a, b, c, d] = m;
  const p = Math.hypot(a, b);
  if (p === 0 || a * d - b * c === 0) return null;
  return { rotation: Math.atan2(b, a), transform: [p, 0, (a * c + b * d) / p, (a * d - b * c) / p] };
}

/**
 * The map from the document's coordinates into those a node stores `world` in, drawn under a
 * frame whose linear part is `m`'s (its move is not read): `world` taken back through it, then
 * moved so that the frame, about the center of the box it stores, draws `world` where it is.
 * Null where `m` has no inverse.
 */
export function storedFrameOf(world: Path, m: Affine): Affine | null {
  const linear: Affine = [m[0], m[1], m[2], m[3], 0, 0];
  const back = invert(linear);
  if (!back) return null;
  const b = boundsOfPath(transformPath(world, back));
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const [x, y] = transformPoint(linear, cx, cy);
  return multiply(translate(x - cx, y - cy), back);
}

/** Whether `m` makes an ellipse of `paint`'s circle, as it does a radial gradient's (`stretchesRadial`). A held
 *  gradient is not stretched by its element's frame. */
export const stretchesPaint = (paint: SvgPaint, m: Matrix): boolean => paint.kind === 'gradient' && !paint.held && stretchesRadial(paint.paint, m);

/** Whether `content`, drawn under `m`, needs `m` kept as its frame: under a skew or an uneven scale that has an inverse,
 *  one holding a length `m` scales one way along x and another along y (`holdsWorldLength`, a rounded corner's radius),
 *  or a radial gradient for either paint. */
export function needsFrame({ path, fill, stroke }: PathContent, m: Matrix): boolean {
  if (!isNonUniform(m) || invert(m) === null) return false;
  return (path.kind === 'polygon' && hasCorners(path)) || stretchesPaint(fill, m)
    || (stroke !== undefined && (holdsWorldLength(stroke) || stretchesPaint(stroke.paint, m)));
}

/** A path node's path, fill and stroke, in one set of coordinates. */
export interface PathContent {
  path: Path;
  fill: SvgPaint;
  stroke?: SvgStroke;
}

/** Whether `stroke` shows where its path starts and which way it runs. */
const showsRun = ({ dash, trim, vertexWidths, markerStart, markerMid, markerEnd }: SvgStroke): boolean =>
  !!dash?.length || trim !== undefined || !!vertexWidths?.length || (markerStart ?? markerMid ?? markerEnd) !== undefined;

/** `path` to be carried through `m`: a rect as a polygon where `m` mirrors an axis and `stroke` shows how its path runs,
 *  since a rect always starts at its upper left and runs clockwise. */
export function runKept(path: Path, stroke: SvgStroke | undefined, m: Matrix): Path {
  return path.kind === 'rect' && (m[0] < 0 || m[3] < 0) && stroke && showsRun(stroke) ? asPolygonPath(path) : path;
}

/** `content` carried through `m`: its path, its fill, and its stroke as a group transform carries them, their
 *  lengths at `scale`. A held gradient keeps its coordinates and takes `m` on in the map it holds. */
function contentThrough(content: PathContent, m: Matrix, scale = uniformScaleOf(m)): PathContent {
  const box = () => boundsOfPath(content.path);
  return {
    path: transformPath(runKept(content.path, content.stroke, m), m),
    fill: paintThroughMatrix(content.fill, m, undefined, box, scale),
    ...(content.stroke ? { stroke: strokeThroughMatrix(content.stroke, m, undefined, box, scale) } : {}),
  };
}

/** The scale that takes a length carried through `frame` back: exact where the frame's own is. */
const backScaleOf = (frame: Matrix): number => 1 / uniformScaleOf(frame);

/**
 * `node` drawn under `frame`, its path, fill and stroke given in the frame's own coordinates: those
 * carried into the document's, and `frame` kept where the path, the fill, or the stroke needs one
 * (`needsFrame`); else `node` baked through `frame` whole. A `rotation` is baked in with it.
 */
export function withFrame(node: SvgPathNode, frame: Matrix): SvgPathNode {
  const { rotation: _r, frame: _f, ...rest } = node;
  const kept = needsFrame(node, frame);
  const content = contentThrough(node, frame);
  // A held gradient is placed in the coordinates the path now has, which are the document's where it is framed.
  const fill = heldIn(content.fill, kept);
  const stroke = content.stroke && heldStrokeIn(content.stroke, kept);
  return { ...rest, ...content, fill, ...(stroke ? { stroke } : {}), ...(kept ? { frame } : {}) };
}

/** `node`'s path, fill and stroke in its frame's own coordinates, where SVG draws them under the
 *  element's `transform`; null where it has no frame, or one with no inverse. */
export function framedContentOf(node: SvgPathNode): PathContent | null {
  const back = node.frame && invert(node.frame);
  return back ? contentThrough(node, back, backScaleOf(node.frame!)) : null;
}

/** A framed node as a scene node stores it: its content where its pose's frame draws it, about the
 *  center of its box, and that frame's turn and linear rest. Null where it has none to keep. */
export function storedFramedOf(node: SvgPathNode): (PathContent & PathFrame) | null {
  const frame = node.frame && pathFrameOf(node.frame);
  const to = frame && storedFrameOf(node.path, node.frame!);
  return to ? { ...contentThrough(node, to, backScaleOf(node.frame!)), ...frame } : null;
}

/** The box a text or a group paints, `node`, as `pose` holds it: its content in the frame `pose` draws in where
 *  that skews or scales, or turns where `node` does not carry the turn as its own `rotation` (one baked into its
 *  path, from an ancestor's transform or one a rotation could not hold); else `node` as it is. */
export function boxContentIn(node: SvgPathNode, pose: SvgDraftPose): PathContent {
  const bakedTurn = !!pose.rotation && !node.rotation;
  const frame = poseLinearOf(pose) || bakedTurn ? poseFrameOf(pose) : null;
  const back = frame && invert(frame);
  return back ? contentThrough(node, back, backScaleOf(frame)) : node;
}

/** `clip`, a group's in the document's coordinates, as the group at `pose` holds it for its outline: carried back through
 *  the frame `pose` draws in, with that frame about the clip's own box, which a node's outline is fitted to. `pose` itself
 *  where that is its box, to the places a file is written to. */
export function outlineIn(clip: Path, pose: SvgDraftPose): { path: Path; pose: SvgDraftPose } {
  const frame = poseFrameOf(pose);
  const to = frame && storedFrameOf(clip, frame);
  const path = to ? transformPath(clip, to, { expandCorners: true }) : clip;
  const box = boundsOfPath(path);
  const { x, y, width, height } = box;
  return { path, pose: boxesAlike(box, pose, slackIn(pose, frame)) ? pose : { ...pose, x, y, width, height } };
}

/** How far a box read back can be from `pose`'s along each of its own axes, where `frame` draws it: what the document's
 *  coordinates can be off, taken back through the frame. */
function slackIn(pose: SvgDraftPose, frame: Affine | null): AxisSlack {
  const slack = writtenSlack(pose, frame);
  const back = frame && invert(frame);
  if (!back) return slack;
  const [a, b, c, d] = back;
  return { x: Math.abs(a) * slack.x + Math.abs(c) * slack.y, y: Math.abs(b) * slack.x + Math.abs(d) * slack.y };
}

/** Whether every edge of `a` is within `slack` of `b`'s. */
export const boxesAlike = (a: Rect, b: Rect, slack: AxisSlack): boolean =>
  Math.abs(a.x - b.x) <= slack.x && Math.abs(a.x + a.width - b.x - b.width) <= slack.x
  && Math.abs(a.y - b.y) <= slack.y && Math.abs(a.y + a.height - b.y - b.height) <= slack.y;
