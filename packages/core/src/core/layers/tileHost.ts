/**
 * A canvas's tiled layers: a tile pyramid per layer, baked through the canvas's own renderer under
 * one frame budget, and drawn as tile quads in place of the layer's commands.
 */
import { isOwnComposite, type DrawCommand, type TileTexture } from '@weasel-js/renderer';
import { createPlaneScheme, planeFloor, TilePyramid, type PlaneTileKey, type PlaneTileView } from '@weasel-js/tiles';
import { sameList } from '@weasel-js/registry';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';
import { tileCommandsFor } from './tileQuads';
import { createTileBakes, GUTTER, type TileBaker, type TileBakes } from './tileSplit';
import { DEFAULT_TILE_BUDGET, DEFAULT_TILE_PX, defaultTileFadeMs, type TileBudgetOptions, type TileDamage, type TileOptions } from './tiles';

/** What a frame of a host's tiled layers came to. */
export interface TileHostStats {
  /** Tiles finished this frame, across every tiled layer: a tile baked in parts counts once, in the frame it is whole. */
  baked: number;
  /** Milliseconds spent baking this frame, parts that finished no tile included, on the CPU. */
  bakeMs: number;
  /** Quads drawn from a coarser or finer tile in place of a missing one. */
  standIns: number;
  /** Times a tiled layer's own commands were drawn for the screen this frame: past its `maxLevel`,
   *  or through its stale tiles while an edit goes on. A bake is not counted. */
  liveDraws: number;
  /** Tiles held, and the bytes their textures take, across every tiled layer. */
  held: number;
  bytes: number;
}

/** A canvas's tiled layers, kept across frames. */
export interface TileHost {
  /**
   * The commands drawing `layer` from its tiles under `view`, in world space: tile quads, and the
   * layer drawn live through its stale tiles while they are being edited. `draw` is the layer's own
   * draw, which a bake calls under the tile's view. A change in `deps` from the last frame's that gave
   * them, or in which `opts.damage` object reports the layer's edits, stales every tile of the layer.
   */
  layerFrame(
    layerId: string, opts: TileOptions, view: View, dims: LayerDims,
    draw: (view: View, dims: LayerDims) => DrawCommand[], deps: readonly unknown[] | undefined,
  ): DrawCommand[];
  /** Close a frame: free the pyramids of layers it did not draw, and the scratch buffer if it finished no tile. */
  endFrame(): void;
  /** Close a frame whose build threw before it finished, as if it had not begun: the next frame gets the whole budget
   *  and reads damage afresh, while every layer keeps its tiles, those the frame never reached included, and damage it
   *  drained from a feed still reaches every layer of that feed. Call it where the build throws, in place of
   *  `endFrame`. A host holding nothing per frame can leave it out. */
  abandonFrame?(): void;
  /** Tiles are still wanted or fading: the canvas should draw another frame. */
  owesFrame(): boolean;
  /** Share `budget` from the next frame on; what it leaves unset is `DEFAULT_TILE_BUDGET`'s. Tiles held stay. */
  setBudget(budget: TileBudgetOptions): void;
  stats(): TileHostStats;
  dispose(): void;
}

type Pyramid = TilePyramid<PlaneTileKey, PlaneTileView, TileTexture>;
interface LayerTiles { bakeFrame: number; backdrop: boolean; pyramid: Pyramid; bakes: TileBakes; tilePx: number; live: { opts: TileOptions }; seen: boolean; last: View | null; deps: readonly unknown[] | undefined }

/** The world box `view` shows on a `dims` canvas, `[x0, y0, x1, y1]`. */
function worldBox(view: View, dims: LayerDims): number[] {
  const ax = view.x, bx = view.x + dims.width / view.scale.x;
  const ay = view.y, by = view.y + dims.height / view.scale.y;
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
}

export type { TileBaker } from './tileSplit';

/** The budget `given` with its unset fields at their defaults. A budget of nothing is `paused`: no tile is baked,
 *  and none still wanted owes a frame. */
function shareOf(given: TileBudgetOptions) {
  const share = {
    tiles: given.tiles ?? DEFAULT_TILE_BUDGET.tiles,
    ms: given.ms ?? DEFAULT_TILE_BUDGET.ms,
    bytes: given.bytes ?? DEFAULT_TILE_BUDGET.bytes,
  };
  return { ...share, given, paused: !(share.tiles > 0 && share.ms > 0) };
}

const NEEDS_BACKDROP = Symbol('tile needs the layer backdrop');

function needsBackdrop(commands: readonly DrawCommand[]): boolean {
  return commands.some((cmd) => cmd.kind === 'group'
    && (isOwnComposite(cmd.composite) || (!cmd.isolate && needsBackdrop(cmd.children))));
}

/** The tiles `layers` keeps for `id` under `opts`, made by `make` the first time or when their tile size changes. */
function pyramidIn(layers: Map<string, LayerTiles>, id: string, opts: TileOptions, make: (tilePx: number) => LayerTiles): LayerTiles {
  const tilePx = opts.tilePx ?? DEFAULT_TILE_PX;
  let l = layers.get(id);
  if (l && l.tilePx !== tilePx) {
    clearLayer(l);
    l = undefined;
  }
  if (!l) layers.set(id, l = make(tilePx));
  l.live.opts = opts;
  l.seen = true;
  return l;
}

/** How far `view` moved since the layer's last frame, which it becomes, or undefined for its first. */
function moveTo(l: LayerTiles, view: View): [number, number] | undefined {
  const was = l.last;
  l.last = { x: view.x, y: view.y, scale: { ...view.scale } };
  return was ? [view.x - was.x, view.y - was.y] : undefined;
}

/** Stale what `hit` meets of the tiles `l` holds and of the one it is baking. */
function takeDamage(l: LayerTiles, hit: ReturnType<TileDamage['since']>, reachPx: TileDamage['reachPx']): void {
  if (hit === 'all') l.pyramid.dirtyAll();
  else for (const box of hit) l.pyramid.dirty(box, GUTTER + (reachPx?.(box) ?? 0));
  if (hit.length > 0) l.bakes.damaged(hit, reachPx);
}

function refreshTileLayer(
  kept: LayerTiles | undefined, take: () => LayerTiles, opts: TileOptions, deps: readonly unknown[] | undefined,
  damageOf: (feed: TileDamage) => ReturnType<TileDamage['since']>,
): LayerTiles {
  const priorSource = kept?.live.opts.damage;
  const layer = take();
  const depsMoved = layer === kept && (deps === undefined || layer.deps === undefined
    ? deps !== layer.deps : !sameList(layer.deps, deps, Object.is));
  const sourceMoved = layer === kept && priorSource !== opts.damage;
  layer.deps = deps;
  const damage = opts.damage && damageOf(opts.damage);
  takeDamage(layer, depsMoved || sourceMoved ? 'all' : damage ?? [], opts.damage?.reachPx?.bind(opts.damage));
  if (depsMoved || sourceMoved || damage?.length) layer.backdrop = false;
  return layer;
}

/** `draw` for a bake, calling `drawing` before each one, and throwing where a tile cannot hold what it draws. */
function bakeWithoutBackdrop(draw: Parameters<TileHost['layerFrame']>[4], inPlane: LayerDims['inPlane'], drawing: () => void): typeof draw {
  return (view, dims) => {
    drawing();
    const commands = draw(view, inPlane === undefined ? dims : { ...dims, inPlane });
    if (needsBackdrop(commands)) throw NEEDS_BACKDROP;
    return commands;
  };
}

function runTilePyramid(layer: LayerTiles, ...args: Parameters<Pyramid['run']>): ReturnType<Pyramid['run']> | undefined {
  try {
    return layer.pyramid.run(...args);
  } catch (error) {
    if (error !== NEEDS_BACKDROP) throw error;
    clearLayer(layer);
    layer.backdrop = true;
    return undefined;
  }
}

function paintTiledLayer(
  layer: LayerTiles, frame: ReturnType<Pyramid['run']>, view: PlaneTileView,
  over: Parameters<typeof tileCommandsFor>[5], live: () => DrawCommand[],
) {
  const { pyramid, tilePx } = layer;
  const scheme = pyramid.cache.scheme;
  const onScreen = (scheme as typeof scheme & { wanted(v: PlaneTileView, z: number): readonly { key: PlaneTileKey }[] })
    .wanted({ ...view, ring: 0 }, frame.level).map((w) => w.key);
  return tileCommandsFor(frame, scheme, tilePx, pyramid.frame - 1, onScreen, over, live);
}

function closeTileLayers(layers: Map<string, LayerTiles>, waiting: Set<string>): number {
  let held = 0;
  for (const [id, layer] of layers) {
    if (!layer.seen) {
      clearLayer(layer);
      layers.delete(id);
      waiting.delete(id);
      continue;
    }
    layer.seen = false;
    held += layer.pyramid.cache.count;
  }
  return held;
}

/** A host baking through `baker`, sharing `budget` across its layers. `drawable` answers a number that moves
 *  when something a bake could not draw, an image still loading say, has become drawable: every tile is then stale. */
export function createTileHost(
  baker: TileBaker, budget: TileBudgetOptions = {}, clock: () => number = () => performance.now(), drawable: () => number = () => 0,
): TileHost {
  const layers = new Map<string, LayerTiles>();
  let share = shareOf(budget);
  let generation = baker.generation;
  let drawn = drawable();
  let owes = false;
  let stats: TileHostStats = { baked: 0, bakeMs: 0, standIns: 0, liveDraws: 0, held: 0, bytes: 0 };
  let opened = false;
  /** Bakes asked for this frame, finished or not, which the tile budget counts, and whether one has drawn. Until one
   *  has, the next may pass the time budget: a tile put off for the part-baked one leaves that its turn. */
  let asked = 0, drew = false;
  const waiting = new Set<string>();
  let reserved: string | undefined;
  /** Each damage feed's boxes this frame: `since()` drains a feed, so layers sharing one read it once. */
  const damageRead = new Map<TileDamage, ReturnType<TileDamage['since']>>();
  /** What an abandoned frame drained from each feed, which the next frame that reads the feed takes with what is new. */
  const carried = new Map<TileDamage, ReturnType<TileDamage['since']>>();
  const damageOf = (feed: TileDamage) => {
    let read = damageRead.get(feed);
    if (read === undefined) {
      read = joinDamage(carried.get(feed), feed.since());
      carried.delete(feed);
      damageRead.set(feed, read);
    }
    return read;
  };

  const open = () => {
    if (opened) return;
    opened = true;
    owes = false;
    [asked, drew] = [0, false];
    reserved = waiting.values().next().value;
    damageRead.clear();
    stats = { baked: 0, bakeMs: 0, standIns: 0, liveDraws: 0, held: 0, bytes: 0 };
    // Every texture went with the context: start over.
    if (baker.generation !== generation) {
      generation = baker.generation;
      for (const l of layers.values()) clearLayer(l);
    }
    const now = drawable();
    if (now !== drawn) {
      drawn = now;
      for (const l of layers.values()) takeDamage(l, 'all', undefined);
    }
  };

  // Each tiled layer may hold an equal part of the canvas's bytes, past which it keeps only floor and on-screen tiles.
  const maxBytes = () => share.bytes / Math.max(1, layers.size);

  const pyramidFor = (id: string, opts: TileOptions) =>
    pyramidIn(layers, id, opts, (tilePx) => createLayerTiles(baker, maxBytes, tilePx, opts, clock));

  return {
    layerFrame(layerId, opts, view, dims, draw, deps) {
      open();
      const l = refreshTileLayer(layers.get(layerId), () => pyramidFor(layerId, opts), opts, deps, damageOf);
      const drawLive = () => {
        stats.liveDraws++;
        return draw(view, dims);
      };
      const hasTurn = reserved === layerId;
      if (hasTurn) reserved = undefined;
      if (l.backdrop) {
        waiting.delete(layerId);
        return drawLive();
      }

      const box = worldBox(view, dims);
      const motion = moveTo(l, view);
      const pxPerUnit = Math.max(Math.abs(view.scale.x), Math.abs(view.scale.y)) * dims.dpr;
      const t0 = clock();
      const remainingMs = () => share.ms - stats.bakeMs;
      const bakeDraw = bakeWithoutBackdrop(draw, dims.inPlane, () => { drew = true; });
      let layerAsked = 0;
      let unfinished = false;
      const bake = (key: PlaneTileKey) => {
        asked++;
        layerAsked++;
        const b0 = clock();
        try {
          const tile = l.bakes.bake(key, bakeDraw, b0 + remainingMs(), l.bakeFrame + 1, !drew);
          if (tile) stats.baked++;
          else unfinished = true;
          return tile;
        } finally {
          stats.bakeMs += clock() - b0;
        }
      };
      const frame = runTilePyramid(l, { box, pxPerUnit, ...(motion ? { motion } : {}) }, t0, bake, {
        ms: Infinity, clock,
        get tiles() {
          if (share.paused || remainingMs() <= 0 || (reserved !== undefined && share.ms !== Infinity)) return layerAsked;
          return layerAsked + Math.max(0, share.tiles - asked - (reserved === undefined ? 0 : 1));
        },
      });
      if (hasTurn || !frame?.pending) waiting.delete(layerId);
      if (!frame) return drawLive();
      if (frame.pending > 0 && (hasTurn || layerAsked === 0 || unfinished)) waiting.add(layerId);
      if (layerAsked > 0 || frame.pending === 0) l.bakes.prune(++l.bakeFrame);
      if (frame.fading || (!share.paused && (frame.pending > 0 || l.bakes.inFlight))) owes = true;
      if (frame.live) return drawLive();
      const out = paintTiledLayer(l, frame, { box, pxPerUnit }, opts.over?.(view, dims) ?? [], () => draw(view, dims));
      stats.standIns += out.standIns;
      if (out.drewLive) stats.liveDraws++;
      if (out.editing) owes = true;
      return out.commands;
    },
    endFrame() {
      open();
      opened = false;
      stats.held = closeTileLayers(layers, waiting);
      if (stats.baked === 0) baker.idle();
      stats.bytes = baker.bytes;
    },
    abandonFrame() {
      if (!opened) return;
      opened = false;
      for (const [feed, read] of damageRead) carried.set(feed, joinDamage(carried.get(feed), read));
      damageRead.clear();
      // As the last frame closed them: none counts as drawn until a frame that finishes draws it.
      for (const l of layers.values()) l.seen = false;
    },
    owesFrame: () => owes,
    setBudget(next) {
      if (next !== share.given) share = shareOf(next);
    },
    stats: () => stats,
    dispose() {
      for (const l of layers.values()) clearLayer(l);
      layers.clear();
      waiting.clear();
      carried.clear();
      baker.idle();
    },
  };
}

/** A layer's tile pyramid and bakes. The pyramid reads `live.opts` each frame, so the options a layer passes later take effect. */
function createLayerTiles(baker: TileBaker, maxBytes: () => number, tilePx: number, opts: TileOptions, clock: () => number): LayerTiles {
  const scheme = createPlaneScheme(tilePx);
  const size = tilePx + 2 * GUTTER;
  const live = { opts };
  const pyramid: Pyramid = new TilePyramid({
    scheme, bytesPerTile: size * size * 4,
    get maxBytes() { return maxBytes(); },
    get maxLevel() { return live.opts.maxLevel; },
    get fadeMs() { return live.opts.fadeMs ?? defaultTileFadeMs(); },
    bytesOf: (t) => t.size * t.size * 4,
    release: (t) => baker.release(t),
    floor: () => {
      const b = live.opts.bounds?.();
      return b ? planeFloor(scheme, tilePx, b, live.opts.floorTiles ?? 2) : [];
    },
  });
  return { bakeFrame: 0, backdrop: false, pyramid, bakes: createTileBakes(baker, scheme, tilePx, clock, (k) => pyramid.restartBake(k)), tilePx, live, seen: true, last: null, deps: undefined };
}

/** Damage read at two times as one read. */
function joinDamage(
  a: ReturnType<TileDamage['since']> | undefined, b: ReturnType<TileDamage['since']>,
): ReturnType<TileDamage['since']> {
  if (a === undefined || (a !== 'all' && a.length === 0)) return b;
  if (a === 'all' || b === 'all') return 'all';
  return b.length === 0 ? a : [...a, ...b];
}

/** Free what a layer's tiles hold. */
function clearLayer(l: LayerTiles): void {
  l.bakes.dispose();
  l.pyramid.clear();
}
