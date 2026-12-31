/**
 * A warp a node is holding: the path it warped, the warp, and the tolerance
 * the result was refitted to, kept on the node as `data.warp` beside the
 * `data.path` (or polygon pose) they produced. The geometry stays what every
 * reader uses; the warp only says how to make it again, so it can be edited
 * until it is expanded away.
 *
 * The warp lives in its own frame, fixed when it was made. `frame` carries
 * that frame onto the stored path, so moving, resizing or rotating the node
 * keeps the warp without touching it. A writer that changes the geometry some
 * other way leaves a warp that no longer reproduces it, and such a warp is
 * ignored, the way a stale shape generator is.
 */
import {
  asPolygonPath,
  boundsOfPath,
  fillsOpenSubpaths,
  hasCorners,
  rectToRect,
  fitAffine,
  identity,
  invert,
  multiply,
  originOf,
  pathInPoseBox,
  poseFrameOf,
  worldCoords,
  type Affine,
  type PolygonPath,
} from '@weasel-js/geom';
import { warpPath, type PathWarp } from '@weasel-js/geom/warp';
import { applyPathWarp, pathWarpMap } from '@weasel-js/geom/warp/pins';
import { classifyPathStorage, type EditableShape } from '@weasel-js/core';
import { createPart, getOwn } from '@weasel-js/registry';

/** What `data.warp` holds. */
export interface HeldPathWarp {
  /** Shared by every node warped together, so one handle drives them all. */
  id: string;
  /** The path before warping, in the warp's frame. */
  source: PolygonPath;
  warp: PathWarp;
  /** How far the refitted result may stray from the exact warp. */
  tolerance: number;
  /** From the warp's frame to the frame the node stores its path in. */
  frame: Affine;
}

/** A held warp that still reproduces its node, and where its frame lands in
 *  world space now. */
export interface ResolvedPathWarp {
  held: HeldPathWarp;
  /** From the warp's frame to world space. */
  toWorld: Affine;
}

/** Each result with whether its source's open subpaths filled when it was made, which a pin warp's pull goes through. */
const results = new WeakMap<HeldPathWarp, { fills: boolean; path: PolygonPath }>();

/** The warped path `held` makes, in its own frame. Cached per held warp. */
export function heldWarpResult(held: HeldPathWarp): PolygonPath {
  const was = results.get(held);
  if (was && was.fills === fillsOpenSubpaths(held.source)) return was.path;
  const path = applyPathWarp(held.source, held.warp, held.tolerance);
  rememberWarpResult(held, path);
  return path;
}

/** Record that `held` makes `result`, so resolving it later skips the warp. */
export function rememberWarpResult(held: HeldPathWarp, result: PolygonPath): void {
  results.set(held, { fills: fillsOpenSubpaths(held.source), path: result });
}

/** What builds that kept a source's corner specs through a warp made of `held`, and so what a save of theirs stores. */
const keptCornersResult = createPart((held: HeldPathWarp): PolygonPath =>
  warpPath(held.source, pathWarpMap(held.warp, held.source), { tolerance: held.tolerance }));

const WARP_KINDS: Readonly<Record<PathWarp['kind'], true>> = { plane: true, cloth: true, pin: true };

/** Warp kinds a save may hold under an earlier name, by the name each goes by now. */
const RENAMED_KINDS: Readonly<Record<string, PathWarp['kind']>> = { distort: 'plane', envelope: 'cloth', puppet: 'pin' };

/** Whether `kind` is a warp this build can make again, under its name now or an earlier one; any other kind is
 *  stale. */
const isWarpKind = (kind: unknown): boolean =>
  typeof kind === 'string' && (Object.hasOwn(WARP_KINDS, kind) || Object.hasOwn(RENAMED_KINDS, kind));

function isHeldWarp(v: unknown): v is HeldPathWarp {
  if (v === null || typeof v !== 'object') return false;
  const h = v as Partial<HeldPathWarp>;
  return typeof h.id === 'string' && typeof h.tolerance === 'number'
    && (h.source as { kind?: string } | undefined)?.kind === 'polygon'
    && isWarpKind((h.warp as { kind?: unknown } | undefined)?.kind)
    && Array.isArray(h.frame) && h.frame.length === 6;
}

/** Each held warp saved under an old kind, as read under its new one: one copy per record, so the result cache and
 *  every reader keyed on identity see the same object. */
const renamedOf = createPart((w: HeldPathWarp): HeldPathWarp =>
  ({ ...w, warp: { ...w.warp, kind: getOwn(RENAMED_KINDS, w.warp.kind) } as PathWarp }));

/** The warp a node's `data` holds, whether or not it still matches. One saved under a kind's earlier name reads as
 *  that kind, and the next edit writes it under the new one. */
export function heldPathWarpOf(data: unknown): HeldPathWarp | null {
  const w = (data as { warp?: unknown } | null | undefined)?.warp;
  if (!isHeldWarp(w)) return null;
  const kind: string = w.warp.kind;
  if (getOwn(RENAMED_KINDS, kind) === undefined) return w;
  return renamedOf(w);
}

/** `data` without its warp: the shape as plain geometry. */
export function withoutPathWarp<T>(data: T): T {
  if (data === null || typeof data !== 'object' || !('warp' in data)) return data;
  const { warp: _dropped, ...rest } = data as Record<string, unknown>;
  void _dropped;
  return rest as T;
}

/** The path a node stores and the map from that storage to world space. */
export function storedPathOf(node: EditableShape): { path: PolygonPath; toWorld: Affine } | null {
  const storage = classifyPathStorage(node);
  if (!storage) return null;
  if (storage.kind === 'pose') return { path: node.pose as PolygonPath, toWorld: identity() };
  const { pose, data } = storage;
  if (data.path.kind === 'rect') {
    return { path: asPolygonPath(pathInPoseBox(data.path, pose)), toWorld: poseFrameOf(pose) ?? identity() };
  }
  const b = boundsOfPath(data.path);
  const box = rectToRect(b.x, b.y, b.width, b.height, pose.x, pose.y, pose.width, pose.height);
  return { path: data.path, toWorld: multiply(poseFrameOf(pose) ?? identity(), box) };
}

/** Whether `a` and `b` have the same commands and every coordinate of `a`, carried by `m`, lands on `b`'s. */
function sameUnder(a: PolygonPath, m: Affine, b: PolygonPath): boolean {
  if (a.coords.length !== b.coords.length || a.commands.length !== b.commands.length) return false;
  for (let i = 0; i < a.commands.length; i++) if (a.commands[i] !== b.commands[i]) return false;
  const bb = boundsOfPath(b);
  // Stored paths are float32, so the slack scales with their distance from the point they are measured from.
  const o = originOf(b);
  const tol = 1e-3 * Math.max(1, Math.abs(bb.x - o.x) + bb.width, Math.abs(bb.y - o.y) + bb.height);
  const ac = worldCoords(a), bc = worldCoords(b);
  for (let i = 0; i + 1 < ac.length; i += 2) {
    const x = m[0] * ac[i] + m[2] * ac[i + 1] + m[4];
    const y = m[1] * ac[i] + m[3] * ac[i + 1] + m[5];
    if (Math.abs(x - bc[i]) > tol || Math.abs(y - bc[i + 1]) > tol) return false;
  }
  return true;
}

/**
 * The warp `node` holds and its frame in world space, or null when it holds
 * none or the one it holds no longer reproduces its geometry. A node whose
 * stored path was rewritten by an affine map since — a polygon pose moved,
 * resized or rotated, which rewrites its coordinates — still resolves: the
 * map is recovered from the two sets of points and replaces `frame`.
 */
export function resolvePathWarp(node: EditableShape | null | undefined): ResolvedPathWarp | null {
  if (!node) return null;
  const held = heldPathWarpOf(node.data);
  if (!held) return null;
  const stored = storedPathOf(node);
  if (!stored) return null;
  const toStorage = storageMapOf(heldWarpResult(held), held.frame, stored.path)
    ?? (hasCorners(held.source) ? storageMapOf(keptCornersResult(held), held.frame, stored.path) : null);
  return toStorage && { held, toWorld: multiply(stored.toWorld, toStorage) };
}

/** The affine map carrying `made` onto `stored`: `frame` where it does, else one recovered from the points, or null. */
function storageMapOf(made: PolygonPath, frame: Affine, stored: PolygonPath): Affine | null {
  if (sameUnder(made, frame, stored)) return frame;
  if (made.coords.length !== stored.coords.length) return null;
  const fitted = fitAffine(worldCoords(made), worldCoords(stored));
  return fitted && sameUnder(made, fitted, stored) ? fitted : null;
}

/**
 * The frame to store with a warp whose world map is `toWorld`, once `node`
 * holds its result. Null when the node's storage cannot be inverted.
 */
export function warpFrameFor(node: EditableShape, toWorld: Affine): Affine | null {
  const stored = storedPathOf(node);
  const back = stored && invert(stored.toWorld);
  return back ? multiply(back, toWorld) : null;
}
