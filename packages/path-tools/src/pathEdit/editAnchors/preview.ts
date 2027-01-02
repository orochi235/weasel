import type { OngoingHandle } from '@weasel-js/routing';
import type { EditAnchorsDep, FinishedEditFrame, PathEditOther } from '@weasel-js/core';
import { samePolygon, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import { storeEditablePath, type EditableShape } from '@weasel-js/core';
import { deepEqual, getOwn } from '@weasel-js/registry';

/** Where the edited polygon lives on its node: the pose itself, or `data.path`
 *  under a rect pose. */
export type PathStorageKind = 'pose' | 'data';

/** The preview half of an ongoing path edit, captured at press. */
export interface PathEditPreview {
  storageKind: PathStorageKind;
  previewIds: NonNullable<OngoingHandle['previewIds']>;
  previewPose: NonNullable<OngoingHandle['previewPose']>;
  previewData: NonNullable<OngoingHandle['previewData']>;
  previewRemoves: NonNullable<OngoingHandle['previewRemoves']>;
}

/** One frame of a drag that reshapes the path in edit mode: the world-space
 *  polygon it makes, and where each of its points came from when the drag
 *  knows (`editAnchorSetTracked`). */
export interface PathEditFrame {
  path: PolygonPath;
  origins?: readonly (PointOrigin | null)[];
  /** The frame as its commit hands it to `applyEdit`, where `path` is that frame already finished by the drag. */
  committed?: PolygonPath;
}

type ShownFrame = {
  path: PolygonPath;
  others: readonly PathEditOther[];
  origins?: readonly (PointOrigin | null)[];
};

const NO_IDS: readonly string[] = [];

/** `path`, a frame of an edit of `id`, finished by the dep's `finishEdit` as
 *  committing it would be: its path and the other nodes' that move with it.
 *  Null when an extension cannot finish it. */
export function finishPathEditFrame(
  dep: EditAnchorsDep,
  id: string,
  path: PolygonPath,
  origins?: readonly (PointOrigin | null)[],
): FinishedEditFrame | null {
  return dep.finishEdit ? dep.finishEdit(id, path, origins) : { path, others: [] };
}

/**
 * `path`, an edit of `id`, finished as committing it would be, when committing it would change what the node
 * stores: its own path or form, data an extension sets, or another node the edit moves. Null when an extension
 * cannot finish it, the node cannot store it, or storing it leaves the node as it is, as when a representation that
 * solves only through anchor positions drops an edit that only adds or changes handles. With no node shape from the
 * dep to judge against, the finished frame counts as a change.
 */
export function finishedChange(
  dep: EditAnchorsDep,
  id: string,
  path: PolygonPath,
  origins?: readonly (PointOrigin | null)[],
): FinishedEditFrame | null {
  const done = finishPathEditFrame(dep, id, path, origins);
  if (!done) return null;
  const node = dep.getNodeShape(id);
  if (!node || done.others.length > 0) return done;
  const data = (node.data ?? {}) as Record<string, unknown>;
  if (done.data && Object.entries(done.data).some(([k, v]) => !sameValue(v, getOwn(data, k)))) return done;
  const stored = storeEditablePath(node, done.path as PolygonPath, dep.extensions, done.origins ?? origins, dep.shapes);
  if (!stored) return null;
  return sameShape(stored, node) ? null : done;
}

/** Whether two stored shapes are alike: their poses, and each key of their data, compared as {@link sameValue}. */
function sameShape(a: EditableShape, b: EditableShape): boolean {
  if (!sameValue(a.pose, b.pose)) return false;
  if (a.data === b.data) return true;
  const da = (a.data ?? {}) as Record<string, unknown>, db = (b.data ?? {}) as Record<string, unknown>;
  const keys = new Set([...Object.keys(da), ...Object.keys(db)]);
  for (const k of keys) if (!sameValue(getOwn(da, k), getOwn(db, k))) return false;
  return true;
}

/** Polygons by their geometry, anything else structurally. A typed array outside a polygon compares by identity, so
 *  a form holding one reads as changed: the safe side. */
function sameValue(a: unknown, b: unknown): boolean {
  if (isPolygon(a) && isPolygon(b)) return samePolygon(a, b);
  return deepEqual(a, b);
}

const isPolygon = (v: unknown): v is PolygonPath => (v as { kind?: unknown } | null | undefined)?.kind === 'polygon';

/**
 * Preview ghosts for a drag that reshapes the path in edit mode. `current`
 * answers the frame to show, or null while there is nothing to preview yet.
 * Each frame is finished as committing it would be
 * ({@link finishPathEditFrame}), so the node's constraints and the nodes
 * linked to it show as they will commit; a frame that cannot be finished
 * commits nothing, and shows nothing. A drag that finishes its own frames
 * passes `finished`, the other nodes its frame changes, and its frames are
 * shown as they are. A node the edit removes shows gone (`previewRemoves`). Null when the node stores its
 * path in neither supported place.
 *
 * The ghost is what committing the frame would store, so a path drawn from a
 * form is drawn again from the edited form on every move. A dep that answers
 * `editedShapes` gives it, data and all, from the code its commit runs, so
 * per-anchor data (stroke widths, vertex colors, a skin, constraints) shows
 * renumbered as it will commit, and another node's data as an extension sets
 * it; without it the ghost is `storeEditablePath`'s, and another node shows
 * only its new path.
 */
export function createPathEditPreview(
  dep: EditAnchorsDep,
  id: string,
  current: () => PathEditFrame | null,
  finished?: () => readonly PathEditOther[],
): PathEditPreview | null {
  const storageKind = dep.getStorageKind(id);
  if (storageKind !== 'pose' && storageKind !== 'data') return null;
  if (dep.editedShapes) return writtenPreview(dep, id, storageKind, current);
  // The node as it was at the press, which every ghost is stored from. A dep
  // that hands out no shape still says a pose-stored polygon is the pose.
  const origin = dep.getNodeShape(id)
    ?? (storageKind === 'pose' ? { pose: dep.getEditablePath(id), data: undefined } : null);
  if (!origin) return null;

  // Each frame is finished once, however many times the dispatcher asks for it.
  let lastFrame: PolygonPath | null = null;
  let lastFinished: ShownFrame | null = null;
  const shown = (): ShownFrame | null => {
    const frame = current();
    if (!frame) return null;
    if (finished) return { path: frame.path, others: finished(), origins: frame.origins };
    if (frame.path !== lastFrame) {
      lastFrame = frame.path;
      const done = finishPathEditFrame(dep, id, frame.path, frame.origins);
      lastFinished = done && { path: done.path as PolygonPath, others: done.others, origins: done.origins ?? frame.origins };
    }
    return lastFinished;
  };
  const others = () => shown()?.others ?? [];
  // `origin` is in world; the ghost a preview hands out is what the node stores.
  const storedFrom = (
    pid: string, from: EditableShape, path: PolygonPath, origins?: readonly (PointOrigin | null)[],
  ): EditableShape | null => {
    const next = storeEditablePath(from, path, dep.extensions, origins, dep.shapes);
    const stored = next && dep.storedPose ? { ...next, pose: dep.storedPose(pid, next.pose) } : next;
    return stored && dep.quantized ? { ...stored, ...dep.quantized(pid, stored) } : stored;
  };

  // previewPose and previewData are both asked each frame; store once per path.
  let lastPath: PolygonPath | null = null;
  let lastStored: EditableShape | null = null;
  const stored = (pid: string): EditableShape | null => {
    const frame = pid === id ? shown() : null;
    const path = frame?.path;
    if (!path) return null;
    if (path !== lastPath) {
      lastPath = path;
      lastStored = storedFrom(id, origin, path, frame.origins);
    }
    return lastStored;
  };

  // Another node's ghost, stored from that node as the press found it, once per path.
  const otherOrigins = new Map<string, EditableShape | null>();
  const otherStored = new Map<string, { path: PolygonPath; stored: EditableShape | null }>();
  const storedOther = (pid: string): { from: EditableShape; to: EditableShape } | null => {
    const path = others().find((o) => o.id === pid)?.path;
    if (!path) return null;
    if (!otherOrigins.has(pid)) otherOrigins.set(pid, dep.getNodeShape(pid));
    const from = otherOrigins.get(pid);
    if (!from) return null;
    let hit = otherStored.get(pid);
    if (hit?.path !== path) otherStored.set(pid, (hit = { path, stored: storedFrom(pid, from, path) }));
    return hit.stored ? { from, to: hit.stored } : null;
  };

  return {
    storageKind,
    previewIds: () => {
      const frame = shown();
      return frame ? [id, ...frame.others.flatMap((o) => (o.path ? [o.id] : []))] : null;
    },
    previewRemoves: () => shown()?.others.flatMap((o) => (o.remove ? [o.id] : [])) ?? NO_IDS,
    previewPose: (pid: string): unknown | null =>
      (pid === id ? stored(pid)?.pose : storedOther(pid)?.to.pose) ?? null,
    previewData: (pid: string) => {
      if (pid !== id) {
        const o = storedOther(pid);
        return o && o.to.data !== o.from.data ? { base: o.from.data, value: o.to.data } : undefined;
      }
      const next = stored(pid);
      return next && next.data !== origin.data ? { base: origin.data, value: next.data } : undefined;
    },
  };
}

/** {@link createPathEditPreview} through the dep's `editedShapes`: each frame's shapes asked once, however many times
 *  the dispatcher asks for them, each passed through `quantized` as the commit stores it. */
function writtenPreview(
  dep: EditAnchorsDep, id: string, storageKind: PathStorageKind, current: () => PathEditFrame | null,
): PathEditPreview {
  type Shape = { pose: unknown; data: unknown };
  type Written = ReadonlyMap<string, Shape | null>;
  // Each node as the press found it, which tells data a frame changed from data it leaves.
  const pressed = new Map<string, Shape | null>();
  const pressedShape = (pid: string): Shape | null => {
    if (!pressed.has(pid)) pressed.set(pid, dep.getNodeShape(pid));
    return pressed.get(pid) ?? null;
  };
  pressedShape(id);
  let lastFrame: PathEditFrame | null = null;
  let lastShapes: Written | null = null;
  const shapes = (): Written | null => {
    const frame = current();
    if (!frame) return null;
    if (frame.path !== lastFrame?.path || frame.origins !== lastFrame.origins || frame.committed !== lastFrame.committed) {
      lastFrame = frame;
      const written = dep.editedShapes!(id, frame.committed ?? frame.path, frame.origins);
      const quantized = (pid: string, s: Shape | null): [string, Shape | null] => [pid, s && dep.quantized ? dep.quantized(pid, s) : s];
      lastShapes = written && new Map([...written].map(([pid, s]) => quantized(pid, s)));
    }
    return lastShapes;
  };
  return {
    storageKind,
    previewIds: () => {
      const now = shapes();
      return now ? [id, ...[...now].flatMap(([pid, s]) => (pid !== id && s ? [pid] : []))] : null;
    },
    previewRemoves: () => {
      const now = shapes();
      return now ? [...now].flatMap(([pid, s]) => (s ? [] : [pid])) : NO_IDS;
    },
    previewPose: (pid: string): unknown | null => shapes()?.get(pid)?.pose ?? null,
    previewData: (pid: string) => {
      const next = shapes()?.get(pid);
      const base = pressedShape(pid)?.data;
      return next && next.data !== base ? { base, value: next.data } : undefined;
    },
  };
}

/**
 * Whether the path `id` holds is still the one a drag pressed: a drag that commits a whole path from its press-time
 * copy writes nothing once another writer (an undo, an inspector, another canvas) changed the path or removed the
 * node, so that change stands. Rebasing is not defined, since the drag's indices, origins and targets all number
 * the pressed path. Once false it stays false until the drag ends. It reads the document (`getEditablePath`), so
 * the drag's own preview does not trip it.
 */
export function pressedPathHolds(dep: EditAnchorsDep, id: string): () => boolean {
  const pressed = dep.getEditablePath(id) as PolygonPath | null | undefined;
  let holds = pressed?.kind === 'polygon';
  return () => {
    if (!holds) return false;
    const now = dep.getEditablePath(id) as PolygonPath | null | undefined;
    holds = now?.kind === 'polygon' && samePolygon(now, pressed!);
    return holds;
  };
}
