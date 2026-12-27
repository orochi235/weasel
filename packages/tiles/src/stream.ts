/**
 * Tiles loaded rather than baked: each wanted tile of one level is loaded asynchronously, the
 * nearest first, with a cap on how many load at once; a load the view no longer wants is aborted;
 * and tiles held past the bound are released, the longest unwanted first.
 */
import { coarsenUntil, inBakeOrder, shownOrNull, wantedOrNull } from './pyramidLevel';
import type { TileScheme, WantedTile } from './scheme';

/** How a stream loads and frees a tile's payload. */
export interface TileStreamOptions<K, V, P> {
  scheme: TileScheme<K, V>;
  /** The level tiles are loaded at, unless a view would want more than `maxHeld` there: then the finest
   *  coarser level where it wants no more. */
  level: number;
  load(key: K, signal: AbortSignal): Promise<P>;
  /** Free a payload the stream let go of. */
  release(key: K, payload: P): void;
  /** Loads at once. Default 4. */
  maxConcurrent?: number;
  /** Tiles held at once; never fewer than the view wants. Default 256. */
  maxHeld?: number;
  /** A load that fails is reported here, and asked for again on a later update; until then it counts as `waiting`. */
  onError?(key: K, error: unknown): void;
  /** The counts changed, and have settled: at the end of each `update`, after a load lands, fails or is released,
   *  and on `dispose`. Read `count`, `inFlight` and `waiting` here; calling `update` from it recurses. */
  onChange?(): void;
}

interface Held<K, P> { key: K; payload: P; wantedAt: number }
interface Loading<K> { key: K; abort: AbortController }

/** Tiles loaded around a moving view. */
export class TileStream<K, V, P> {
  private readonly held = new Map<string, Held<K, P>>();
  private readonly loading = new Map<string, Loading<K>>();
  private queue: K[] = [];
  private wanted: readonly K[] = [];
  /** Each wanted key's place in `wanted`. */
  private wantedIds = new Map<string, number>();
  private update_ = 0;
  private disposed = false;

  constructor(private readonly opts: TileStreamOptions<K, V, P>) {}

  /** Tiles held now. */
  get count(): number {
    return this.held.size;
  }

  /** Loads under way. */
  get inFlight(): number {
    return this.loading.size;
  }

  /** Tiles wanted and neither held nor loading. A tile whose load failed counts until a later update asks for it
   *  again. */
  get waiting(): number {
    let n = 0;
    for (const id of this.wantedIds.keys()) if (!this.held.has(id) && !this.loading.has(id)) n++;
    return n;
  }

  /** The payload held for `key`, if any. */
  payloadOf(key: K): P | undefined {
    return this.held.get(this.opts.scheme.idOf(key))?.payload;
  }

  /**
   * Want what `view` shows and its ring, then what `ahead` shows (where a fling will land), in that
   * order; abort loads of anything no longer wanted; start loads up to the cap; and release held
   * tiles past the bound, the longest unwanted first.
   */
  update(view: V, ahead?: V): void {
    if (this.disposed) return;
    const { scheme } = this.opts;
    const n = ++this.update_;
    const wanted: K[] = [];
    const seen = new Map<string, number>();
    const want = (k: K) => {
      const id = scheme.idOf(k);
      if (seen.has(id)) return;
      seen.set(id, wanted.length);
      wanted.push(k);
    };
    const { onScreen, ring } = inBakeOrder(this.wantedAt(view, true));
    for (const k of onScreen) want(k);
    for (const k of ring) want(k);
    // Where a fling lands is wanted for what it shows, not for the ring around it.
    if (ahead !== undefined) for (const k of inBakeOrder(this.wantedAt(ahead, false)).onScreen) want(k);
    for (const k of wanted) {
      const h = this.held.get(scheme.idOf(k));
      if (h) h.wantedAt = n;
    }
    // The view is installed before any caller code runs, so an update from an abort listener replaces it.
    this.wanted = wanted;
    this.wantedIds = seen;
    this.queue = wanted.filter((k) => {
      const id = scheme.idOf(k);
      return !this.held.has(id) && !this.loading.has(id);
    });
    // An aborted load still counts against the cap until it settles: the source is still busy with it.
    for (const [id, l] of [...this.loading]) {
      if (this.disposed || this.update_ !== n) break;
      if (!seen.has(id)) l.abort.abort();
    }
    // An abort listener, a load or a release may dispose the stream, or update it to a newer view, which has
    // done the rest and said so.
    const gone = () => this.disposed || this.update_ !== n;
    if (gone()) return;
    this.pump();
    if (gone()) return;
    // The counts changed whether or not a release threw.
    try {
      this.trim();
    } finally {
      if (!gone()) this.opts.onChange?.();
    }
  }

  /** What `view` wants at the stream's level, or at the finest coarser one where it wants no more than
   *  `maxHeld`: zoomed far out, or far from the origin, a fixed level would want more keys than can be
   *  held, or keys it cannot name. Without `ring`, its ring is left out of what is counted and listed. */
  private wantedAt(view: V, ring: boolean): readonly WantedTile<K>[] {
    const { scheme, level } = this.opts;
    const cap = this.opts.maxHeld ?? 256;
    const under = (n: number) => n <= cap;
    const fits = scheme.levelFor(view, undefined);
    let z = Number.isFinite(fits) ? Math.min(level, fits) : level;
    // Counting what is on screen first, where the scheme can, keeps a far zoom-out from listing a huge level.
    if (scheme.shownCount) z = coarsenUntil(z, shownOrNull(scheme, view, z) ?? 0, (l) => shownOrNull(scheme, view, l), under);
    const z0 = z;
    // The first level is listed outright, so a scheme that cannot serve it says why.
    const listAt = (l: number): readonly WantedTile<K>[] | null => {
      const ws = l === z0 ? scheme.wanted(view, l) : wantedOrNull(scheme, view, l);
      return ws === null || ring ? ws : ws.filter((w) => !w.ring);
    };
    const listed = new Map([[z, listAt(z)!]]);
    const count = (l: number): number | null => {
      const ws = listed.get(l) ?? listAt(l);
      if (ws !== null) listed.set(l, ws);
      return ws?.length ?? null;
    };
    z = coarsenUntil(z, listed.get(z)!.length, count, under);
    let wanted = listed.get(z)!;
    // Back toward the stream's level, to the finest that fits. A ring's count can rise and fall between levels, so a
    // level that does not fit is passed over; what is on screen never falls going finer, since every tile on screen
    // holds one, so the walk ends once that alone is past the cap, and never lists a level much past it.
    for (let f = z + 1; f <= level; f++) {
      const finer = listed.get(f) ?? listAt(f);
      if (finer === null) break;
      let shown = 0;
      for (const w of finer) if (!w.ring) shown++;
      if (shown > cap) break;
      if (finer.length <= cap) {
        z = f;
        wanted = finer;
      }
    }
    return wanted;
  }

  /** Release every tile and abort every load. Once disposed, a further call does nothing. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const l of this.loading.values()) l.abort.abort();
    this.loading.clear();
    this.queue = [];
    this.wanted = [];
    this.wantedIds = new Map();
    const held = [...this.held.values()];
    this.held.clear();
    let failed: { error: unknown } | undefined;
    for (const h of held) {
      try { this.opts.release(h.key, h.payload); }
      catch (error) { failed ??= { error }; }
    }
    try { this.opts.onChange?.(); }
    catch (error) { failed ??= { error }; }
    if (failed) throw failed.error;
  }

  private pump(): void {
    const cap = this.opts.maxConcurrent ?? 4;
    while (this.loading.size < cap && this.queue.length > 0) {
      const key = this.queue.shift()!;
      const id = this.opts.scheme.idOf(key);
      const abort = new AbortController();
      this.loading.set(id, { key, abort });
      // Off the in-flight map before any caller code runs, so an update made from it can queue the key again.
      const settle = () => {
        if (this.loading.get(id)?.abort === abort) this.loading.delete(id);
      };
      const done = () => {
        // Wanted again while its aborted load was settling: the update that wanted it skipped it.
        if (abort.signal.aborted && !this.disposed && this.wantedIds.has(id) && !this.held.has(id)
          && !this.loading.has(id) && !this.queue.some((k) => this.opts.scheme.idOf(k) === id)) this.requeue(key, id);
        this.pump();
        // A load settling after dispose changes nothing a reader sees: dispose already said so.
        if (!this.disposed) this.opts.onChange?.();
      };
      let loaded: Promise<P>;
      try {
        loaded = this.opts.load(key, abort.signal);
      } catch (error) {
        loaded = Promise.reject(error);
      }
      loaded.then((payload) => {
        settle();
        try {
          if (this.disposed || (abort.signal.aborted && !this.wantedIds.has(id))) {
            this.opts.release(key, payload);
          } else {
            this.held.set(id, { key, payload, wantedAt: this.update_ });
            this.trim();
          }
        } finally {
          done();
        }
      }, (error: unknown) => {
        settle();
        try {
          if (!abort.signal.aborted) this.opts.onError?.(key, error);
        } finally {
          done();
        }
      });
    }
  }

  /** Queue `key` again in its place in the current view's order, behind anything wanted ahead of it. */
  private requeue(key: K, id: string): void {
    const { scheme } = this.opts;
    const at = this.wantedIds.get(id)!;
    const i = this.queue.findIndex((k) => this.wantedIds.get(scheme.idOf(k))! > at);
    this.queue.splice(i < 0 ? this.queue.length : i, 0, key);
  }

  /** Release held tiles past the bound, the longest unwanted first. A release may update the stream, so
   *  each step reads the bound and the entry afresh, and skips one a nested update already let go of. A release
   *  that throws stops nothing: the rest are released, and the first error is rethrown once the bound is met. */
  private trim(): void {
    const bound = () => Math.max(this.opts.maxHeld ?? 256, this.wanted.length);
    if (this.held.size <= bound()) return;
    const order = [...this.held.entries()].sort((a, b) => a[1].wantedAt - b[1].wantedAt);
    let failed: { error: unknown } | undefined;
    for (const [id, h] of order) {
      if (this.held.size <= bound()) break;
      if (this.held.get(id) !== h) continue;
      if (h.wantedAt === this.update_) break;
      this.held.delete(id);
      try { this.opts.release(h.key, h.payload); }
      catch (error) { failed ??= { error }; }
    }
    if (failed) throw failed.error;
  }
}
