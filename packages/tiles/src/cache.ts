/**
 * The tiles a pyramid holds: each key's payload, whether an edit has made it stale, when it was
 * last drawn, and when it arrived. Bounded by count and by bytes together, least recently drawn
 * evicted first, never a floor tile and never one drawn this frame.
 */
import { boxesMeet, type TileBox, type TileScheme } from './scheme';

/** One held tile. A stale one still stands in until a fresh bake replaces it. */
export interface HeldTile<K, P> {
  readonly key: K;
  readonly id: string;
  payload: P;
  bytes: number;
  stale: boolean;
  /** The frame it was last drawn in. One not drawn since it arrived counts as drawn the frame before its
   *  arrival, and one held for a pan or zoom to come as drawn the frame before this one: it ranks with the
   *  tiles just drawn, but trim keeps it only once it is drawn. */
  drawnAt: number;
  /** When it arrived, on the frame clock, for its fade; a rebake keeps the arrival of the tile it replaced. */
  bornAt: number;
  /** The last frame an edit marked it stale in. */
  dirtiedAt: number;
  /** Its own fade, once a frame drew it partway in: begun at `start` (on the frame clock) to last `ms`. A change
   *  of fade time moves `start` so the fade carries on from where it stood; `bornAt` stays its arrival. An `ms` of 0 is a fade that is over:
   *  the tile was shown whole, and no later fade time dims it. */
  fade?: { readonly start: number; readonly ms: number };
}

/** How a cache sizes and frees payloads, and how far it may grow. */
export interface TileCacheOptions<P> {
  bytesOf(payload: P): number;
  /** Free a payload the cache dropped. */
  release(payload: P): void;
  /** The most bytes held at once. Default `Infinity`. */
  maxBytes?: number;
  /** The count bound never falls below this. Default 128. */
  minCount?: number;
}

/** Whether `key`'s tile meets `box` grown by `padTexels` at the tile's own level. */
export function tileMeets<K>(scheme: TileScheme<K, unknown>, key: K, box: TileBox, padTexels: number): boolean {
  const dim = scheme.dim;
  const pad = padTexels / scheme.texelsPerUnit(key);
  const grown = new Float64Array(2 * dim);
  for (let i = 0; i < dim; i++) {
    grown[i] = grow(box[i]!, -pad);
    grown[dim + i] = grow(box[dim + i]!, pad);
  }
  return boxesMeet(grown, scheme.boundsOf(key), dim);
}

/** `v + d`, at least one ulp past `v` when `d` is not zero: far from the origin a texel's pad rounds away. */
function grow(v: number, d: number): number {
  const g = v + d;
  return g !== v || d === 0 ? g : v + Math.sign(d) * Math.abs(v) * Number.EPSILON;
}

/** The first error a walk of releases met, once it met one. */
interface Failure { error?: unknown }

/** The least a cache's count bound falls to, whatever its working set. */
export const DEFAULT_MIN_TILE_COUNT = 128;

/** Held tiles by id, bounded by count and bytes: the least recently drawn go first, never a pinned floor tile or one drawn this frame. */
export class TileCache<K, P> {
  private readonly held = new Map<string, HeldTile<K, P>>();
  private readonly floor = new Set<string>();
  private total = 0;
  /** Goes up with each tile put, dropped, or marked stale. */
  private revision = 0;

  constructor(readonly scheme: TileScheme<K, unknown>, private readonly opts: TileCacheOptions<P>) {}

  get(id: string): HeldTile<K, P> | undefined {
    return this.held.get(id);
  }

  get count(): number {
    return this.held.size;
  }

  get bytes(): number {
    return this.total;
  }

  get maxBytes(): number {
    return this.opts.maxBytes ?? Infinity;
  }

  /** Every tile held. */
  tiles(): IterableIterator<HeldTile<K, P>> {
    return this.held.values();
  }

  /** Keep `payload` as `key`'s, freeing what it replaces once the new tile is held, so a release that
   *  throws or puts again leaves every payload owned and counted once. The cache owns `payload` from the call on,
   *  even when `put` throws: one `bytesOf` throws for is released, unless it is the one already held for `key`. A tile arriving where nothing was
   *  fades in from `now`; one replacing a tile carries on that tile's fade, if any is left. A `dirtiedAt`
   *  of 0 or more installs it already stale, as an edit in that frame would have left it, so nothing about
   *  it is decided after the release runs. Answers the tile held for `key` after the release: the new one,
   *  one a `put` from inside the release installed instead, or undefined where the release freed it. */
  put(key: K, payload: P, frame: number, now: number, dirtiedAt = -1): HeldTile<K, P> | undefined {
    const id = this.scheme.idOf(key);
    const bytes = this.sizeOrRelease(id, payload);
    const was = this.held.get(id);
    // The same payload put again may be in a draw of this frame, so it keeps the frame it was drawn in.
    const drawnAt = was !== undefined && was.payload === payload ? Math.max(was.drawnAt, frame - 1) : frame - 1;
    const tile: HeldTile<K, P> = {
      key, id, payload, bytes, stale: dirtiedAt >= 0, drawnAt, bornAt: was ? was.bornAt : now, dirtiedAt,
    };
    if (was?.fade) tile.fade = was.fade;
    this.held.set(id, tile);
    this.revision++;
    this.total += bytes - (was?.bytes ?? 0);
    if (was && was.payload !== payload) this.opts.release(was.payload);
    return this.held.get(id);
  }

  /** `payload`'s size. Where sizing throws, `payload` is freed, unless `id` holds it already, and that error is the one
   *  thrown even if the release throws too. */
  private sizeOrRelease(id: string, payload: P): number {
    try {
      return this.opts.bytesOf(payload);
    } catch (error) {
      const held = this.held.get(id);
      if (held === undefined || held.payload !== payload) {
        try { this.opts.release(payload); }
        catch { /* the sizing error is the one reported */ }
      }
      throw error;
    }
  }

  /** Mark `ids` the floor: never evicted. Replaces the previous floor. */
  pinFloor(ids: Iterable<string>): void {
    this.floor.clear();
    for (const id of ids) this.floor.add(id);
  }

  isFloor(id: string): boolean {
    return this.floor.has(id);
  }

  /** Mark every held tile meeting `box` stale in `frame`, `box` grown by `padTexels` at each tile's
   *  own level. Answers how many it marked. */
  dirty(box: TileBox, frame: number, padTexels = 1): number {
    let n = 0;
    for (const tile of this.held.values()) {
      if (tileMeets(this.scheme, tile.key, box, padTexels)) {
        tile.stale = true;
        tile.dirtiedAt = frame;
        this.revision++;
        n++;
      }
    }
    return n;
  }

  /** Mark every held tile stale in `frame`. */
  dirtyAll(frame: number): void {
    for (const tile of this.held.values()) {
      tile.stale = true;
      tile.dirtiedAt = frame;
      this.revision++;
    }
  }

  /**
   * Evict least recently drawn first until the count is at most twice `workingSet` (and never below
   * the minimum) and the bytes within the bound. A floor tile and one drawn in `frame` stay, as does one
   * a release installs during the trim.
   *
   * Each tile is judged when the walk reaches it, so a tile a release pins to the floor is kept and one it
   * unpins can be evicted, by a further walk if the walk had passed it. A release that throws stops
   * nothing: the walk goes on, and the first error is rethrown once the bounds are met or nothing more can go.
   *
   * Answers whether a release changed what is held or stale, past the evictions this trim made itself.
   */
  trim(frame: number, workingSet: number): boolean {
    const maxCount = Math.max(2 * workingSet, this.opts.minCount ?? DEFAULT_MIN_TILE_COUNT);
    const maxBytes = this.maxBytes;
    const over = () => this.held.size > maxCount || this.total > maxBytes;
    if (!over()) return false;
    const before = this.revision;
    let evictions = 0;
    let order = [...this.held.values()].sort((a, b) => a.drawnAt - b.drawnAt);
    const failed: Failure = {};
    while (over()) {
      const kept: HeldTile<K, P>[] = [];
      const evicted = evictions;
      for (const tile of order) {
        if (!over()) break;
        if (this.held.get(tile.id) !== tile) continue;
        if (tile.drawnAt === frame || this.floor.has(tile.id)) {
          kept.push(tile);
          continue;
        }
        evictions++;
        this.dropNoting(tile, failed);
      }
      if (evictions === evicted) break;
      order = kept;
    }
    if ('error' in failed) throw failed.error;
    return this.revision !== before + evictions;
  }

  /** Free every tile, every one even when a release throws, and any a release puts meanwhile; the first error is
   *  rethrown once nothing is held. A release that puts a new tile every time it runs never lets this finish. */
  clear(): void {
    const failed: Failure = {};
    while (this.held.size > 0) {
      this.floor.clear();
      for (const tile of [...this.held.values()]) this.dropNoting(tile, failed);
    }
    this.floor.clear();
    if ('error' in failed) throw failed.error;
  }

  /** `drop`, keeping the first error a release throws in `failed` rather than stopping the walk. */
  private dropNoting(tile: HeldTile<K, P>, failed: Failure): void {
    try {
      this.drop(tile);
    } catch (error) {
      if (!('error' in failed)) failed.error = error;
    }
  }

  /** Free `tile`, unless a release run from a walk over a snapshot already replaced or freed it. */
  private drop(tile: HeldTile<K, P>): void {
    if (this.held.get(tile.id) !== tile) return;
    this.held.delete(tile.id);
    this.revision++;
    this.total -= tile.bytes;
    this.opts.release(tile.payload);
  }
}
