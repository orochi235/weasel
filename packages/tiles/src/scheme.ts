/**
 * Where tiles live: a scheme names a tile by key, answers its parent, children, level and bounds,
 * and says which keys a view wants. Boxes are `[min…, max…]` in the scheme's own dimension, so a
 * scheme over a plane, a cube's faces or a volume fits the same cache and planner.
 */

/** A box in `dim` dimensions: `[min…, max…]`. */
export type TileBox = ArrayLike<number>;

/** One tile the view wants, and how soon: of the tiles on screen, and then of the ring, lower `priority` bakes or
 *  loads first, and equal ones in the order listed. */
export interface WantedTile<K> {
  readonly key: K;
  readonly priority: number;
  /** Past the screen's edge: baked ahead of a pan, never drawn. */
  readonly ring?: boolean;
}

/** The structure a tile pyramid is built on. `V` is what its view looks like. */
export interface TileScheme<K, V> {
  readonly dim: number;
  /** A string naming the tile, unique within the scheme. */
  idOf(key: K): string;
  levelOf(key: K): number;
  /** The tile one level coarser that holds this one, or null at the top. */
  parentOf(key: K): K | null;
  /** The tiles one level finer that this one holds. A scheme may throw a `RangeError` where it cannot name them. */
  childrenOf(key: K): readonly K[];
  /** The tile's extent, `[min…, max…]`. */
  boundsOf(key: K): Float64Array;
  /** Texels per world unit at this tile's level, on each axis. */
  texelsPerUnit(key: K): number;
  /** The tiles at `level` meeting `box`: none for a box with a side of no length. */
  keysMeeting(box: TileBox, level: number): readonly K[];
  /** The level a view wants, given the level it showed last (or undefined). */
  levelFor(view: V, prev: number | undefined): number;
  /** The tiles `view` wants at `level`: those on screen first, nearest its center, then a ring past it.
   *  Each tile's `priority` decides when it bakes among the screen's or the ring's, whatever order they are listed in.
   *  With `ring` false the caller uses only the tiles on screen, and a scheme may leave the ring out; by default it is
   *  listed. */
  wanted(view: V, level: number, ring?: boolean): readonly WantedTile<K>[];
  /** How many tiles of `wanted(view, level)` are on screen, without listing them: a pyramid under a byte bound
   *  asks it to pick a level before listing one. Optional; without it the pyramid lists each level it tries. */
  shownCount?(view: V, level: number): number;
}

/** A plane tile: `z/x/y`. At level `z` a tile covers `tilePx / 2^z` world units a side. */
export interface PlaneTileKey {
  readonly z: number;
  readonly x: number;
  readonly y: number;
}

/** What a plane scheme is asked with: the world box on screen and how many device pixels a unit covers. */
export interface PlaneTileView {
  /** `[x0, y0, x1, y1]` in world units. */
  readonly box: TileBox;
  /** Device pixels per world unit, the larger axis's. */
  readonly pxPerUnit: number;
  /** World units the view moved since the last frame, `[dx, dy]`: the ring leans that way. */
  readonly motion?: readonly [number, number];
  /** Tiles past the screen's edge to ask for. Default 1. */
  readonly ring?: number;
}

/** Of a level, how far `log2(pxPerUnit)` must pass its boundary before the level changes. */
export const LEVEL_SLACK = 1 / 16;

/** The plane scheme over tiles of `tilePx` texels a side. */
export function createPlaneScheme(tilePx = 512): TileScheme<PlaneTileKey, PlaneTileView> {
  const side = (z: number): number => tilePx / 2 ** z;
  const key = (z: number, x: number, y: number): PlaneTileKey => ({ z, x, y });
  /** Throws unless tile edge index `i` at level `z` is an exact integer. */
  const exact = (what: string, i: number, z: number): void => {
    if (Math.abs(i) > Number.MAX_SAFE_INTEGER) throw new RangeError(`${what}: tile index ${i} at level ${z} is not an exact integer`);
  };
  /** The first and last tile index on each axis meeting `box` at level `z`, and `more` whole tiles past each side, last
   *  before first where none does. */
  const span = (box: TileBox, z: number, more = 0): [number, number, number, number] => {
    // A side of no length meets no tile, wherever it lies.
    if (!(box[2]! > box[0]!) || !(box[3]! > box[1]!)) return [0, 0, -1, -1];
    const s = side(z);
    const x0 = Math.floor(box[0]! / s) - more, y0 = Math.floor(box[1]! / s) - more;
    const x1 = Math.ceil(box[2]! / s) - 1 + more, y1 = Math.ceil(box[3]! / s) - 1 + more;
    for (const i of [x0, y0, x1 + 1, y1 + 1]) exact('keysMeeting', i, z);
    return [x0, y0, x1, y1];
  };
  const keysMeeting = (box: TileBox, z: number, more = 0): PlaneTileKey[] => {
    const [x0, y0, x1, y1] = span(box, z, more);
    const out: PlaneTileKey[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(key(z, x, y));
    return out;
  };
  return {
    dim: 2,
    idOf: (k) => `${k.z}/${k.x}/${k.y}`,
    levelOf: (k) => k.z,
    parentOf: (k) => key(k.z - 1, Math.floor(k.x / 2), Math.floor(k.y / 2)),
    childrenOf: (k) => {
      for (const i of [2 * k.x, 2 * k.y, 2 * k.x + 2, 2 * k.y + 2]) exact('childrenOf', i, k.z + 1);
      return [key(k.z + 1, 2 * k.x, 2 * k.y), key(k.z + 1, 2 * k.x + 1, 2 * k.y),
        key(k.z + 1, 2 * k.x, 2 * k.y + 1), key(k.z + 1, 2 * k.x + 1, 2 * k.y + 1)];
    },
    boundsOf: (k) => {
      const s = side(k.z);
      return Float64Array.of(k.x * s, k.y * s, (k.x + 1) * s, (k.y + 1) * s);
    },
    texelsPerUnit: (k) => 2 ** k.z,
    keysMeeting: (box, z) => keysMeeting(box, z),
    shownCount: (view, z) => {
      const [x0, y0, x1, y1] = span(view.box, z);
      return Math.max(0, x1 - x0 + 1) * Math.max(0, y1 - y0 + 1);
    },
    levelFor: (view, prev) => {
      const l = Math.log2(Math.max(view.pxPerUnit, Number.MIN_VALUE));
      const z = prev !== undefined && l > prev - 1 - LEVEL_SLACK && l <= prev + LEVEL_SLACK ? prev : Math.ceil(l);
      return Math.min(z, exactLevel(tilePx, view.box));
    },
    wanted: (view, z, withRing = true) => {
      const b = view.box;
      const s = side(z);
      const cx = (b[0]! + b[2]!) / 2, cy = (b[1]! + b[3]!) / 2;
      const on = keysMeeting(b, z);
      // A view with nothing on screen wants nothing: its ring would give a box of no area some.
      if (on.length === 0) return [];
      const out: WantedTile<PlaneTileKey>[] = on.map((k) => {
        const dx = (k.x + 0.5) * s - cx, dy = (k.y + 0.5) * s - cy;
        return { key: k, priority: Math.hypot(dx, dy) / s };
      });
      const ring = withRing ? view.ring ?? 1 : 0;
      if (ring > 0) {
        // Whole tiles are counted by index: added to the box, a huge tile's side would round away where the view lies in it.
        const more = Math.floor(ring), part = (ring - more) * s;
        const grown = [b[0]! - part, b[1]! - part, b[2]! + part, b[3]! + part];
        const seen = new Set(on.map((k) => `${k.x}/${k.y}`));
        const [mx, my] = view.motion ?? [0, 0];
        const ml = Math.hypot(mx, my);
        // The ring sorts after everything on screen, leaning toward where the view is heading.
        const far = on.length + 1e3;
        for (const k of keysMeeting(grown, z, more)) {
          if (seen.has(`${k.x}/${k.y}`)) continue;
          const dx = (k.x + 0.5) * s - cx, dy = (k.y + 0.5) * s - cy;
          const lean = ml > 0 ? -(dx * mx + dy * my) / (ml * Math.hypot(dx, dy) || 1) : 0;
          out.push({ key: k, priority: far + Math.hypot(dx, dy) / s + lean, ring: true });
        }
      }
      return out.sort((a, b2) => a.priority - b2.priority);
    },
  };
}

/** The deepest plane level at which every tile index meeting `box`, and a ring of a few tiles past
 *  it, is an exact integer, and so is each tile edge (index times side) in a double. */
function exactLevel(tilePx: number, box: TileBox): number {
  const far = Math.max(Math.abs(box[0]!), Math.abs(box[1]!), Math.abs(box[2]!), Math.abs(box[3]!));
  return Math.floor(Math.log2((tilePx * 2 ** (51 - mantissaBits(tilePx))) / far));
}

/** How many significant bits `n`'s binary mantissa holds: 1 for a power of two, 7 for 500. */
function mantissaBits(n: number): number {
  let m = Math.abs(n);
  if (!(m > 0) || !Number.isFinite(m)) return 1;
  while (!Number.isInteger(m)) m *= 2;
  while (m % 2 === 0) m /= 2;
  return Math.floor(Math.log2(m)) + 1;
}

/** Whether boxes `a` and `b` of `dim` dimensions overlap, an edge touching counted out: a box with a side of
 *  no length meets nothing. */
export function boxesMeet(a: TileBox, b: TileBox, dim: number): boolean {
  for (let i = 0; i < dim; i++) {
    const a0 = a[i]!, a1 = a[dim + i]!, b0 = b[i]!, b1 = b[dim + i]!;
    if (a0 >= b1 || b0 >= a1 || a1 <= a0 || b1 <= b0) return false;
  }
  return true;
}

/** The plane tiles that hold `bounds` at the finest level where it spans at most `floorTiles` tiles
 *  a side: what a pyramid pins so something can always stand in. `tilePx` must be the scheme's own,
 *  and `floorTiles` at least 2, or it throws a `RangeError`. */
export function planeFloor(scheme: TileScheme<PlaneTileKey, PlaneTileView>, tilePx: number, bounds: TileBox, floorTiles = 2): PlaneTileKey[] {
  const origin = { z: 0, x: 0, y: 0 };
  const own = (scheme.boundsOf(origin)[2]! - scheme.boundsOf(origin)[0]!) * scheme.texelsPerUnit(origin);
  if (Math.abs(own - tilePx) > 1e-9 * own) throw new RangeError(`planeFloor: tilePx ${tilePx} is not the scheme's ${own}`);
  if (!(floorTiles >= 2)) throw new RangeError(`planeFloor: floorTiles ${floorTiles} must be at least 2: a box straddling a tile edge meets 2 a side`);
  const span = Math.max(bounds[2]! - bounds[0]!, bounds[3]! - bounds[1]!);
  if (!(span >= 0) || !Number.isFinite(span)) return [];
  // Tiles come whole: a fractional limit allows its whole part.
  const n = Math.floor(floorTiles);
  // The level the span fills, or one less where the box straddles tile edges and takes one more a side.
  // A point fills no level: it takes level 0's.
  const fills = span > 0 ? Math.floor(Math.log2((n * tilePx) / span)) : 0;
  const fits = (z: number) => {
    const s = tilePx / 2 ** z;
    for (let i = 0; i < 2; i++) if (Math.ceil(bounds[2 + i]! / s) - Math.floor(bounds[i]! / s) > n) return false;
    return true;
  };
  const z = Math.min(fits(fills) ? fills : fills - 1, exactLevel(tilePx, bounds));
  // A side of no length meets no tile, so a line or a point reaches a quarter tile past its edge, or two ulps
  // where a quarter tile would not move the coordinate.
  const box = Float64Array.from(bounds);
  const s = tilePx / 2 ** z;
  for (let i = 0; i < 2; i++) if (!(box[2 + i]! > box[i]!)) box[2 + i] = box[i]! + Math.max(s / 4, Math.abs(box[i]!) * 2 ** -51);
  return [...scheme.keysMeeting(box, z)];
}
