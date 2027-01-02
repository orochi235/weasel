/**
 * A canvas's tiled layers: a tile pyramid per layer, baked through the canvas's own renderer under
 * one frame budget, and drawn as tile quads in place of the layer's commands.
 */
import { canBakeTiles, type DrawCommand, type TileTexture } from '@weasel-js/renderer';
import { createPlaneScheme, planeFloor, TilePyramid, type PlaneTileKey, type PlaneTileView } from '@weasel-js/tiles';
import { sameList } from '@weasel-js/registry';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';
import { tileCommandsFor } from './tileQuads';
import { createTileBakes, GUTTER, type TileBaker, type TileBakes } from './tileSplit';
import { DEFAULT_TILE_BUDGET, DEFAULT_TILE_PX, SCENE_TILE_DAMAGE, defaultTileFadeMs, type TileBudgetOptions, type TileDamage, type TileOptions } from './tiles';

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
   * With `requireCoverage`, the host draws live until its on-screen tiles are ready and have settled.
   */
  layerFrame(
    layerId: string, opts: TileOptions, view: View, dims: LayerDims,
    draw: (view: View, dims: LayerDims) => DrawCommand[], deps: readonly unknown[] | undefined, requireCoverage?: boolean,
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
interface LayerTiles { bakeDims: Pick<LayerDims, 'inPlane' | 'dpr'>; bakeFrame: number; fallback: 'none' | 'blocked' | 'retry'; pyramid: Pyramid; bakes: TileBakes; tilePx: number; live: { opts: TileOptions }; seen: boolean; last: View | null; deps: readonly unknown[] | undefined }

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
  return { ...share, paused: !(share.tiles > 0 && share.ms > 0) };
}

const CANNOT_TILE = Symbol('commands cannot tile');

/** How far `view` moved since the layer's last frame, which it becomes, or undefined for its first. */
function moveTo(l: LayerTiles, view: View): [number, number] | undefined {
  const was = l.last;
  l.last = { x: view.x, y: view.y, scale: { ...view.scale } };
  return was ? [view.x - was.x, view.y - was.y] : undefined;
}

/** Stale what `hit` meets of the tiles `l` holds and of the one it is baking. */
function takeDamage(l: LayerTiles, hit: ReturnType<TileDamage['since']>, reachPx: TileDamage['reachPx']): void {
  const reachTexels = reachPx && ((box: Parameters<NonNullable<typeof reachPx>>[0]) => reachPx(box) * l.bakeDims.dpr);
  if (hit === 'all') l.pyramid.dirtyAll();
  else for (const box of hit) l.pyramid.dirty(box, GUTTER + (reachTexels?.(box) ?? 0));
  if (hit.length > 0) l.bakes.damaged(hit, reachTexels);
}

function refreshTileLayer(
  kept: LayerTiles | undefined, take: () => LayerTiles, opts: TileOptions, deps: readonly unknown[] | undefined,
  dims: LayerDims, drain: (feed: TileDamage) => void,
): LayerTiles {
  const prior = kept?.live.opts;
  const layer = take();
  const depsMoved = layer === kept && (deps === undefined || layer.deps === undefined
    ? deps !== layer.deps : !sameList(layer.deps, deps, Object.is));
  const sourceMoved = layer === kept && (prior?.damage !== opts.damage || prior?.[SCENE_TILE_DAMAGE] !== opts[SCENE_TILE_DAMAGE]);
  const modeMoved = layer.bakeDims.inPlane !== dims.inPlane || layer.bakeDims.dpr !== dims.dpr;
  layer.bakeDims = {
    dpr: dims.dpr,
    ...(dims.inPlane && { inPlane: dims.inPlane }),
  };
  layer.deps = deps;
  if (depsMoved || sourceMoved || modeMoved) {
    takeDamage(layer, 'all', undefined);
    if (layer.fallback === 'blocked') layer.fallback = 'retry';
  }
  if (opts.damage) drain(opts.damage);
  const sceneDamage = opts[SCENE_TILE_DAMAGE];
  if (sceneDamage) drain(sceneDamage);
  return layer;
}

/** `draw` for a bake, calling `drawing` before each one, and throwing where a tile cannot hold what it draws. */
function eligibleBakeDraw(canBake: (commands: readonly DrawCommand[]) => boolean, draw: Parameters<TileHost['layerFrame']>[4], inPlane: LayerDims['inPlane'], drawing: () => void): typeof draw {
  return (view, dims) => {
    drawing();
    const commands = draw(view, inPlane === undefined ? dims : { ...dims, inPlane });
    if (!canBake(commands)) throw CANNOT_TILE;
    return commands;
  };
}

function runTilePyramid(layer: LayerTiles, ...args: Parameters<Pyramid['run']>): ReturnType<Pyramid['run']> | undefined {
  try {
    return layer.pyramid.run(...args);
  } catch (error) {
    if (error !== CANNOT_TILE) throw error;
    clearLayer(layer);
    layer.fallback = 'blocked';
    return undefined;
  }
}

function paintTiledLayer(
  layer: LayerTiles, frame: ReturnType<Pyramid['run']>, view: PlaneTileView,
  over: Parameters<typeof tileCommandsFor>[5], live: () => DrawCommand[], baker: TileBaker, requireCoverage: boolean,
) {
  const { pyramid, tilePx } = layer;
  const scheme = pyramid.cache.scheme;
  const onScreen = (scheme as typeof scheme & { wanted(v: PlaneTileView, z: number): readonly { key: PlaneTileKey }[] })
    .wanted({ ...view, ring: 0 }, frame.level).map((w) => w.key);
  if (requireCoverage && (frame.fading || onScreen.some((key) => !pyramid.cache.get(scheme.idOf(key))))) {
    return { commands: live(), standIns: 0, drewLive: true, editing: false };
  }
  return tileCommandsFor(frame, scheme, tilePx, pyramid.frame - 1, onScreen, over, live, baker.canDrawClipped?.bind(baker));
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

interface FrameWork {
  stats: TileHostStats;
  owes: boolean;
  worked: number;
  waiting: Set<string>;
  reserved: string | undefined;
}

function paintTileLayer(
  layerId: string, l: LayerTiles, opts: TileOptions, view: View, dims: LayerDims,
  draw: Parameters<TileHost['layerFrame']>[4], baker: TileBaker, share: ReturnType<typeof shareOf>,
  clock: () => number, work: FrameWork, requireCoverage: boolean,
): DrawCommand[] {
  const drawLive = () => {
    work.stats.liveDraws++;
    return draw(view, dims);
  };
  const hasTurn = work.reserved === layerId;
  if (hasTurn) work.reserved = undefined;
  if (l.fallback === 'blocked') {
    work.waiting.delete(layerId);
    return drawLive();
  }

  const box = worldBox(view, dims);
  const motion = moveTo(l, view);
  const pxPerUnit = Math.max(Math.abs(view.scale.x), Math.abs(view.scale.y)) * dims.dpr;
  const t0 = clock();
  const remainingMs = () => share.ms - work.stats.bakeMs;
  let drew = false;
  const bakeDraw = eligibleBakeDraw(baker.canBake?.bind(baker) ?? canBakeTiles, draw, dims.inPlane, () => { drew = true; });
  let layerAsked = 0;
  let unfinished = false;
  const bake = (key: PlaneTileKey) => {
    const first = work.worked === 0;
    drew = false;
    layerAsked++;
    const b0 = clock();
    try {
      const tile = l.bakes.bake(key, bakeDraw, b0 + remainingMs(), l.bakeFrame + 1, first, dims.dpr);
      if (tile) work.stats.baked++;
      else unfinished = true;
      return tile;
    } finally {
      if (drew) {
        work.worked++;
        work.stats.bakeMs += clock() - b0;
      }
    }
  };
  const frame = runTilePyramid(l, { box, pxPerUnit, ...(motion ? { motion } : {}) }, t0, bake, {
    ms: Infinity, clock,
    get tiles() {
      if (share.paused || remainingMs() <= 0 || (work.reserved !== undefined && share.ms !== Infinity)) return layerAsked;
      return layerAsked + Math.max(0, share.tiles - work.worked - (work.reserved === undefined ? 0 : 1));
    },
  });
  if (hasTurn || !frame?.bakePending) work.waiting.delete(layerId);
  if (!frame) return drawLive();
  if (frame.bakePending > 0 && (hasTurn || layerAsked === 0 || unfinished)) work.waiting.add(layerId);
  if (layerAsked > 0 || frame.pending === 0) l.bakes.prune(++l.bakeFrame);
  if (frame.fading || (!share.paused && (frame.pending > 0 || l.bakes.inFlight))) work.owes = true;
  if (frame.live) return drawLive();
  if (l.fallback === 'retry') {
    if (frame.pending > 0 || l.bakes.inFlight) return drawLive();
    l.fallback = 'none';
  }
  const out = paintTiledLayer(l, frame, { box, pxPerUnit }, opts.over?.(view, dims) ?? [], () => draw(view, dims), baker, requireCoverage);
  work.stats.standIns += out.standIns;
  if (out.drewLive) work.stats.liveDraws++;
  if (out.editing) work.owes = true;
  return out.commands;
}

function emptyStats(): TileHostStats {
  return { baked: 0, bakeMs: 0, standIns: 0, liveDraws: 0, held: 0, bytes: 0 };
}

/** A host baking through `baker`, sharing `budget` across its layers. `drawable` answers a number that moves
 *  when something a bake could not draw, an image still loading say, has become drawable: every tile is then stale. */
export function createTileHost(
  baker: TileBaker, budget: TileBudgetOptions = {}, clock: () => number = () => performance.now(), drawable: () => number = () => 0,
): TileHost {
  const layers = new Map<string, LayerTiles>();
  const replaced = new Map<string, LayerTiles>();
  let share = shareOf(budget);
  let generation = baker.generation;
  let drawn = drawable();
  let opened = false;
  const work: FrameWork = {
    owes: false, worked: 0, waiting: new Set(), reserved: undefined, stats: emptyStats(),
  };
  const damageRead = new Set<TileDamage>();
  const drain = (feed: TileDamage) => {
    if (damageRead.has(feed)) return;
    const hit = feed.since();
    damageRead.add(feed);
    if (hit.length === 0) return;
    const reach = feed.reachPx?.bind(feed);
    for (const kept of [layers, replaced]) {
      for (const layer of kept.values()) {
        if (layer.live.opts.damage !== feed && layer.live.opts[SCENE_TILE_DAMAGE] !== feed) continue;
        takeDamage(layer, hit, reach);
        if (layer.fallback === 'blocked') layer.fallback = 'retry';
      }
    }
  };

  const open = () => {
    if (opened) return;
    opened = true;
    work.owes = false;
    work.worked = 0;
    work.reserved = work.waiting.values().next().value;
    damageRead.clear();
    work.stats = emptyStats();
    // Every texture went with the context: start over.
    if (baker.generation !== generation) {
      generation = baker.generation;
      for (const l of layers.values()) clearLayer(l);
      for (const l of replaced.values()) clearLayer(l);
    }
    const now = drawable();
    if (now !== drawn) {
      drawn = now;
      for (const l of layers.values()) takeDamage(l, 'all', undefined);
    }
  };

  // Each tiled layer may hold an equal part of the canvas's bytes, past which it keeps only floor and on-screen tiles.
  const maxBytes = () => share.bytes / Math.max(1, layers.size);

  const pyramidFor = (id: string, opts: TileOptions) => {
    const tilePx = opts.tilePx ?? DEFAULT_TILE_PX;
    let layer = layers.get(id);
    if (layer?.tilePx !== tilePx) {
      if (layer) {
        if (replaced.has(id)) clearLayer(layer);
        else replaced.set(id, layer);
      }
      layer = createLayerTiles(baker, maxBytes, tilePx, opts, clock);
      layers.set(id, layer);
    }
    layer.live.opts = opts;
    layer.seen = true;
    return layer;
  };

  return {
    layerFrame(layerId, opts, view, dims, draw, deps, requireCoverage = false) {
      open();
      const l = refreshTileLayer(layers.get(layerId), () => pyramidFor(layerId, opts), opts, deps, dims, drain);
      return paintTileLayer(layerId, l, opts, view, dims, draw, baker, share, clock, work, requireCoverage);
    },
    endFrame() {
      open();
      opened = false;
      for (const l of replaced.values()) clearLayer(l);
      replaced.clear();
      damageRead.clear();
      work.stats.held = closeTileLayers(layers, work.waiting);
      if (work.stats.baked === 0) baker.idle();
      work.stats.bytes = baker.bytes;
    },
    abandonFrame() {
      if (!opened) return;
      opened = false;
      damageRead.clear();
      for (const [id, original] of replaced) {
        clearLayer(layers.get(id)!);
        layers.set(id, original);
      }
      replaced.clear();
      // As the last frame closed them: none counts as drawn until a frame that finishes draws it.
      for (const l of layers.values()) l.seen = false;
    },
    owesFrame: () => work.owes,
    setBudget(next) {
      share = shareOf(next);
    },
    stats: () => work.stats,
    dispose() {
      for (const l of layers.values()) clearLayer(l);
      layers.clear();
      for (const l of replaced.values()) clearLayer(l);
      replaced.clear();
      work.waiting.clear();
      damageRead.clear();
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
  return { bakeDims: { dpr: 1 }, bakeFrame: 0, fallback: 'none', pyramid, bakes: createTileBakes(baker, scheme, tilePx, clock, (k) => pyramid.restartBake(k)), tilePx, live, seen: true, last: null, deps: undefined };
}

/** Free what a layer's tiles hold. */
function clearLayer(l: LayerTiles): void {
  l.bakes.dispose();
  l.pyramid.clear();
}
