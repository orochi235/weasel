/**
 * One frame of a tile pyramid: which level the view wants, what to draw for each tile on screen
 * (the tile, or a coarser one held above it and any finer ones held below), and which tiles to bake
 * in what order under a budget. The payload and how it is baked are the caller's.
 */
import { BakeLedger } from './bakeLedger';
import { DEFAULT_MIN_TILE_COUNT, TileCache, tileMeets, type HeldTile, type TileCacheOptions } from './cache';
import { levelUnderBytes, wantedOrNull } from './pyramidLevel';
import { pathsToHeld } from './pyramidFiner';
import type { TileBox, TileScheme } from './scheme';

/** One quad of a frame: draw `tile`'s payload over `at`'s bounds, sampling `source` of it, at `alpha`. */
export interface TileDraw<K, P> {
  /** The spot on screen it fills. */
  readonly at: K;
  readonly tile: HeldTile<K, P>;
  /** The part of the payload to sample, `[min…, max…]` as fractions of the tile's own extent. */
  readonly source: Float64Array;
  readonly alpha: number;
}

/** What a frame of the pyramid came to. */
export interface TileFrame<K, P> {
  readonly level: number;
  /** Coarse to fine: draw in order, each over the last. */
  readonly draws: readonly TileDraw<K, P>[];
  /** The view is past `maxLevel`: draw the content live instead. */
  readonly live: boolean;
  /** Bakes asked for, each counted against the budget's `tiles` whether or not it answered a payload. */
  readonly baked: number;
  /** Tiles still wanted after this frame's budget: the caller asks for another frame while any are. */
  readonly pending: number;
  /** A tile is still fading in: the caller asks for another frame. */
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
  /** Fade a tile in over its stand-in for this long. Default 160. */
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
  private level: number | undefined;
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
   *  from content after every edit so far, whatever edit met the bake thrown away. */
  restartBake(key: K): void {
    this.bakes.restart(this.opts.scheme.idOf(key));
  }

  /** Plan and run one frame under `view`: bake what the budget allows with `bake`, and answer what to draw. */
  run(view: V, now: number, bake: (key: K) => P | null, budget: TileBudget): TileFrame<K, P> {
    const { scheme } = this.opts;
    const frame = ++this.frameNo;
    let level = scheme.levelFor(view, this.level);
    const maxLevel = this.opts.maxLevel ?? Infinity;
    if (!Number.isFinite(level) || level > maxLevel) {
      this.level = level;
      return { level, draws: [], live: true, baked: 0, pending: 0, fading: false, stale: [] };
    }
    const floor = this.opts.floor();
    const per = this.opts.bytesPerTile;
    const chosen = levelUnderBytes(scheme, view, level, floor.length, per, this.cache.maxBytes);
    const wanted = chosen.wanted;
    level = chosen.level;
    this.level = level;
    const onScreen = wanted.filter((w) => !w.ring).map((w) => w.key);
    const n = onScreen.length;
    const ring = wanted.filter((w) => w.ring).map((w) => w.key);
    this.cache.pinFloor(floor.map((k) => scheme.idOf(k)));

    // Room the byte bound leaves past the screen, its stand-ins and the floor, and past what is held
    // and what the screen and floor still need: tiles baked past it would be evicted before they were
    // used, and baked again. Without `bytesPerTile`, a held tile's mean size stands in for it.
    const max = this.cache.maxBytes;
    const reserved = per === undefined ? Infinity : Math.max(0, Math.floor(max / per) - (2 * n + floor.length));
    const size = per ?? (this.cache.count > 0 ? this.cache.bytes / this.cache.count : undefined);
    const room = (missing: number): number => (size === undefined || !Number.isFinite(max)
      ? reserved
      : Math.min(reserved, Math.max(0, Math.floor((max - this.cache.bytes) / size) - missing)));
    const { order, must, waiting } = this.bakeOrder(floor, onScreen, ring, level, view, frame, room);
    // A cold cache has no size to price room by: a prefetch stops once the next tile would pass the bound.
    const full = () => {
      const c = this.cache.count;
      return Number.isFinite(max) && c > 0 && this.cache.bytes + (per ?? this.cache.bytes / c) > max;
    };
    let baked = 0, unfinished = 0, skipped = 0;
    const start = budget.clock();
    for (let i = 0; i < order.length; i++) {
      if (baked >= budget.tiles || (baked > 0 && budget.clock() - start >= budget.ms)) break;
      const key = order[i]!;
      if (i >= must && full() && this.cache.get(scheme.idOf(key)) === undefined) {
        skipped++;
        continue;
      }
      this.bakes.ask(scheme.idOf(key), key, frame);
      const payload = bake(key);
      baked++;
      if (payload === null) unfinished++;
      else if (this.arrive(key, payload, frame, now)) unfinished++;
    }
    const pending = order.length - baked - skipped + unfinished + waiting;

    const floorLevel = Math.min(...floor.map((k) => scheme.levelOf(k)));
    const { draws, fading, stale } = this.drawsFor(onScreen, level, frame, now, floorLevel);
    const workingSet = onScreen.length + ring.length + floor.length;
    this.cache.trim(frame, workingSet);
    this.bakes.trim(Math.max(2 * workingSet, this.opts.minCount ?? DEFAULT_MIN_TILE_COUNT));
    return { level, draws, live: false, baked, pending, fading, stale };
  }

  /** Free every tile. */
  clear(): void {
    this.bakes.clear(this.frameNo);
    this.level = undefined;
    this.cache.clear();
  }

  /** Hold a baked payload, stale if an edit met the tile while its bake was out; answers whether it was. */
  private arrive(key: K, payload: P, frame: number, now: number): boolean {
    const tile = this.cache.put(key, payload, frame, now);
    const dirtiedAt = this.bakes.arrived(tile.id);
    if (dirtiedAt < 0) return false;
    tile.stale = true;
    tile.dirtiedAt = dirtiedAt;
    return true;
  }

  private needs(key: K, frame: number): 'missing' | 'stale' | 'waiting' | null {
    const t = this.cache.get(this.opts.scheme.idOf(key));
    if (t === undefined) return 'missing';
    if (!t.stale) return null;
    // A stale tile rebakes once its damage has held still for a frame.
    return t.dirtiedAt < frame - 1 ? 'stale' : 'waiting';
  }

  /** Floor, then what is missing on screen, then what is stale there, then what of the level above and
   *  the ring needs a bake, up to `room` of it missing; and how many stale tiles wait out their hold before they can join it. */
  private bakeOrder(
    floor: readonly K[], onScreen: readonly K[], ring: readonly K[], level: number, view: V, frame: number,
    room: (missing: number) => number,
  ): { order: K[]; must: number; waiting: number } {
    const { scheme } = this.opts;
    const seen = new Set<string>();
    const out: K[] = [];
    let waiting = 0, missing = 0;
    const take = (k: K, want: 'missing' | 'stale' | 'either') => {
      const id = scheme.idOf(k);
      if (seen.has(id)) return;
      const need = this.needs(k, frame);
      if (need === null || (want !== 'either' && (need === 'missing') !== (want === 'missing'))) return;
      seen.add(id);
      if (need === 'missing') missing++;
      if (need === 'waiting') waiting++;
      else out.push(k);
    };
    for (const k of floor) take(k, 'either');
    for (const k of onScreen) take(k, 'missing');
    for (const k of onScreen) take(k, 'stale');
    // A scheme with a top has no level above it to prefetch.
    const above = onScreen.some((k) => scheme.parentOf(k) === null) ? null : wantedOrNull(scheme, view, level - 1);
    const extra = [...(above ?? []).filter((w) => !w.ring).map((w) => w.key), ...ring];
    const must = out.length;
    // Only a missing tile takes room: a stale one rebakes in the place it holds.
    const left = room(missing);
    const before = missing;
    for (const k of extra) take(k, missing - before < left ? 'either' : 'stale');
    return { order: out, must, waiting };
  }

  private drawsFor(onScreen: readonly K[], level: number, frame: number, now: number, floorLevel: number) {
    const { scheme } = this.opts;
    const fadeMs = this.opts.fadeMs ?? 160;
    // No search goes past the levels held, so an `Infinity` of either option ends.
    let coarsest = Infinity, finest = -Infinity;
    for (const t of this.cache.tiles()) {
      const l = scheme.levelOf(t.key);
      if (l < coarsest) coarsest = l;
      if (l > finest) finest = l;
    }
    const upTo = this.opts.standInLevels ?? 8;
    const downTo = this.opts.finerLevels ?? 2;
    const coarse: TileDraw<K, P>[] = [];
    const fine: TileDraw<K, P>[][] = [];
    const own: TileDraw<K, P>[] = [];
    const stale: K[] = [];
    const listed = new Set<string>();
    let fading = false;
    const whole = (): Float64Array => new Float64Array(2 * scheme.dim).fill(1, scheme.dim);
    const mark = (t: HeldTile<K, P>) => {
      if (t.stale && !listed.has(t.id)) {
        listed.add(t.id);
        stale.push(t.key);
      }
      t.drawnAt = frame;
    };
    const fadeOf = (t: HeldTile<K, P>): number => (fadeMs > 0 ? Math.min(1, Math.max(0, (now - t.bornAt) / fadeMs)) : 1);
    let paths: Set<string> | undefined;
    for (const at of onScreen) {
      const up = Math.max(0, Math.min(upTo, scheme.levelOf(at) - coarsest));
      const down = Math.max(0, Math.min(downTo, finest - scheme.levelOf(at)));
      const t = this.cache.get(scheme.idOf(at));
      const alpha = t === undefined ? 0 : fadeOf(t);
      if (t !== undefined && alpha >= 1) {
        mark(t);
        own.push({ at, tile: t, source: whole(), alpha: 1 });
        continue;
      }
      // Missing, or fading in: something coarser underneath, and what is finer over that.
      const chain: TileDraw<K, P>[] = [];
      for (let from = at, left = up; ;) {
        const anc = this.ancestorHeld(from, left, floorLevel);
        if (anc === null) break;
        mark(anc);
        const a = fadeOf(anc);
        chain.push({ at, tile: anc, source: subRect(scheme, anc.key, at), alpha: a });
        if (a >= 1) break;
        fading = true;
        left -= scheme.levelOf(from) - scheme.levelOf(anc.key);
        from = anc.key;
      }
      coarse.push(...chain.reverse());
      paths ??= pathsToHeld(scheme as TileScheme<K, unknown>, this.cache.tiles(), (id) => this.cache.isFloor(id), level, downTo);
      this.finerHeld(at, down, 1, paths, (child, depth) => {
        mark(child);
        const a = fadeOf(child);
        if (a < 1) fading = true;
        const row = fine[depth] ?? [];
        fine[depth] = row;
        row.push({ at: child.key, tile: child, source: whole(), alpha: a });
        return a;
      });
      if (t !== undefined) {
        mark(t);
        fading = true;
        own.push({ at, tile: t, source: whole(), alpha });
      }
    }
    return { draws: [...coarse, ...fine.flat(), ...own], fading, stale };
  }

  /** The nearest held tile within `levels` above `key`, or past them the floor tile holding it. */
  private ancestorHeld(key: K, levels: number, floorLevel: number): HeldTile<K, P> | null {
    const { scheme } = this.opts;
    let k: K | null = key;
    for (let i = 0; ; i++) {
      k = scheme.parentOf(k);
      if (k === null || (i >= levels && !(scheme.levelOf(k) >= floorLevel))) return null;
      const t = this.cache.get(scheme.idOf(k));
      if (t !== undefined && (i < levels || this.cache.isFloor(t.id))) return t;
    }
  }

  /** The held tiles within `levels` below `key`, or past them the floor tiles under it, and below any of them still
   *  fading in what it leaves showing through; descending only along `paths`. `visit` answers a tile's alpha. */
  private finerHeld(
    key: K, levels: number, depth: number, paths: ReadonlySet<string>,
    visit: (t: HeldTile<K, P>, depth: number) => number,
  ): void {
    const { scheme } = this.opts;
    if (!paths.has(scheme.idOf(key))) return;
    const past = levels <= 0;
    for (const c of scheme.childrenOf(key)) {
      const t = this.cache.get(scheme.idOf(c));
      if (t !== undefined && (!past || this.cache.isFloor(t.id)) && visit(t, depth) >= 1) continue;
      this.finerHeld(c, levels - 1, depth + 1, paths, visit);
    }
  }
}

/** Where `inner`'s extent lies in `outer`'s, as fractions of `outer`'s: `[min…, max…]`. */
export function subRect<K>(scheme: TileScheme<K, unknown>, outer: K, inner: K): Float64Array {
  const a = scheme.boundsOf(outer), b = scheme.boundsOf(inner);
  const d = scheme.dim, out = new Float64Array(2 * d);
  for (let i = 0; i < d; i++) {
    const span = a[d + i]! - a[i]!;
    out[i] = (b[i]! - a[i]!) / span;
    out[d + i] = (b[d + i]! - a[i]!) / span;
  }
  return out;
}
