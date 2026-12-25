/**
 * Bytes a pyramid may count as room for a prefetch: held tiles the frame will not draw and the trim
 * that ends it evicts ahead of a new prefetch, which arrives stamped as drawn the frame before.
 */
import type { HeldTile } from './cache';
import type { TileScheme } from './scheme';

/** What decides which held tiles a frame still uses. */
export interface ReclaimInput<K> {
  readonly scheme: TileScheme<K, unknown>;
  readonly tiles: Iterable<HeldTile<K, unknown>>;
  readonly isFloor: (id: string) => boolean;
  readonly onScreen: readonly K[];
  readonly ring: readonly K[];
  readonly frame: number;
  /** Levels a stand-in is searched above a spot, and below it. */
  readonly upTo: number;
  readonly downTo: number;
}

/**
 * The bytes of held tiles that are not floor, not on screen or in the ring, not one the screen could
 * draw as a stand-in (a tile within `upTo` levels above a spot, the level above always, or within
 * `downTo` below), and last drawn before the previous frame, so none was drawn or kept for a
 * prefetch last frame, and none is evicted after being baked this one.
 */
export function reclaimableBytes<K>(input: ReclaimInput<K>): number {
  const { scheme, onScreen, ring, frame, upTo, downTo } = input;
  const spots = new Set(onScreen.map((k) => scheme.idOf(k)));
  const used = new Set([...spots, ...ring.map((k) => scheme.idOf(k))]);
  const tiles = [...input.tiles];
  // No walk goes past the levels held or the spots' own, so an `Infinity` of `upTo` or `downTo` ends.
  let coarsest = Infinity;
  for (const t of tiles) coarsest = Math.min(coarsest, scheme.levelOf(t.key));
  let spotLevel = Infinity;
  for (const k of onScreen) {
    spotLevel = Math.min(spotLevel, scheme.levelOf(k));
    let p = scheme.parentOf(k);
    for (let i = 0; p !== null && i < Math.max(1, upTo) && scheme.levelOf(p) >= coarsest; i++, p = scheme.parentOf(p)) {
      used.add(scheme.idOf(p));
    }
  }
  let bytes = 0;
  for (const t of tiles) {
    if (t.drawnAt >= frame - 1 || used.has(t.id) || input.isFloor(t.id)) continue;
    if (underSpot(scheme, t.key, spots, downTo, spotLevel)) continue;
    bytes += t.bytes;
  }
  return bytes;
}

/** Whether `key` lies within `levels` below one of `spots`, none of which is coarser than `top`. */
function underSpot<K>(scheme: TileScheme<K, unknown>, key: K, spots: ReadonlySet<string>, levels: number, top: number): boolean {
  let p = scheme.parentOf(key);
  for (let i = 0; p !== null && i < levels && scheme.levelOf(p) >= top; i++, p = scheme.parentOf(p)) {
    if (spots.has(scheme.idOf(p))) return true;
  }
  return false;
}
