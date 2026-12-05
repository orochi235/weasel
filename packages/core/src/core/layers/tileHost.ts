/**
 * A canvas's tiled layers: a tile pyramid per layer, baked through the canvas's own renderer under
 * one frame budget, and drawn as tile quads in place of the layer's commands.
 */
import { pathFromD } from '@weasel-js/geom';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import { createPlaneScheme, planeFloor, TilePyramid, type PlaneTileKey, type PlaneTileView, type TileDraw } from '@weasel-js/tiles';
import { sameList } from '@weasel-js/registry';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';
import { createTileBakes, GUTTER, type TileBaker, type TileBakes } from './tileSplit';
import { DEFAULT_TILE_BUDGET, DEFAULT_TILE_PX, type TileBudgetOptions, type TileDamage, type TileOptions } from './tiles';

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
  /** Tiles are still wanted or fading: the canvas should draw another frame. */
  owesFrame(): boolean;
  stats(): TileHostStats;
  dispose(): void;
}

/** A stale region drawn live through, while an edit goes on, may cover at most this share of the screen's tiles. */
const DRAW_THROUGH_SHARE = 0.25;

type Pyramid = TilePyramid<PlaneTileKey, PlaneTileView, TileTexture>;
interface LayerTiles { pyramid: Pyramid; bakes: TileBakes; tilePx: number; live: { opts: TileOptions }; seen: boolean; last: View | null; deps: readonly unknown[] | undefined }

/** The world box `view` shows on a `dims` canvas, `[x0, y0, x1, y1]`. */
function worldBox(view: View, dims: LayerDims): number[] {
  const ax = view.x, bx = view.x + dims.width / view.scale.x;
  const ay = view.y, by = view.y + dims.height / view.scale.y;
  return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
}

export type { TileBaker } from './tileSplit';

/** A host baking through `baker`, sharing `budget` across its layers. */
export function createTileHost(baker: TileBaker, budget: TileBudgetOptions = {}, clock: () => number = () => performance.now()): TileHost {
  const layers = new Map<string, LayerTiles>();
  const share = { ...DEFAULT_TILE_BUDGET, ...budget };
  // A budget of nothing pauses bakes: no tile is baked, and none still wanted owes a frame.
  const paused = !(share.tiles > 0 && share.ms > 0);
  let generation = baker.generation;
  let frameStart = 0;
  let owes = false;
  let stats: TileHostStats = { baked: 0, bakeMs: 0, standIns: 0, liveDraws: 0, held: 0, bytes: 0 };
  let opened = false;
  /** Bakes asked for this frame, finished or not, which the tile budget counts. */
  let asked = 0;
  /** Each damage feed's boxes this frame: `since()` drains a feed, so layers sharing one read it once. */
  const damageRead = new Map<TileDamage, ReturnType<TileDamage['since']>>();
  const damageOf = (feed: TileDamage) => damageRead.get(feed) ?? damageRead.set(feed, feed.since()).get(feed)!;

  const open = () => {
    if (opened) return;
    opened = true;
    frameStart = clock();
    owes = false;
    asked = 0;
    damageRead.clear();
    stats = { baked: 0, bakeMs: 0, standIns: 0, liveDraws: 0, held: 0, bytes: 0 };
    // Every texture went with the context: start over.
    if (baker.generation !== generation) {
      generation = baker.generation;
      for (const l of layers.values()) clearLayer(l);
    }
  };

  // Each tiled layer may hold an equal part of the canvas's bytes, so together they hold no more.
  const maxBytes = () => share.bytes / Math.max(1, layers.size);

  const pyramidFor = (id: string, opts: TileOptions): LayerTiles => {
    const tilePx = opts.tilePx ?? DEFAULT_TILE_PX;
    let l = layers.get(id);
    if (l && l.tilePx !== tilePx) {
      clearLayer(l);
      l = undefined;
    }
    if (!l) {
      l = createLayerTiles(baker, maxBytes, tilePx, opts, clock);
      layers.set(id, l);
    }
    l.live.opts = opts;
    l.seen = true;
    return l;
  };

  return {
    layerFrame(layerId, opts, view, dims, draw, deps) {
      open();
      const kept = layers.get(layerId);
      const priorSource = kept?.live.opts.damage;
      const l = pyramidFor(layerId, opts);
      const depsMoved = deps !== undefined && l.deps !== undefined && !sameList(l.deps, deps, Object.is);
      // Another damage source reports none of what changed before it: nothing held can be trusted.
      const sourceMoved = l === kept && priorSource !== opts.damage;
      if (deps !== undefined) l.deps = deps;
      const { pyramid, tilePx } = l;
      const damage = opts.damage && damageOf(opts.damage);
      const hit = depsMoved || sourceMoved ? 'all' : damage;
      if (hit === 'all') pyramid.dirtyAll();
      else if (hit) for (const box of hit) pyramid.dirty(box, GUTTER);
      if (hit && hit.length > 0) {
        const restarted = l.bakes.damaged(hit);
        if (restarted) pyramid.restartBake(restarted);
      }

      const scheme = pyramid.cache.scheme;
      const box = worldBox(view, dims);
      const motion: [number, number] | undefined = l.last ? [view.x - l.last.x, view.y - l.last.y] : undefined;
      l.last = { x: view.x, y: view.y, scale: { ...view.scale } };
      const pxPerUnit = Math.max(Math.abs(view.scale.x), Math.abs(view.scale.y)) * dims.dpr;
      const t0 = clock();
      const ms = Math.max(0, share.ms - (t0 - frameStart));
      // The budget is the canvas's: once an earlier layer has spent it, this one draws from what it holds.
      const spent = paused || (asked > 0 && (asked >= share.tiles || ms <= 0));
      const bake = (key: PlaneTileKey) => {
        const b0 = clock();
        const tile = l.bakes.bake(key, draw, t0 + ms, pyramid.frame);
        stats.bakeMs += clock() - b0;
        if (tile) stats.baked++;
        return tile;
      };
      const frame = pyramid.run({ box, pxPerUnit, ...(motion ? { motion } : {}) }, t0, bake, {
        ms, tiles: spent ? 0 : Math.max(1, share.tiles - asked), clock,
      });
      l.bakes.prune(pyramid.frame);
      asked += frame.baked;
      if ((frame.pending > 0 && !paused) || frame.fading || l.bakes.inFlight) owes = true;
      if (frame.live) {
        stats.liveDraws++;
        return draw(view, dims);
      }
      // An edit in progress draws through its stale tiles live, while they cover little of the screen,
      // in place of their quads, which still show what the edit moved; they rebake once it holds still.
      const editing = frame.stale.filter((k) => (pyramid.cache.get(scheme.idOf(k))?.dirtiedAt ?? -1) >= pyramid.frame - 1);
      const onScreen = (scheme as typeof scheme & { wanted(v: PlaneTileView, z: number): readonly { ring?: boolean }[] })
        .wanted({ box, pxPerUnit }, frame.level).filter((w) => !w.ring).length;
      const through = editing.length > 0 && editing.length <= Math.max(1, onScreen * DRAW_THROUGH_SHARE);
      const skip = new Set(through ? editing.map((k) => scheme.idOf(k)) : []);
      const out: DrawCommand[] = [];
      for (const d of frame.draws) {
        if (skip.has(d.tile.id)) continue;
        out.push(quadOf(d, scheme, tilePx));
        if (d.tile.id !== scheme.idOf(d.at)) stats.standIns++;
      }
      if (through) {
        stats.liveDraws++;
        out.push({ kind: 'group', clip: unionOf(editing.map((k) => scheme.boundsOf(k))), children: draw(view, dims) });
        owes = true;
      }
      return out;
    },
    endFrame() {
      open();
      opened = false;
      let held = 0;
      for (const [id, l] of layers) {
        if (!l.seen) {
          clearLayer(l);
          layers.delete(id);
          continue;
        }
        l.seen = false;
        held += l.pyramid.cache.count;
      }
      stats.held = held;
      if (stats.baked === 0) baker.idle();
      stats.bytes = baker.bytes;
    },
    owesFrame: () => owes,
    stats: () => stats,
    dispose() {
      for (const l of layers.values()) clearLayer(l);
      layers.clear();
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
    get fadeMs() { return live.opts.fadeMs ?? 160; },
    bytesOf: (t) => t.size * t.size * 4,
    release: (t) => baker.release(t),
    floor: () => {
      const b = live.opts.bounds?.();
      return b ? planeFloor(scheme, tilePx, b, live.opts.floorTiles ?? 2) : [];
    },
  });
  return { pyramid, bakes: createTileBakes(baker, scheme, tilePx, clock), tilePx, live, seen: true, last: null, deps: undefined };
}

/** Free what a layer's tiles hold. */
function clearLayer(l: LayerTiles): void {
  l.bakes.dispose();
  l.pyramid.clear();
}

/** The tile command drawing `d`: its spot's world box, sampling its part of the tile inside the gutter. */
function quadOf(d: TileDraw<PlaneTileKey, TileTexture>, scheme: { boundsOf(k: PlaneTileKey): Float64Array }, tilePx: number): DrawCommand {
  const b = scheme.boundsOf(d.at);
  const s = d.source;
  return {
    kind: 'tile', tile: d.tile.payload, x: b[0]!, y: b[1]!, width: b[2]! - b[0]!, height: b[3]! - b[1]!,
    source: { x: GUTTER + s[0]! * tilePx, y: GUTTER + s[1]! * tilePx, width: (s[2]! - s[0]!) * tilePx, height: (s[3]! - s[1]!) * tilePx },
    ...(d.alpha < 1 ? { opacity: d.alpha } : {}),
  };
}

/** The union of disjoint boxes as one clip path. */
function unionOf(boxes: readonly Float64Array[]) {
  return pathFromD(boxes.map((b) => `M${b[0]} ${b[1]}H${b[2]}V${b[3]}H${b[0]}Z`).join(''));
}
