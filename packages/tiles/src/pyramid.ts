/**
 * One frame of a tile pyramid: which level the view wants, what to draw for each tile on screen
 * (the tile, or what stands in for it, and the level shown before while the view fades from it), and
 * which tiles to bake in what order under a budget. The payload and how it is baked are the caller's.
 */
import { BakeLedger } from './bakeLedger';
import { TileCache, tileMeets, type HeldTile, type TileCacheOptions } from './cache';
import { inBakeOrder, levelUnderBytes, sharedWithFloor, wantedOrNull } from './pyramidLevel';
import { LevelFade } from './levelFade';
import { pictureOf } from './pyramidPicture';
import { reclaimableBytes } from './pyramidReclaim';
import type { TileBox, TileScheme } from './scheme';

export { subRect } from './pyramidPicture';

/**
 * One quad of a frame: `tile`'s payload over `at`'s bounds, sampling `source` of it, at `alpha`.
 *
 * The quads over a point are shares of it and add up: each adds its premultiplied color times its
 * `alpha`, and the alphas come to 1, or less where the layer is fading in over nothing. Laid over one
 * another instead, translucent content would show through itself. No two quads of one `pass` overlap, so
 * a pass can be drawn at once, and one with an `alpha` of 1 has its spot to itself.
 */
export interface TileDraw<K, P> {
  /** The spot on screen it fills, or a part of one a finer tile stands in. */
  readonly at: K;
  readonly tile: HeldTile<K, P>;
  /** The part of the payload to sample, `[min…, max…]` as fractions of the tile's own extent. */
  readonly source: Float64Array;
  readonly alpha: number;
  readonly pass: number;
}

/** What a frame of the pyramid came to. */
export interface TileFrame<K, P> {
  readonly level: number;
  /** What to draw, to be added together: see {@link TileDraw}. */
  readonly draws: readonly TileDraw<K, P>[];
  /** The view is past `maxLevel`: draw the content live instead. */
  readonly live: boolean;
  /** Bakes asked for, each counted against the budget's `tiles` whether or not it answered a payload. */
  readonly baked: number;
  /** Tiles still wanted after this frame's budget: the caller asks for another frame while any are. */
  readonly pending: number;
  /** Eligible bakes left unfinished or deferred by the frame budget. */
  readonly bakePending: number;
  /** A tile, or the whole view's level, is still fading in: the caller asks for another frame. */
  readonly fading: boolean;
  /** Stale tiles drawn on screen this frame. */
  readonly stale: readonly K[];
}

/** How much a frame may bake: at least one tile whenever any is wanted, however short `ms` is, unless `tiles` is 0. */
export interface TileBudget {
  /** Milliseconds of `clock` to spend. */
  readonly ms: number;
  /** The most tiles, which caps the GPU work the clock cannot see. At 0 the frame bakes nothing. */
  readonly tiles: number;
  readonly clock: () => number;
}

/** A pyramid's scheme and cache bounds, its deepest level, fade time and floor. */
export interface TilePyramidOptions<K, V, P> extends TileCacheOptions<P> {
  scheme: TileScheme<K, V>;
  /** The tiles always held, never evicted, so something can always stand in: the content at a level
   *  where it fits a few tiles a side. */
  floor(): readonly K[];
  /** Past this level the content draws live, as it does at a level that is not finite. */
  maxLevel?: number;
  /** Fade a tile in over its stand-in for this long, and the whole view from one level to the next once the next
   *  level's tiles are in. At 0 nothing fades, and a tile shows as soon as it is held. Default 160. */
  fadeMs?: number;
  /** Levels searched above a missing tile for a stand-in. Default 8. */
  standInLevels?: number;
  /** Levels searched below it. Default 2. */
  finerLevels?: number;
  /** Bytes one tile takes, which decides when the screen alone would break the byte bound. */
  bytesPerTile?: number;
}

/** A tile pyramid: a {@link TileCache} and the frames planned over it. */
export class TilePyramid<K, V, P> {
  readonly cache: TileCache<K, P>;
  private frameNo = 0;
  /** The level the view's scale chose last frame, before any byte bound coarsened it: the scheme's
   *  hysteresis reads this, so a level the bound forced is never held as the scale's own. */
  private level: number | undefined;
  /** The working set of the last frame drawn in tiles, which bounds the count while the content draws live. */
  private workingSet = 0;
  private readonly levelFade = new LevelFade();
  private readonly bakes = new BakeLedger<K>();

  constructor(private readonly opts: TilePyramidOptions<K, V, P>) {
    this.cache = new TileCache(opts.scheme as TileScheme<K, unknown>, opts);
  }

  get frame(): number {
    return this.frameNo;
  }

  /** Mark held tiles meeting `box` stale. */
  dirty(box: TileBox, padTexels = 1): number {
    this.bakes.edit(this.frameNo, (k) => tileMeets(this.opts.scheme as TileScheme<K, unknown>, k, box, padTexels));
    return this.cache.dirty(box, this.frameNo, padTexels);
  }

  dirtyAll(): void {
    this.bakes.edit(this.frameNo);
    this.cache.dirtyAll(this.frameNo);
  }

  /** The bake of `key` out now was thrown away: nothing of it will arrive, and its next bake starts over
   *  from content after every edit so far, whatever edit met the bake thrown away. A baker that cancels a
   *  bake calls this: the pyramid keeps a record of every bake out, with the edits that met it, until it
   *  arrives or is restarted. */
  restartBake(key: K): void {
    this.bakes.restart(this.opts.scheme.idOf(key));
  }

  /** Plan and run one frame under `view`: bake what the budget allows with `bake`, and answer what to draw.
   *  `bake` answers a payload, or null for a bake still out that a later frame polls again; a `bake` that throws
   *  has started nothing, and the throw ends the frame. */
  run(view: V, now: number, bake: (key: K) => P | null, budget: TileBudget): TileFrame<K, P> {
    const { scheme } = this.opts;
    const frame = ++this.frameNo;
    let level = scheme.levelFor(view, this.level);
    this.level = level;
    const floor = this.opts.floor();
    this.cache.pinFloor(floor.map((k) => scheme.idOf(k)));
    if (!Number.isFinite(level) || level > (this.opts.maxLevel ?? Infinity)) {
      this.levelFade.reset();
      this.cache.trim(frame, this.workingSet);
      return { level, draws: [], live: true, baked: 0, pending: 0, bakePending: 0, fading: false, stale: [] };
    }
    const per = this.opts.bytesPerTile;
    const chosen = levelUnderBytes(scheme, view, level, floor, per, this.cache.maxBytes);
    const wanted = chosen.wanted;
    level = chosen.level;
    const { onScreen, ring } = inBakeOrder(wanted);
    const n = onScreen.length;

    const upTo = this.opts.standInLevels ?? 8, downTo = this.opts.finerLevels ?? 2;

    // Room the byte bound leaves past the screen, its stand-ins and the floor, and past what is held
    // and what the screen and floor still need: tiles baked past it would be evicted before they were
    // used, and baked again. Held tiles nothing uses now or used last frame count as room, since the
    // trim ending this frame evicts them ahead of a prefetch. Without `bytesPerTile`, a held tile's
    // mean size stands in for it.
    const max = this.cache.maxBytes;
    // A screen tile that is a floor tile is one payload, as `levelUnderBytes` counts it.
    const shared = per === undefined ? 0 : sharedWithFloor(scheme, wanted, new Set(floor.map((k) => scheme.idOf(k))));
    const reserved = per === undefined || per === 0 ? Infinity : Math.max(0, Math.floor(max / per) - (2 * n + floor.length - shared));
    const reclaimAt = (f: number) => (!Number.isFinite(max) ? 0 : reclaimableBytes({
      scheme: scheme as TileScheme<K, unknown>, tiles: this.cache.tiles(), isFloor: (id) => this.cache.isFloor(id),
      onScreen, ring, frame: f, upTo, downTo,
    }));
    const reclaim = reclaimAt(frame);
    const { order, must, planned, refused } = this.bakeOrder(floor, onScreen, ring, level, view, frame, (missing) => this.room(reserved, reclaim, missing));
    // A cold cache has no size to price room by: a prefetch stops once the next tile would pass the bound.
    const full = () => {
      const c = this.cache.count;
      return Number.isFinite(max) && c > 0 && this.cache.bytes - reclaim + (per ?? this.cache.bytes / c) > max;
    };
    const { baked, unanswered, prefetched, next } = this.bakeWithin(budget, order, must, full, refused, bake, frame, now);
    // Read from the cache after the bakes, so a tile a bake's own code edited or removed counts, and before the trim,
    // so a prefetch it evicts for the bound does not.
    let later: ReadonlySet<string> = new Set(refused.map((k) => scheme.idOf(k)));
    let stillWanted = this.stillWanted(planned, later, unanswered);

    const fadeMs = this.opts.fadeMs ?? 160;
    const shows = this.levelFade.step({
      level, now, fadeMs, onScreen: fadeMs > 0 ? onScreen.map((k) => scheme.idOf(k)) : [],
      held: (id) => this.cache.get(id) !== undefined,
      reaches: (z) => z - level <= downTo && level - z <= upTo,
    });
    const floorLevel = Math.min(...floor.map((k) => scheme.levelOf(k)));
    const input = {
      scheme: scheme as TileScheme<K, unknown>, cache: this.cache, onScreen, level, shows, frame, now, fadeMs, upTo, downTo, floorLevel,
    };
    let picture = pictureOf(input);
    // The tiles of the level the view is leaving are in use too. Left out, they would push those held for the next pan
    // or zoom past the count bound, to be baked again.
    const fadingFrom = shows.from === level ? 0 : new Set(picture.draws.filter((d) => scheme.levelOf(d.tile.key) !== level).map((d) => d.tile.id)).size;
    this.workingSet = onScreen.length + ring.length + floor.length + fadingFrom;
    // Trim never evicts a tile drawn this frame, but a release it runs may change what is held: the picture and what is
    // still wanted are then read again from the cache, with no bake, release or fade step.
    if (this.cache.trim(frame, this.workingSet)) {
      picture = pictureOf(input);
      later = this.missingPrefetches(planned, floor.length + n, unanswered);
      stillWanted = this.stillWanted(planned, later, unanswered);
    } else if (prefetched.some((id) => this.cache.get(id) === undefined)) {
      // The bound has no room for a prefetch just baked, so it has none for more, whatever their mean size says.
      later = new Set();
    }
    const { draws, fading, stale } = picture;
    // A prefetch left out for room still counts where the next frame will have room for it: tiles drawn last frame
    // become reclaimable then, and nothing else would ask for that frame.
    const missingNow = [...floor, ...onScreen].filter((k) => this.cache.get(scheme.idOf(k)) === undefined).length;
    const laterMissing = [...later].filter((id) => this.cache.get(id) === undefined).length;
    const fitsNext = laterMissing === 0 ? 0 : Math.min(laterMissing, this.room(reserved, reclaimAt(frame + 1), missingNow));
    let bakePending = unanswered.size;
    for (let i = next; i < order.length; i++) {
      const key = order[i]!;
      const id = scheme.idOf(key);
      const need = this.needs(key, frame);
      if (!later.has(id) && !unanswered.has(id) && (need === 'missing' || need === 'stale')) bakePending++;
    }
    return { level, draws, live: false, baked, pending: stillWanted + fitsNext, bakePending, fading, stale };
  }

  /** Free every tile. */
  clear(): void {
    this.bakes.clear(this.frameNo);
    this.level = undefined;
    this.workingSet = 0;
    this.levelFade.reset();
    this.cache.clear();
  }

  /** Bake `order` as far as `budget` goes, those from `must` on only while the cache is not `full`: a missing one it
   *  leaves out for that joins `refused`. Answers how many it asked for, the ids of those that answered null, and
   *  those of the missing ones past `must` it baked. */
  private bakeWithin(
    budget: TileBudget, order: readonly K[], must: number, full: () => boolean, refused: K[], bake: (key: K) => P | null,
    frame: number, now: number,
  ): { baked: number; unanswered: Set<string>; prefetched: string[]; next: number } {
    const unanswered = new Set<string>();
    const prefetched: string[] = [];
    let baked = 0;
    const start = budget.clock();
    let next = 0;
    for (; next < order.length; next++) {
      if (baked >= budget.tiles || (baked > 0 && budget.clock() - start >= budget.ms)) break;
      const key = order[next]!;
      const id = this.opts.scheme.idOf(key);
      // An earlier bake's own code may have edited this tile, or put a fresh one, since the order was made.
      const need = this.needs(key, frame);
      if (need === null || need === 'waiting') continue;
      if (next >= must && need === 'missing' && full()) {
        refused.push(key);
        continue;
      }
      const made = this.bakes.ask(id, key);
      let payload: P | null;
      try {
        payload = bake(key);
      } catch (error) {
        // A bake that throws started nothing; a bake already out from an earlier null answer may still arrive.
        if (made) this.bakes.restart(id);
        throw error;
      }
      baked++;
      if (payload === null) {
        unanswered.add(id);
        continue;
      }
      if (next >= must && need === 'missing') prefetched.push(id);
      this.arrive(key, payload, frame, now);
    }
    return { baked, unanswered, prefetched, next };
  }

  /** Hold a baked payload, stale if an edit met the tile while its bake was out. The tile is installed stale, so
   *  nothing about it is left to decide once the replaced payload's release has run. */
  private arrive(key: K, payload: P, frame: number, now: number): void {
    this.cache.put(key, payload, frame, now, this.bakes.arrived(this.opts.scheme.idOf(key)));
  }

  private needs(key: K, frame: number): 'missing' | 'stale' | 'waiting' | null {
    const t = this.cache.get(this.opts.scheme.idOf(key));
    if (t === undefined) return 'missing';
    if (!t.stale) return null;
    // A stale tile rebakes once its damage has held still for a frame.
    return t.dirtiedAt < frame - 1 ? 'stale' : 'waiting';
  }

  /** How many missing tiles past `missing` of the screen's and floor's the byte bound has room for, under
   *  `reserved`, counting `reclaim` bytes of held tiles as free. */
  private room(reserved: number, reclaim: number, missing: number): number {
    const max = this.cache.maxBytes, per = this.opts.bytesPerTile;
    const size = per ?? (this.cache.count > 0 ? this.cache.bytes / this.cache.count : undefined);
    // Tiles of no size take no room.
    if (size === undefined || size === 0 || !Number.isFinite(max)) return reserved;
    return Math.min(reserved, Math.max(0, Math.floor((max - this.cache.bytes + reclaim) / size) - missing));
  }

  /** How many of `planned` are missing or stale now, or have a bake that answered null, each tile once, but for those
   *  in `later`, prefetches that wait for room. */
  private stillWanted(planned: readonly K[], later: ReadonlySet<string>, unanswered: ReadonlySet<string>): number {
    const counted = new Set(unanswered);
    for (const k of planned) {
      const id = this.opts.scheme.idOf(k);
      if (later.has(id)) continue;
      const t = this.cache.get(id);
      if (t === undefined || t.stale) counted.add(id);
    }
    return counted.size;
  }

  /** The ids of the tiles of `planned` missing now, past the first `must` (the floor's and the screen's), but for those
   *  whose bake is out. */
  private missingPrefetches(planned: readonly K[], must: number, unanswered: ReadonlySet<string>): Set<string> {
    const ids = planned.map((k) => this.opts.scheme.idOf(k));
    const needed = new Set(ids.slice(0, must));
    return new Set(ids.slice(must).filter((id) => !needed.has(id) && !unanswered.has(id) && this.cache.get(id) === undefined));
  }

  /** Floor, then what is missing on screen, then what is stale there, then what of the level above and
   *  the ring needs a bake, up to `room` of it missing. Answers too every tile it weighed, and the missing ones of the
   *  level above and the ring it left out for room. */
  private bakeOrder(
    floor: readonly K[], onScreen: readonly K[], ring: readonly K[], level: number, view: V, frame: number,
    room: (missing: number) => number,
  ): { order: K[]; must: number; planned: K[]; refused: K[] } {
    const { scheme } = this.opts;
    const seen = new Set<string>();
    const out: K[] = [];
    const refused: K[] = [];
    let missing = 0;
    const take = (k: K, want: 'missing' | 'stale' | 'either') => {
      const id = scheme.idOf(k);
      if (seen.has(id)) return;
      const need = this.needs(k, frame);
      if (need === null || (want !== 'either' && (need === 'missing') !== (want === 'missing'))) return;
      seen.add(id);
      if (need === 'missing') missing++;
      // A stale tile waiting out its hold is still wanted, and joins the order a later frame.
      if (need !== 'waiting') out.push(k);
    };
    for (const k of floor) take(k, 'either');
    for (const k of onScreen) take(k, 'missing');
    for (const k of onScreen) take(k, 'stale');
    // A scheme with a top has no level above it to prefetch.
    const above = onScreen.some((k) => scheme.parentOf(k) === null) ? null : wantedOrNull(scheme, view, level - 1, false);
    const extra = [...inBakeOrder(above ?? []).onScreen, ...ring];
    const must = out.length;
    // Only a missing tile takes room: a stale one rebakes in the place it holds.
    const left = room(missing);
    const before = missing;
    for (const k of extra) {
      const roomy = missing - before < left;
      if (!roomy && !seen.has(scheme.idOf(k)) && this.needs(k, frame) === 'missing') refused.push(k);
      take(k, roomy ? 'either' : 'stale');
      // Kept ahead of tiles nothing wants now: evicted, it would only be baked again.
      const held = this.cache.get(scheme.idOf(k));
      if (held !== undefined) held.drawnAt = Math.max(held.drawnAt, frame - 1);
    }
    return { order: out, must, planned: [...floor, ...onScreen, ...extra], refused };
  }
}
