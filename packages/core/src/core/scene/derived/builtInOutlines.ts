/**
 * The outlines the kit's built-in painters draw, as pure geometry: what each claims a node by and the silhouette it
 * answers, in the painters' order (derived, path, shape, image, path-pose, rect fallback). The painters' own
 * `matches` and `silhouette` slots call these, so there is one copy; and a scene derives a boolean group's operands
 * from them where no painter registry has loaded, as on `@weasel-js/core/engine`. Geometry and engine files only:
 * nothing here may reach the renderer.
 */
import {
  ellipsePath, pathInPoseBox, pathThroughPoseFrame, regularPolygonPath, starPath, transformPath, type Path,
} from '@weasel-js/geom';
import { isPathLike, isRectPose } from 'core/geometry/autoPoseDescriptor';
import { positiveBox } from 'core/geometry/unionBounds';
import type { RectPose } from 'core/geometry/rectPose';
import { SHAPE_DEFAULTS, shapeCountFor } from 'core/geometry/shapeCounts';
import { nodeMemo } from '../nodeState/nodeMemo';

/** What the outlines read of a node. */
interface OutlineNode {
  kind?: string;
  pose?: unknown;
  data?: unknown;
  dependsOn?: readonly unknown[] | 'children';
  derivePath?: unknown;
}

/** Whether a built-in painter can read this pose. A node that declares none passes: the pose is then the caller's
 *  argument, not the node's. */
export function paintsPose(pose: unknown): boolean {
  return pose === undefined || isRectPose(pose);
}

/** Whether `node` derives its path from others: what the derived painter claims. */
export function derivesPath(node: { dependsOn?: readonly unknown[] | 'children'; derivePath?: unknown }): boolean {
  return (node.dependsOn?.length ?? 0) > 0 && node.derivePath !== undefined;
}

/** The shape kinds the built-in shape painter draws. */
export const SHAPE_KINDS = new Set(['rect', 'ellipse', 'polygon', 'star']);

/** Whether the path painter claims `node`: a readable pose and a kit path in `data.path`. */
export const claimsDataPath = (node: OutlineNode): boolean =>
  paintsPose(node.pose) && isPathLike((node.data as { path?: unknown } | null)?.path);

/** Whether the shape painter claims `node`: a readable pose and a `data.shape` it draws. */
export function claimsShape(node: OutlineNode): boolean {
  if (!paintsPose(node.pose)) return false;
  const s = (node.data as { shape?: string } | null)?.shape;
  return s != null && SHAPE_KINDS.has(s);
}

/** Whether the image painter claims `node`: a readable pose and a non-empty `data.image.src`. */
export function claimsImage(node: OutlineNode): boolean {
  if (!paintsPose(node.pose)) return false;
  const src = (node.data as { image?: { src?: unknown } } | null)?.image?.src;
  return typeof src === 'string' && src.length > 0;
}

/** Whether the path-pose fallback claims `node`: not a group, and a pose that is a path and not a rect. */
export const claimsPathPose = (node: OutlineNode): boolean =>
  node.kind !== 'group' && isPathLike(node.pose) && !isRectPose(node.pose);

/** Whether the rect fallback claims `node`: not a group, and a readable pose. */
export const claimsPoseBox = (node: OutlineNode): boolean => node.kind !== 'group' && paintsPose(node.pose);

/** A rect pose's box as a path: what the image painter, the rect fallback and a group's box draw along. */
export function boxPath(pose: RectPose): Path {
  return { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height };
}

/** The path painter's outline: `data.path` fitted to the pose box, or the derived path standing in for it. */
export function dataPathOutline(data: unknown, pose: RectPose, derivedPath: Path | null | undefined): Path {
  return derivedPath ?? pathInPoseBox((data as { path: Path }).path, pose);
}

/** The outline the shape painter draws for `d` at `p`. */
export function pathForShape(d: { shape: string; sides?: number; points?: number }, p: RectPose): Path {
  switch (d.shape) {
    case 'ellipse':
      return ellipsePath(p);
    case 'polygon':
      return inscribed(p, (c, r) => regularPolygonPath(c, r, shapeCountFor(d.sides, SHAPE_DEFAULTS.sides)));
    case 'star':
      return inscribed(p, (c, r) => starPath(c, r, shapeCountFor(d.points, SHAPE_DEFAULTS.points)));
    case 'rect':
    default:
      return boxPath(p);
  }
}

/** The shape `at` builds on the largest circle inside `p`, mirrored on each axis `p` is. */
function inscribed(p: RectPose, at: (center: { x: number; y: number }, radius: number) => Path): Path {
  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  const path = at({ x: cx, y: cy }, Math.min(Math.abs(p.width), Math.abs(p.height)) / 2);
  const sx = Math.sign(p.width) || 1;
  const sy = Math.sign(p.height) || 1;
  return sx > 0 && sy > 0 ? path : transformPath(path, [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy]);
}

/**
 * The silhouette the first built-in painter claiming `node` answers, in the pose's local frame, as that painter's
 * `silhouette` slot does; `null` when none claims it (a group with no path, shape or image) or the derived painter
 * claims it with no derived path to hand.
 */
export function builtInLocalOutline(node: OutlineNode, pose: unknown, derivedPath: Path | null | undefined): Path | null {
  if (derivesPath(node)) return derivedPath ?? null;
  if (claimsDataPath(node)) return dataPathOutline(node.data, pose as RectPose, derivedPath);
  if (claimsShape(node)) return pathForShape(node.data as { shape: string }, pose as RectPose);
  if (claimsImage(node)) return boxPath(pose as RectPose);
  if (claimsPathPose(node)) return pose as Path;
  if (claimsPoseBox(node)) return boxPath(pose as RectPose);
  return null;
}

/** A local silhouette carried into world through `pose`'s frame, a box made positive first: as
 *  `findShapeSilhouette` bakes a painter's. */
export function bakeOutline(local: Path | null, pose: unknown): Path | null {
  return local && pathThroughPoseFrame(local.kind === 'rect' ? positiveBox(local) : local, pose);
}

const SLOT = 'outline:built-in';

/** {@link builtInLocalOutline} in world coordinates, through the pose's frame. */
export function builtInOutline(node: OutlineNode, pose: unknown, derivedPath: Path | null | undefined): Path | null {
  const build = (): Path | null => bakeOutline(builtInLocalOutline(node, pose, derivedPath), pose);
  // Keyed on (node, pose, data), which cannot see a derived path: only a node handed none is memoized.
  return derivedPath != null ? build() : nodeMemo(node as { data?: unknown }, SLOT, pose, build);
}
