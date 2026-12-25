/**
 * What every warp action shares: finding the selected paths' warps of one
 * kind, making fresh ones where a path holds none, and writing a changed warp
 * back as the geometry it makes plus the warp itself.
 */
import type { ActionDeps } from '@weasel-js/routing';
import { isFiniteNumber } from '@weasel-js/registry';
import {
  transformPoint,
  boundsOfPath,
  identity,
  transformPath,
  type Affine,
  type PolygonPath,
} from '@weasel-js/geom';
import {
  planeOver,
  clothOver,
  resizeCloth,
  warpControls,
  type PlaneMode,
  type ClothMapping,
  type PathWarp,
  type WarpRect,
} from '@weasel-js/geom/warp';
import {
  heldWarpResult, rememberWarpResult, resolvePathWarp, warpFrameFor, type HeldPathWarp,
} from './pathWarp';
import { type AnyNode, type PathNode, resolveEditablePathOf, withShownPath } from '@weasel-js/core';
import { selectedWarpPaths, textsBox, unionBox, type WarpLeaves } from './warpSelection';

/** Which warp a tool or action works with. */
export type WarpKind = PathWarp['kind'];

/** Each kind's name, as its tool and its actions are labeled. */
export const WARP_LABELS: Record<WarpKind, string> = { plane: 'Plane Warp', cloth: 'Cloth Warp', pin: 'Pin Warp' };

/** The settings a warp is made or remade with. Each applies only to the kinds
 *  it names; absent ones leave a held warp as it is. */
export type WarpSettings = {
  /** A plane warp's map. Default `'free'`. */
  mode?: PlaneMode;
  /** A cloth warp's interpolation. Default `'bicubic'`. */
  mapping?: ClothMapping;
  /** A cloth warp's patch rows and columns. Default 3 each. */
  rows?: number;
  cols?: number;
  /** How far, in world units, the refitted result may stray from the exact
   *  warp. Default {@link DEFAULT_WARP_TOLERANCE}. */
  tolerance?: number;
};

/** The `configureWarp` action's params: the settings to remake with, and the one kind of warp they reach, when
 *  named. */
export type ConfigureWarpParams = WarpSettings & { kind?: WarpKind };

/** The refit tolerance of a warp made without one. */
export const DEFAULT_WARP_TOLERANCE = 0.5;
/** The patch rows and columns of a cloth warp made without them. */
export const DEFAULT_CLOTH_SIZE = 3;

const count = (v: number | undefined, fallback: number) =>
  Math.min(16, Math.max(1, Math.round(isFiniteNumber(v) ? v : fallback)));

const toleranceOf = (v: number | undefined, fallback: number) => (isFiniteNumber(v) && v > 0 ? v : fallback);

/** A selected path, the warp it is being warped by, and that warp's frame in
 *  world space. `fresh` when the warp was made just now rather than held. */
export interface WarpTarget {
  node: PathNode;
  held: HeldPathWarp;
  toWorld: Affine;
  fresh: boolean;
}

/** A fresh warp of `kind` over `box` that leaves it where it is. */
export function freshWarp(kind: WarpKind, box: WarpRect, settings: WarpSettings): PathWarp {
  switch (kind) {
    case 'plane': return planeOver(box, settings.mode ?? 'free');
    case 'cloth':
      return clothOver(
        box,
        count(settings.rows, DEFAULT_CLOTH_SIZE),
        count(settings.cols, DEFAULT_CLOTH_SIZE),
        settings.mapping ?? 'bicubic',
      );
    case 'pin': return { kind: 'pin', pins: [] };
  }
}

/** `held` remade under `settings`: a new mode, mapping or tolerance, and a
 *  cloth warp resampled to a new grid. */
export function withWarpSettings(held: HeldPathWarp, settings: WarpSettings): HeldPathWarp {
  const { warp } = held;
  let next: PathWarp = warp;
  if (warp.kind === 'plane' && settings.mode && settings.mode !== warp.mode) next = { ...warp, mode: settings.mode };
  if (warp.kind === 'cloth') {
    const sized = resizeCloth(
      warp,
      count(settings.rows, warp.mesh.rows),
      count(settings.cols, warp.mesh.cols),
    );
    next = settings.mapping && settings.mapping !== sized.mapping ? { ...sized, mapping: settings.mapping } : sized;
  }
  const tolerance = toleranceOf(settings.tolerance, held.tolerance);
  if (next === warp && tolerance === held.tolerance) return held;
  return { ...held, warp: next, tolerance };
}

/** The box, in world space, around every path in `nodes`. */
export function worldBoxOf(nodes: readonly PathNode[]): WarpRect | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { path } of nodes) {
    const b = boundsOfPath(path);
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
  }
  return x0 <= x1 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
}

let freshIds = 0;
/** An id no other warp made in this session holds. */
function freshWarpId(): string {
  return `warp-${Date.now().toString(36)}-${(++freshIds).toString(36)}`;
}

/** Whether two targets' warps put the same controls in the same places. */
function samePlacement(a: WarpTarget, b: WarpTarget): boolean {
  const ca = warpControls(a.held.warp), cb = warpControls(b.held.warp);
  if (ca.length !== cb.length) return false;
  const m = a.toWorld, n = b.toWorld;
  const scale = Math.max(1, Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]) + Math.abs(m[3]));
  for (let i = 0; i < 4; i++) if (Math.abs(m[i] - n[i]) > 1e-4 * scale) return false;
  const placed = ca.map((p, i) => [transformPoint(m, p.x, p.y), transformPoint(n, cb[i].x, cb[i].y)] as const);
  // Slack relative to the path's size, not its distance from the origin, which would hide a real move far out;
  // plus the float32 rounding of a stored coordinate at the controls' magnitude (about 1e-3 at 10000).
  const box = worldBoxOf([a.node]);
  let magnitude = 0;
  for (const [[ax, ay], [bx, by]] of placed) magnitude = Math.max(magnitude, Math.abs(ax), Math.abs(ay), Math.abs(bx), Math.abs(by));
  const tol = 1e-3 * Math.max(1, box ? box.width + box.height : 1) + magnitude * 2 ** -22;
  return placed.every(([[ax, ay], [bx, by]]) => Math.hypot(ax - bx, ay - by) <= tol);
}

/**
 * `nodes` split into those holding a warp of `kind` that still matches their
 * geometry, and the rest, with the box around the rest — where a fresh warp
 * for them goes.
 *
 * Paths warped together share their warp's id, but each keeps its own copy,
 * carried with it. Once one is moved or edited alone its copy no longer sits
 * where the others' do, and it is no longer driven with them: it comes back
 * under an id of its own, which the next edit writes to it.
 */
export function splitByWarp(
  nodes: readonly PathNode[],
  kind: WarpKind,
): { held: WarpTarget[]; bare: PathNode[]; box: WarpRect | null } {
  const held: WarpTarget[] = [];
  const bare: PathNode[] = [];
  const groups = new Map<string, WarpTarget[]>();
  for (const node of nodes) {
    const resolved = resolvePathWarp(node.shown);
    if (!resolved || resolved.held.warp.kind !== kind) {
      bare.push(node);
      continue;
    }
    let target: WarpTarget = { node, ...resolved, fresh: false };
    const id = resolved.held.id;
    const firsts = groups.get(id) ?? [];
    const joined = firsts.find((f) => samePlacement(f, target));
    const groupId = joined ? joined.held.id : firsts.length > 0 ? `${id}~${node.id}` : id;
    if (groupId !== id) {
      const parted = { ...resolved.held, id: groupId };
      rememberWarpResult(parted, heldWarpResult(resolved.held));
      target = { ...target, held: parted };
    }
    if (!joined) groups.set(id, [...firsts, target]);
    held.push(target);
  }
  return { held, bare, box: worldBoxOf(bare) };
}

/** The box a fresh warp of `kind` over `leaves` is laid on: around the paths
 *  holding no such warp, and the text that converts when the warp begins. */
export function freshWarpBox(
  scene: Parameters<typeof textsBox>[0], leaves: WarpLeaves, kind: WarpKind,
): WarpRect | null {
  return unionBox(splitByWarp(leaves.paths, kind).box, textsBox(scene, leaves.texts));
}

/**
 * The selected paths' warps of `kind`, a selected group's paths among them. A
 * path holding one that still matches its geometry keeps it; the rest get one
 * fresh warp shared between them, laid over the box around them all — or over
 * `box` when given — so dragging one of its controls warps them together.
 * `asStored` lists the nodes to read as the document holds them, as
 * `selectedWarpPaths` takes it.
 */
export function warpTargets(
  deps: ActionDeps | undefined, kind: WarpKind, settings: WarpSettings, over?: WarpRect | null, asStored?: ReadonlySet<string>,
): WarpTarget[] {
  const { held: out, bare, box: around } = splitByWarp(selectedWarpPaths(deps, asStored), kind);
  const box = bare.length > 0 ? (over ?? around) : null;
  if (!box) return out;
  const id = freshWarpId();
  const warp = freshWarp(kind, box, settings);
  const tolerance = toleranceOf(settings.tolerance, DEFAULT_WARP_TOLERANCE);
  for (const node of bare) {
    const frame = warpFrameFor(node.shown, identity());
    if (!frame) continue;
    // A fresh warp's frame is world space, so its source is the path as drawn.
    out.push({ node, held: { id, source: node.path, warp, tolerance, frame }, toWorld: identity(), fresh: true });
  }
  return out;
}

/**
 * `shape` (a node's pose and data) warped by `warp`, whose controls are in
 * world space, and holding it — for a scene that opens on a warp already
 * made. Null when `shape` holds no editable polygon.
 */
export function withPathWarp<S extends { pose: unknown; data: unknown }>(
  shape: S,
  warp: PathWarp,
  opts: { id?: string; tolerance?: number } = {},
): { pose: unknown; data: unknown } | null {
  const source = resolveEditablePathOf(shape);
  if (!source) return null;
  const held: HeldPathWarp = {
    id: opts.id ?? freshWarpId(),
    source,
    warp,
    tolerance: opts.tolerance ?? DEFAULT_WARP_TOLERANCE,
    frame: identity(),
  };
  return storeWarp({ shown: shape as unknown as AnyNode, local: (pose) => pose }, held, identity());
}

/** `target`'s node holding `held`, its geometry what `held` makes under
 *  `toWorld`, stored in the node's own frame. */
export function storeWarp(
  target: Pick<PathNode, 'shown' | 'local'>, held: HeldPathWarp, toWorld: Affine,
): { pose: unknown; data: unknown } | null {
  const made = heldWarpResult(held);
  const next = withShownPath(target, transformPath(made, toWorld) as PolygonPath);
  if (!next) return null;
  const frame = warpFrameFor(next, toWorld);
  if (!frame) return null;
  const kept: HeldPathWarp = { ...held, frame };
  rememberWarpResult(kept, made);
  return { pose: target.local(next.pose), data: { ...(next.data as object), warp: kept } };
}
