/**
 * What to draw for the spots on screen: for each, the tile of the level shown, or what stands in for it,
 * as quads whose shares of any point add up to one, so that translucent content fades without showing twice.
 */
import type { HeldTile, TileCache } from './cache';
import type { LevelMix } from './levelFade';
import { pathsToHeld } from './pyramidFiner';
import type { TileDraw } from './pyramid';
import type { TileScheme } from './scheme';

/** A share this close to whole is whole. */
const EPSILON = 1e-6;

/** What a frame's picture is drawn from. */
export interface PictureInput<K, P> {
  readonly scheme: TileScheme<K, unknown>;
  readonly cache: TileCache<K, P>;
  /** The tiles on screen at `level`, the level the view wants. */
  readonly onScreen: readonly K[];
  readonly level: number;
  readonly shows: LevelMix;
  readonly frame: number;
  readonly now: number;
  readonly fadeMs: number;
  /** Levels searched above a missing tile, and below it. */
  readonly upTo: number;
  readonly downTo: number;
  /** The coarsest level of the floor. */
  readonly floorLevel: number;
}

/** A frame's draws, whether any share is still moving, and the stale tiles drawn. */
export interface Picture<K, P> {
  readonly draws: readonly TileDraw<K, P>[];
  readonly fading: boolean;
  readonly stale: readonly K[];
}

/** The picture of one frame. */
export function pictureOf<K, P>(input: PictureInput<K, P>): Picture<K, P> {
  return new Painter(input).paint();
}

/** One frame's drawing. `weight` is the share of a point still to fill, and `pass` how many draws lie over it. */
class Painter<K, P> {
  private readonly draws = new Map<string, TileDraw<K, P>>();
  private readonly stale: K[] = [];
  private readonly listed = new Set<string>();
  private fading: boolean;
  private coarsest = Infinity;
  private pathsHeld: Map<string, readonly K[]> | undefined;
  /** Tiles that arrived by then have no fade of their own in the picture being drawn. */
  private since = -Infinity;

  constructor(private readonly in_: PictureInput<K, P>) {
    this.fading = in_.shows.mix < 1;
    // No search goes past the levels held, so an `Infinity` of `upTo` ends.
    for (const t of in_.cache.tiles()) this.coarsest = Math.min(this.coarsest, in_.scheme.levelOf(t.key));
  }

  paint(): Picture<K, P> {
    const { onScreen, shows, frame } = this.in_;
    const { from, to, mix, fromSince, toSince } = shows;
    for (const at of onScreen) {
      // Held while a fade to it waits, though nothing of it may be drawn yet.
      const own = this.held(at);
      if (own !== undefined) own.drawnAt = frame;
      this.since = fromSince;
      if (from === to) {
        this.atLevel(at, at, to, 1, 0);
        continue;
      }
      const under = this.atLevel(at, at, from, 1 - mix, 0);
      this.since = toSince;
      this.atLevel(at, at, to, mix, under);
    }
    const draws = [...this.draws.values()].map((d) => (d.alpha > 1 - EPSILON && d.alpha !== 1 ? { ...d, alpha: 1 } : d));
    return { draws, fading: this.fading, stale: this.stale };
  }

  private held(key: K): HeldTile<K, P> | undefined {
    return this.in_.cache.get(this.in_.scheme.idOf(key));
  }

  private paths(): Map<string, readonly K[]> {
    const { scheme, cache, level, downTo } = this.in_;
    return (this.pathsHeld ??= pathsToHeld(scheme, cache.tiles(), (id) => cache.isFloor(id), level, downTo));
  }

  /** Fill `area`, in the on-screen spot `spot`, with the picture at level `z`. Answers the pass after its last. */
  private atLevel(area: K, spot: K, z: number, weight: number, pass: number): number {
    const { scheme } = this.in_;
    const here = scheme.levelOf(area);
    if (z > here) {
      const children = this.paths().get(scheme.idOf(area));
      if (children === undefined) return this.fill(area, area, weight, pass, undefined);
      return Math.max(pass, ...children.map((c) => this.atLevel(c, spot, z, weight, pass)));
    }
    let key: K | null = area;
    while (key !== null && scheme.levelOf(key) > z) key = scheme.parentOf(key);
    const lead = key === null || key === spot ? undefined : this.held(key);
    // An edit the wanted level has baked and what this level shows has not shows at once, with no fade:
    // what this level shows is its own tile, or where that is missing, the stand-in found for it.
    const shown = lead ?? (key === null || key === spot ? undefined : this.standIn(area));
    const own = shown?.stale ? this.held(spot) : undefined;
    if (own !== undefined && !own.stale) {
      this.draw(area, own, weight, pass, true);
      return pass + 1;
    }
    if (lead === undefined) return this.fill(area, area, weight, pass, undefined);
    const left = this.draw(area, lead, weight, pass);
    return left > 0 ? this.fill(area, area, left, pass + 1, lead) : pass + 1;
  }

  /** Fill `area` with its own tile, what is finer, and what is coarser, the nearest first. `top` is the area the search
   *  began at, whose tile and those between were drawn already, and `but` one drawn for the whole of it. */
  private fill(area: K, top: K, weight: number, pass: number, but: HeldTile<K, P> | undefined): number {
    const { scheme, cache, downTo, level } = this.in_;
    const tile = this.held(area);
    const past = scheme.levelOf(area) - level > downTo;
    if (tile !== undefined && tile !== but && (!past || cache.isFloor(tile.id))) {
      weight = this.draw(area, tile, weight, pass);
      pass++;
    }
    if (weight <= 0) return pass;
    const children = this.paths().get(scheme.idOf(area));
    if (children !== undefined) return Math.max(pass, ...children.map((c) => this.fill(c, top, weight, pass, but)));
    let left = Math.max(0, Math.min(this.in_.upTo, scheme.levelOf(top) - this.coarsest));
    for (let from = top; weight > 0;) {
      const above = this.heldAbove(from, left);
      if (above === null) break;
      if (above !== but) weight = this.draw(area, above, weight, pass++);
      left -= scheme.levelOf(from) - scheme.levelOf(above.key);
      from = above.key;
    }
    return pass;
  }

  /** The coarser tile `fill` would stand in for `area` first, where no finer tile is held for it. */
  private standIn(area: K): HeldTile<K, P> | undefined {
    const { scheme, upTo } = this.in_;
    if (this.paths().has(scheme.idOf(area))) return undefined;
    return this.heldAbove(area, Math.max(0, Math.min(upTo, scheme.levelOf(area) - this.coarsest))) ?? undefined;
  }

  /** Draw `tile`'s part of `area` at as much of `weight` as it has faded in to, `whole` for all of it, and answer
   *  what is left. */
  private draw(area: K, tile: HeldTile<K, P>, weight: number, pass: number, whole = false): number {
    const { scheme, frame, now, fadeMs } = this.in_;
    tile.drawnAt = frame;
    const a = !whole && fadeMs > 0 && tile.bornAt > this.since ? tileFade(tile, now, fadeMs) : 1;
    if (a < 1) this.fading = true;
    const share = weight * a;
    if (share > 0) {
      // Only a tile that puts a quad on screen is listed as a stale one drawn.
      if (tile.stale && !this.listed.has(tile.id)) {
        this.listed.add(tile.id);
        this.stale.push(tile.key);
      }
      // The area's id is length-prefixed, so no two pairs of ids, whatever characters they hold, share a key.
      const areaId = scheme.idOf(area);
      const id = `${areaId.length}:${areaId}${tile.id}`;
      const was = this.draws.get(id);
      const all = areaId === tile.id;
      this.draws.set(id, was ? { ...was, alpha: was.alpha + share } : {
        at: area, tile, source: all ? new Float64Array(2 * scheme.dim).fill(1, scheme.dim) : subRect(scheme, tile.key, area), alpha: share, pass,
      });
    }
    return a >= 1 ? 0 : weight - share;
  }

  /** The nearest held tile within `levels` above `key`, or past them the floor tile holding it. */
  private heldAbove(key: K, levels: number): HeldTile<K, P> | null {
    const { scheme, cache, floorLevel } = this.in_;
    let k: K | null = key;
    for (let i = 0; ; i++) {
      k = scheme.parentOf(k);
      if (k === null || (i >= levels && !(scheme.levelOf(k) >= floorLevel))) return null;
      const t = this.held(k);
      if (t !== undefined && (i < levels || cache.isFloor(t.id))) return t;
    }
  }
}

/** How far `tile` has faded in by `now`, 0 to 1, under a fade time of `fadeMs`: one changed since a frame drew it
 *  partway carries on from the share it had reached. */
function tileFade(tile: HeldTile<unknown, unknown>, now: number, fadeMs: number): number {
  let f = tile.fade;
  if (f === undefined) {
    if (now - tile.bornAt >= fadeMs) return 1;
    f = tile.fade = { start: tile.bornAt, ms: fadeMs };
  } else if (f.ms !== fadeMs) {
    const mix = clamp01((now - f.start) / f.ms);
    f = tile.fade = { start: now - mix * fadeMs, ms: fadeMs };
  }
  return clamp01((now - f.start) / f.ms);
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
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
