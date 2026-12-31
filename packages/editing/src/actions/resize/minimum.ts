import { minSizeOf, type MinSize } from '@weasel-js/core';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import { poseFrameOf, type FramedRect as Bounds } from '@weasel-js/geom';

/** One of a written node's own extents: the least it may be, and how much each
 *  axis of the box grows with it, 0 for an axis that does not change it. */
interface OwnFloor {
  readonly min: number;
  readonly x: number;
  readonly y: number;
}

/** A turned member's own minimum, as ratios of its starting size, and the turn it is drawn at. A shared box scaled
 *  by `(sx, sy)` scales its own width by `hypot(sx cos, sy sin)` and its height by `hypot(sx sin, sy cos)`
 *  (`remapRotatedLeaf`), so neither box axis alone holds it. */
export interface TurnedFloor {
  readonly cos: number;
  readonly sin: number;
  readonly width: number;
  readonly height: number;
}

/** What a resize may not go under. */
export interface ResizeMinimum {
  /** The smallest the box may be asked for, from the members drawn along the box's axes. */
  readonly box: MinSize;
  /** Each turned member with a minimum, held by {@link turnedLimit}. */
  readonly turned: readonly TurnedFloor[];
  /** Each written node with a minimum of its own. */
  readonly nodes: readonly { readonly id: NodeId; readonly width: OwnFloor; readonly height: OwnFloor }[];
}

/**
 * The smallest the resized box may go, from each written node's
 * `data.minSize`: a lone target's own, or, for a box several share, the box
 * at which the first of them reaches its own. A turned member is held apart, by
 * the exact condition on the box's two scales ({@link TurnedFloor}), since the
 * box's axes are not its own. `null` when nothing written has a minimum.
 */
export function boxMinimum(
  scene: Scene<unknown, string, unknown>,
  writeIds: readonly NodeId[],
  leafBounds: readonly Bounds[],
  startWorlds: ReadonlyMap<NodeId, unknown>,
  box: Bounds,
  sharedBox: boolean,
  geometryOf: (id: NodeId) => PoseDescriptor<unknown>,
): ResizeMinimum | null {
  if (!sharedBox) {
    const id = writeIds[0];
    const min = id === undefined ? null : minSizeOf(scene.get(id)?.data);
    if (!min) return null;
    return { box: min, turned: [], nodes: [{ id, width: { min: min.width, x: 1, y: 0 }, height: { min: min.height, x: 0, y: 1 } }] };
  }
  let sx = 0;
  let sy = 0;
  const nodes: ResizeMinimum['nodes'][number][] = [];
  const turned: TurnedFloor[] = [];
  writeIds.forEach((id, i) => {
    const min = minSizeOf(scene.get(id)?.data);
    const leaf = leafBounds[i];
    if (!min || !leaf) return;
    // A member stored flipped is held by its size, as a lone one is.
    const width = Math.abs(leaf.width);
    const height = Math.abs(leaf.height);
    const rx = width !== 0 ? min.width / width : 0;
    const ry = height !== 0 ? min.height / height : 0;
    const g = geometryOf(id);
    const start = startWorlds.get(id);
    // The turn the shared resize remaps it through: a framed pose's own `rotation`, else its descriptor's.
    const rotation = poseFrameOf(start) !== null ? (start as { rotation?: number }).rotation ?? 0 : g.getRotation?.(start) ?? 0;
    if (rotation === 0) {
      sx = Math.max(sx, rx);
      sy = Math.max(sy, ry);
    } else if (rx > 0 || ry > 0) {
      turned.push({ cos: Math.cos(rotation), sin: Math.sin(rotation), width: rx, height: ry });
    }
    const along = Math.abs(Math.cos(rotation)) > 1e-9;
    const across = Math.abs(Math.sin(rotation)) > 1e-9;
    const floor = (least: number, own: number, x: boolean, y: boolean): OwnFloor =>
      own === 0 ? { min: 0, x: 0, y: 0 } : { min: least, x: x ? box.width / own : 0, y: y ? box.height / own : 0 };
    nodes.push({ id, width: floor(min.width, width, along, across), height: floor(min.height, height, across, along) });
  });
  if (sx === 0 && sy === 0 && turned.length === 0) return null;
  return { box: { width: sx * box.width, height: sy * box.height }, turned, nodes };
}

/**
 * How far, as a fraction in [0, 1], the box's scales may go along the line from `(1, 1)` to `(sx, sy)` before
 * some turned member's own width or height falls under its minimum: 1 where none does. An edge drag, which leaves
 * one scale at 1, stops at its one exact limit; a free corner where the line first breaks the condition. A member
 * already under its minimum at the start does not hold the box.
 */
export function turnedLimit(turned: readonly TurnedFloor[], sx: number, sy: number): number {
  let u = 1;
  const dx = sx - 1;
  const dy = sy - 1;
  for (const { cos, sin, width, height } of turned) {
    // Own width: (1 + u dx)² cos² + (1 + u dy)² sin² ≥ width²; own height alike with cos and sin swapped.
    u = Math.min(u, firstBreak(cos * cos, sin * sin, dx, dy, width), firstBreak(sin * sin, cos * cos, dx, dy, height));
  }
  return u;
}

/** The least u ≥ 0 past which `(1 + u dx)² p + (1 + u dy)² q` goes under `least²`, or 1 where it stays at or
 *  above it through u = 1 (or starts under it). */
function firstBreak(p: number, q: number, dx: number, dy: number, least: number): number {
  if (!(least > 0)) return 1;
  // Held to within a rounding of the floor, so a member starting at it (cos² + sin² is 1 only to an ulp) is not
  // stopped by a term the turn's rounding left, as a 90° turn's cos² is.
  const tol = 1e-9 * least * least;
  const a = dx * dx * p + dy * dy * q;
  const b = 2 * (dx * p + dy * q);
  const c = p + q - least * least + tol;
  if (c < 0) return 1;
  if (a < 1e-15) return b < 0 ? Math.min(1, -c / b) : 1;
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return 1;
  const r = Math.sqrt(disc);
  const lo = (-b - r) / (2 * a);
  // c ≥ 0 puts u = 0 outside the open interval where it is under, so the interval lies wholly ahead or behind.
  return lo >= 0 ? Math.min(1, lo) : 1;
}

/** How far the box has to grow on each axis for every node to meet its own
 *  minimum, going by its landed size, and how many fall short; `null` when none
 *  does. An extent no axis in `changes` reaches is one the resize leaves alone. */
export function shortfall(
  nodes: ResizeMinimum['nodes'],
  sizeOf: (id: NodeId) => Bounds | undefined,
  changes: { x: boolean; y: boolean },
): { x: number; y: number; nodes: number } | null {
  let x = 0;
  let y = 0;
  let short = 0;
  for (const { id, width, height } of nodes) {
    const size = sizeOf(id);
    if (!size) continue;
    let falls = false;
    for (const [floor, own] of [[width, size.width], [height, size.height]] as const) {
      const gap = floor.min - Math.abs(own);
      const byX = changes.x ? gap * floor.x : 0;
      const byY = changes.y ? gap * floor.y : 0;
      if (!(gap > 1e-9 * floor.min) || (byX === 0 && byY === 0)) continue;
      falls = true;
      x = Math.max(x, byX);
      y = Math.max(y, byY);
    }
    if (falls) short++;
  }
  return short === 0 ? null : { x, y, nodes: short };
}
