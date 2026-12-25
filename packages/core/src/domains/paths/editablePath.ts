/**
 * A node's editable polygon. It lives in one of two places: the pose itself
 * (`pose.kind === 'polygon'`), or `data.path` with a rect pose, stored pose-local.
 * A rect `data.path` is edited as its four corners and is stored as a polygon
 * from the first edit on; reading it changes nothing. A leaf drawn as its rect
 * pose alone reads as a rect `data.path` the size of its pose, and gains one
 * on the first edit.
 */
import { scopedShapeClaims, type NodeShapes } from 'canvas/nodeShapeRegistry';
import {
  asPolygonPath, pathInWorld, rectPath, worldEditToStorage, type Path, type PointOrigin, type PolygonPath,
} from '@weasel-js/geom';
import type { GesturePreviewSource } from 'canvas/gestureBounds';
import { previewDataIn, previewPoseIn } from 'canvas/drawEnvelope';
import { findNodeShape } from 'canvas/NodeShape';
import { RECT_FALLBACK_PAINTER } from 'canvas/nodeShapes/rectFallbackPainter';
import { pathFromPlane } from 'canvas/planeClips';
import { isRectPose } from 'core/geometry/autoPoseDescriptor';
import type { RectPose } from 'core/scene/types';
import type { PlaneMap } from 'core/viewport/parallax';
import type { PathEditExtension } from './pathEditExtension';
import {
  pathFormOf, representationOf, withoutPathForm, type AnchorMarkerShape, type PathForm, type PathRepresentation,
} from './pathRepresentation';

/** The fields of a node the editable path is read from. A node's `kind`
 *  says whether a rect pose with no path is a leaf drawn as that rect. */
export interface EditableShape {
  pose: unknown;
  data: unknown;
  kind?: string;
}

/** Whether `node` is a leaf whose only geometry is its rect pose, drawn by
 *  the kit's rect fallback. Asked with `shapes`, the painters of the scene
 *  holding it, it is when those draw it so. Asked with no scene, a node some
 *  scene's own painter claims is not, so path edit never flattens a custom
 *  kind to a box. */
function drawsPoseAlone(node: EditableShape, shapes: NodeShapes | undefined): boolean {
  if (node.kind !== 'mark' || (node.data as { path?: unknown } | null)?.path != null) return false;
  if (shapes) return findNodeShape(node as never, shapes) === RECT_FALLBACK_PAINTER;
  return findNodeShape(node as never) === RECT_FALLBACK_PAINTER && !scopedShapeClaims(node as never);
}

/** Resolve where a node's editable polygon lives. Returns null when the
 *  node has neither a polygon pose nor a polygon or rect on `data.path`.
 *  A rect comes back as the polygon it draws. `shapes` is the painter
 *  registry of the scene holding `node` (`nodeShapesOf(scene)`), which
 *  says whether a bare rect pose is drawn as that rect; every function
 *  over this one takes it the same way, and a read and its store must
 *  pass the same one. */
export function classifyPathStorage(
  node: EditableShape | undefined | null,
  shapes?: NodeShapes,
): { kind: 'pose' } | { kind: 'data'; pose: RectPose; data: { path: PolygonPath } } | null {
  if (!node) return null;
  const pose = node.pose as { kind?: string } | undefined;
  if (pose?.kind === 'polygon') return { kind: 'pose' };
  if (isRectPose(node.pose) && drawsPoseAlone(node, shapes)) {
    const { width, height } = node.pose;
    return { kind: 'data', pose: node.pose, data: { ...(node.data as object), path: asPolygonPath(rectPath(0, 0, width, height)) } };
  }
  const data = node.data as { path?: Path } | null;
  const kind = (data?.path as { kind?: string } | undefined)?.kind;
  if (!data?.path || (kind !== 'polygon' && kind !== 'rect') || !isRectPose(node.pose)) return null;
  const path = asPolygonPath(data.path);
  return {
    kind: 'data',
    pose: node.pose,
    data: (path === data.path ? data : { ...data, path }) as { path: PolygonPath },
  };
}

/** Whether `node` has a path that path edit can show anchors for. */
export function hasEditablePath(node: EditableShape | undefined | null, shapes?: NodeShapes): boolean {
  return classifyPathStorage(node, shapes) !== null;
}

/** A node's editable polygon in world coords. Does NOT consult any preview state —
 *  callers that want live state read in-flight handles themselves. */
export function resolveEditablePathOf(
  node: EditableShape | undefined | null,
  shapes?: NodeShapes,
): PolygonPath | null {
  if (!node) return null;
  const storage = classifyPathStorage(node, shapes);
  if (!storage) return null;
  // Pose-as-polygon: the pose IS the polygon (polygon poses can't carry
  // rotation), so it's already world.
  if (storage.kind === 'pose') return (node as { pose: PolygonPath }).pose;
  // data.path: translate to the pose origin AND bake `pose.rotation`, so anchors render on
  // the rotated contour the renderer draws.
  return pathInWorld(storage.data.path, storage.pose) as PolygonPath;
}

/**
 * What path edit edits on a node, in world coords: the edit path of the form
 * the node's path was drawn from, where one of `extensions` reads it
 * (`PathRepresentation`), and otherwise its editable polygon. Null when the
 * node has no editable polygon.
 */
export function pathEditPathOf(
  node: EditableShape | undefined | null,
  extensions: readonly PathEditExtension[] = [],
  shapes?: NodeShapes,
): PolygonPath | null {
  return formInUse(node, extensions, shapes)?.editPath ?? resolveEditablePathOf(node, shapes);
}

/** The representation path edit shows `node` through, and the edit path it gives;
 *  null where path edit edits the drawn path instead. */
function formInUse(
  node: EditableShape | undefined | null,
  extensions: readonly PathEditExtension[],
  shapes: NodeShapes | undefined,
): { representation: PathRepresentation; form: PathForm; editPath: PolygonPath } | null {
  const path = resolveEditablePathOf(node, shapes);
  const held = path ? representationOf(extensions, node!.data) : null;
  const editPath = held?.representation.editPath(path!, held.form) ?? null;
  return held && editPath ? { ...held, editPath } : null;
}

/**
 * The pose and data that store `worldPath` where `node` stores its editable
 * polygon — the inverse of {@link resolveEditablePathOf}, so a `data.path`
 * node keeps its rotation. On a node whose path was drawn from a form one of
 * `extensions` reads, `worldPath` is an edit of what {@link pathEditPathOf}
 * gave, and the representation turns it into the drawn path; a form none
 * reads, or that no longer describes the path, is dropped. `origins`, where
 * the edit tracked them, go to the representation's `store`. Null when `node`
 * has no editable polygon.
 */
export function storeEditablePath(
  node: EditableShape | undefined | null,
  worldPath: PolygonPath,
  extensions: readonly PathEditExtension[] = [],
  origins?: readonly (PointOrigin | null)[],
  shapes?: NodeShapes,
): EditableShape | null {
  const storage = classifyPathStorage(node, shapes);
  if (!storage) return null;
  let path = worldPath;
  let data = node!.data;
  if (pathFormOf(data)) {
    const held = representationOf(extensions, data);
    const solved = held ? held.representation.store(resolveEditablePathOf(node, shapes)!, held.form, worldPath, origins) : null;
    path = solved?.path ?? worldPath;
    data = solved ? { ...(data as object), representation: solved.form } : withoutPathForm(data);
  }
  if (storage.kind === 'pose') return { pose: path, data };
  const stored = worldEditToStorage(storage.pose, path);
  return { pose: stored.pose, data: { ...(data as object), path: stored.path } };
}

/** `node` as the in-flight gestures in `previews` would leave it: the first
 *  pose and the first data a handle previewing `id` gives, as the drawn
 *  preview takes them. */
function previewedShape(
  id: string,
  node: EditableShape,
  previews: readonly GesturePreviewSource[],
): EditableShape {
  const owning = previews.filter((source) => {
    const ids = source.previewIds?.();
    if (ids) for (const pid of ids) if (pid === id) return true;
    return false;
  });
  return {
    pose: previewPoseIn(owning, id) ?? node.pose,
    data: previewDataIn(owning, id) ?? node.data,
    kind: node.kind,
  };
}

/**
 * What path edit shows of node `id` right now ({@link pathEditPathOf}): following any
 * in-flight gesture in `previews`, through `toWorld`, the container frame
 * the node's stored pose sits in, and in the world of the camera whose
 * `plane` this is — a path on a parallax plane is stored in the plane's.
 */
export function liveEditablePath(
  id: string,
  node: EditableShape | undefined | null,
  previews: readonly GesturePreviewSource[],
  plane: PlaneMap | null,
  extensions: readonly PathEditExtension[] = [],
  toWorld: { world(stored: unknown): unknown } | null = null,
  shapes?: NodeShapes,
): PolygonPath | null {
  if (!node) return null;
  const shape = previewedShape(id, node, previews);
  const shown = toWorld ? { ...shape, pose: toWorld.world(shape.pose) } : shape;
  return pathFromPlane(pathEditPathOf(shown, extensions, shapes), plane);
}

/**
 * The stroke node `id` paints right now, where it is not what path edit edits:
 * the drawn path of a node shown through a representation (a spiro's curve,
 * where path edit shows its control points), following `previews`, `toWorld`
 * and `plane` as {@link liveEditablePath} does. Null where no representation
 * is in use, as path edit then edits the drawn path itself.
 */
export function liveDrawnPath(
  id: string,
  node: EditableShape | undefined | null,
  previews: readonly GesturePreviewSource[],
  plane: PlaneMap | null,
  extensions: readonly PathEditExtension[],
  toWorld: { world(stored: unknown): unknown } | null = null,
  shapes?: NodeShapes,
): PolygonPath | null {
  if (!node) return null;
  const shape = previewedShape(id, node, previews);
  const shown = toWorld ? { ...shape, pose: toWorld.world(shape.pose) } : shape;
  return formInUse(shown, extensions, shapes) ? pathFromPlane(resolveEditablePathOf(shown, shapes), plane) : null;
}

/** The marker of each anchor {@link liveEditablePath} shows for node `id`, as
 *  the representation reading its form draws them; null where path edit shows
 *  the drawn path, as it does for a form none reads or one that no longer
 *  describes the path. */
export function liveAnchorMarkers(
  id: string,
  node: EditableShape | undefined | null,
  previews: readonly GesturePreviewSource[],
  extensions: readonly PathEditExtension[],
  toWorld: { world(stored: unknown): unknown } | null = null,
  shapes?: NodeShapes,
): readonly (AnchorMarkerShape | null)[] | null {
  if (!node) return null;
  const shape = previewedShape(id, node, previews);
  const held = formInUse(toWorld ? { ...shape, pose: toWorld.world(shape.pose) } : shape, extensions, shapes);
  return held?.representation.anchorMarkers?.(held.form) ?? null;
}
