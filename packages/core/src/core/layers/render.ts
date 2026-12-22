import { isOwnComposite, leavesUncovered, viewToMat3, type DrawCommand, type Effect } from '@weasel-js/renderer';
import { IDENTITY_VIEW, type View } from 'core/viewport/view';
import { effectsFor, groupMembership, wrapGroup, type LayerEffects, type LayerGroup } from './layerGroup';
import { warnLayersOnce, warnBadOrderIds } from './unknownOrderIds';
import { DEFAULT_LAYER_RETAIN, retainedId, type LayerRetainPolicy } from './retain';
import type { RedrawSource } from './redrawSource';
import type { Dims, LayerDims } from './dims';
import type { TileHost } from './tileHost';
import type { DrawDims, LayerTiles, TileOptions } from './tiles';
import { sameList } from '@weasel-js/registry';

export type { Dims, DrawDims, LayerDims, LayerTiles, LayerEffects, LayerGroup, LayerRetainPolicy };
export { DEFAULT_LAYER_RETAIN };
export { subscribeToSources, type RedrawSource } from './redrawSource';
export { isLayerVisible, isLayerPainted, paintedLayers } from './layerVisibility';
import { paintedLayers } from './layerVisibility';

/**
 * What a layer's `draw` threw, and which layer threw it — or which layer group, when its
 * `effects` thunk threw. A throw that escaped
 * the frame loop would take the whole frame with it, every other layer
 * included.
 */
export interface LayerDrawFailure {
  layerId: string;
  error: unknown;
}

function reportLayerFailure({ layerId, error }: LayerDrawFailure): void {
  console.error(
    `[weasel] layer "${layerId}" threw while drawing; it painted nothing this frame.`,
    error,
  );
}

/** One layer's memoized output, keyed by layer id. Owned by the canvas that
 *  calls `drawLayers`, not by `drawLayers` itself — the function is pure. */
export type LayerCommandCache = Map<
  string,
  {
    deps: readonly unknown[];
    cmds: DrawCommand[];
    /** Whether the last frame served `cmds` from here rather than drawing. */
    reused?: boolean;
    /** The view the last frame drew under. */
    view?: View;
  }
>;

/**
 * One layer of a canvas: `draw` turns `data` and the view into draw commands;
 * the other fields control caching, visibility, coordinate space and hit-testing.
 *
 * @template TData - The data object passed to each draw call.
 */
export interface RenderLayer<TData> {
  /** Unique identifier used in visibility maps and ordering arrays. When a
   *  cache is in use, an id must identify the same logical layer across
   *  frames — reusing it for a different layer can serve cross-layer commands. */
  id: string;
  /** Human-readable name for UI toggles. */
  label: string;
  /**
   * Emit a DrawCommand tree, in the coordinates `space` names. A world-space
   * layer must NOT apply the view transform itself.
   */
  draw: (data: TData, view: View, dims: DrawDims) => DrawCommand[];
  /**
   * Optional cache key. When present and a `LayerCommandCache` is supplied to
   * `drawLayers`, the layer's previous `DrawCommand[]` is reused as long as
   * every entry is `Object.is`-equal to the previous call's. A layer with no
   * `deps` rebuilds on every frame.
   *
   * **The returned commands must be treated as immutable.** A cached tree is
   * handed to the renderer again on later frames, so mutating a tree you
   * previously returned corrupts the cache silently rather than erroring.
   *
   * **Screen-space layers are not protected against a stale `view`/`dims`
   * the way world-space layers are** (see `space` below) — include them in
   * `deps` if `draw` reads them.
   */
  deps?: (data: TData, view: View, dims: LayerDims) => readonly unknown[];
  /** Whether the layer is shown when no explicit visibility entry exists.
   *  Defaults to `true` when absent. */
  defaultVisible?: boolean;
  /** When true, the layer is always drawn regardless of the visibility map. */
  alwaysOn?: boolean;
  /**
   * Coordinate space the layer draws in.
   *
   * - `'world'` (default): the layer's `draw` returns world-space commands;
   *   `drawLayers` wraps them in a `kind: 'group'` with `viewToMat3(view)`
   *   automatically.
   * - `'screen'`: the layer's `draw` returns screen-space (CSS-pixel)
   *   commands; `drawLayers` passes them through unchanged. World-anchored
   *   chrome inside a screen-space layer must call `worldToScreen` or wrap
   *   the relevant subset with `viewToMat3(view)` manually.
   */
  space?: 'world' | 'screen';
  /**
   * Where the layer learns that state `draw` reads, outside the scene and the
   * props, has changed. The canvas painting it subscribes while the layer is
   * mounted and repaints on every notification.
   */
  subscribe?: RedrawSource['subscribe'];
  /**
   * Full-screen passes run over this layer's own pixels before it joins the
   * frame. See `GroupDrawCommand.effects` for what a pass may read, and
   * {@link LayerGroup} to run one chain over several layers at once. A function is read on every
   * frame, outside `deps`, with the view and size the layer draws under. One that throws is
   * reported under the layer's id, and the layer draws without effects.
   */
  effects?: LayerEffects;
  /**
   * Whether the renderer may keep this layer's pixels between frames and
   * composite them as one quad instead of drawing its commands again — see
   * {@link LayerRetainPolicy} for when `drawLayers` does. `false` never
   * retains it, `true` retains it whatever its size; either way only a layer
   * with `deps`, drawn through a cache.
   */
  retain?: boolean;
  /**
   * Keep this world-space layer as a tile pyramid: its pixels baked into tiles at power-of-two
   * scales, so a zoom draws from tiles and bakes only what is missing, under the canvas's frame
   * budget. See {@link TileOptions}. A screen-space layer cannot be tiled, and draws live with a
   * warning. Layers with `effects` or commands that blend against the layer's backdrop draw live. `deps` must not read the view: their moving stales every tile.
   */
  tiles?: TileOptions;
  /** This layer draws layers of its own, some of them tiled: its `draw` is handed `dims.tiles` to draw them
   *  through. Not for one with `deps`, whose kept commands would outlive the tiles they name. */
  tilesWithin?: boolean;
  /**
   * Optional hit-test for **consumer-attached** layers.
   *
   * Layers registered through `CanvasExtensionApi.registerLayer` or carried
   * in a `SurfaceContribution`'s `layers` are hit-tested last-registered-first,
   * then the `layers` map's, topmost painted first, all ahead of the kit's own
   * selection chrome. First non-null result wins; null means "I don't claim
   * this hit, try the next layer."
   *
   * An overlay (`Tool.overlay`, a contribution's `overlay`) is painted but
   * never hit-tested, so defining `hitTest` on one has no effect.
   *
   * Coordinates are world-space.
   */
  hitTest?: (
    worldX: number,
    worldY: number,
    data: TData,
    view: View,
    dims: Dims,
    /** Chrome-caps visibility predicate. When supplied, the layer must
     *  not return a hit from any chrome element whose id reports
     *  `false`. Absent → every element is hittable. */
    isVisible?: (id: string) => boolean,
  ) => import('../../affordances/types').LayerHit | null;
  /**
   * Called on every pointermove when no gesture is currently captured, so a
   * layer can track hover state. Coords are world-space, and the layer does
   * its own throttling.
   */
  onUncapturedMove?: (
    worldX: number,
    worldY: number,
    evt: PointerEvent,
    view: View,
    dims: Dims,
  ) => void;
  /** Called when the cursor leaves the canvas element. */
  onUncapturedLeave?: () => void;
}

/** Where one layer's commands landed in {@link drawLayers}' output,
 *  `[start, end)`, and the CPU milliseconds its `draw` took. A layer group's
 *  run is one span under the group's id. */
export interface LayerDrawSpan {
  id: string;
  start: number;
  end: number;
  buildMs: number;
}

function clockMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/**
 * Walk visible layers and concatenate their emitted DrawCommand arrays into
 * one flat list, ready to feed to `WeaselRenderer.render(commands)`.
 *
 * A layer whose `draw` throws is dropped for the frame and reported through
 * `onLayerError` — the rest of the frame still paints.
 *
 * `groups` brackets runs of consecutive layers so they composite as one — see
 * `LayerGroup`. `spans`, when passed, receives one {@link LayerDrawSpan} per
 * layer drawn. `retain` decides which unchanged layers the renderer keeps
 * as pixels between frames; `false` keeps none.
 */
export function drawLayers<TData>(
  layers: RenderLayer<TData>[],
  data: TData,
  visibility: Record<string, boolean>,
  order: string[] | undefined,
  view: View | undefined,
  dims: LayerDims,
  cache?: LayerCommandCache,
  onLayerError: (failure: LayerDrawFailure) => void = reportLayerFailure,
  groups?: readonly LayerGroup[],
  spans?: LayerDrawSpan[],
  retain: LayerRetainPolicy | false = DEFAULT_LAYER_RETAIN,
  /** The canvas's tiled layers, which draws every layer carrying `tiles` from them. Absent, they draw live. */
  tiles?: TileHost,
): DrawCommand[] {
  const layerById = new Map(layers.map((l) => [l.id, l]));
  const v = view ?? IDENTITY_VIEW;
  const out: DrawCommand[] = [];

  if (cache) {
    for (const id of [...cache.keys()]) {
      if (!layerById.has(id)) cache.delete(id);
    }
  }

  if (order) warnBadOrderIds(order, layerById);
  const groupOf = groupMembership(groups, order ? order.filter((id) => layerById.has(id)) : layerById.keys());
  const bracketed = new Set<LayerGroup>();
  let run: { group: LayerGroup; children: DrawCommand[]; buildMs: number } | null = null;

  const closeRun = () => {
    if (!run) return;
    const { group } = run;
    const start = out.length;
    const t0 = spans ? clockMs() : 0;
    for (const c of wrapGroup(run.group, run.children, v, dims, (error) => onLayerError({ layerId: group.id, error }))) out.push(c);
    spans?.push({ id: run.group.id, start, end: out.length, buildMs: run.buildMs + clockMs() - t0 });
    run = null;
  };

  for (const layer of paintedLayers(layers, visibility, order)) {
    if (!layer.deps) cache?.delete(layer.id);
    const t0 = spans ? clockMs() : 0;
    const cmds = tiledHere(layer) && tiles
      ? drawTiledLayer(layer, data, v, dims, tiles, onLayerError)
      : drawLayerOnce(layer, data, v, tiles && layer.tilesWithin && !layer.deps ? { ...dims, tiles: tilesUnder(tiles, layer.id) } : dims, cache, onLayerError, retain);
    const buildMs = spans ? clockMs() - t0 : 0;
    const group = groupOf?.get(layer.id);
    const composite = group?.composite;
    if (!cmds || (cmds.length === 0 && !(composite && isOwnComposite(composite) && !leavesUncovered(composite)))) {
      spans?.push({ id: layer.id, start: out.length, end: out.length, buildMs });
      continue;
    }

    if (run && run.group !== group) closeRun();
    if (!group) {
      const start = out.length;
      for (const c of cmds) out.push(c);
      spans?.push({ id: layer.id, start, end: out.length, buildMs });
      continue;
    }
    if (!run) {
      if (bracketed.has(group)) {
        warnLayersOnce(
          `[weasel] layer group "${group.id}" is not one run — another layer is drawn ` +
          'between its members, so it composites as more than one pass over more than ' +
          'one buffer. Move its members together in the layer order.',
        );
      }
      bracketed.add(group);
      run = { group, children: [], buildMs: 0 };
    }
    run.buildMs += buildMs;
    for (const c of cmds) run.children.push(c);
  }
  closeRun();
  tiles?.endFrame();

  return out;
}

/** Whether `layer` asks to be tiled and can be: a screen-space one draws live, warned once, with a tile host or without. */
function tiledHere<TData>(layer: RenderLayer<TData>): boolean {
  if (!layer.tiles) return false;
  if ((layer.space ?? 'world') !== 'screen') return true;
  warnLayersOnce(`[weasel] layer "${layer.id}" sets \`tiles\` but is screen-space, whose pixels do not stay put in the world; it draws live.`);
  return false;
}

/** `tiles` for the layers `layerId` draws, whose ids are its own to choose. */
function tilesUnder(tiles: LayerTiles, layerId: string): LayerTiles {
  return { layerFrame: (id, ...rest) => tiles.layerFrame(`${layerId}\n${id}`, ...rest) };
}

/** A tiled layer's frame, from its tiles, wrapped in the view its plane is seen through: `view`, for a layer with
 *  none. The frame's last tiled layer is followed by the host's `endFrame()`, which is the caller's. */
function drawTiledLayer<TData>(
  layer: RenderLayer<TData>, data: TData, view: View, dims: LayerDims, tiles: LayerTiles,
  onLayerError: (failure: LayerDrawFailure) => void,
): DrawCommand[] | undefined {
  try {
    const options = layer.tiles!;
    const plane = options.plane;
    const inner = plane ? plane.call(options, view) : view;
    let threw = false;
    const effects = effectsFor(layer, view, dims, (error) => {
      threw = true;
      onLayerError({ layerId: layer.id, error });
    });
    if (effects || threw || inner === null || (plane && !viewToMat3(inner).every(Number.isFinite))) {
      return drawLayerOnce(layer, data, view, dims, undefined, onLayerError, false, { effects });
    }
    const at: LayerDims = plane ? { ...dims, inPlane: true } : dims;
    const cmds = tiles.layerFrame(layer.id, options, inner, at, (v, d) => layer.draw(data, v, d), layer.deps?.(data, inner, at));
    return cmds.length === 0 ? [] : [{ kind: 'group', transform: viewToMat3(inner), children: cmds }];
  } catch (error) {
    onLayerError({ layerId: layer.id, error });
    return undefined;
  }
}

/**
 * Draw one layer and put its commands in the space its `space` declares:
 * world-space output wrapped in a `viewToMat3(view)` group, screen-space
 * output passed through.
 *
 * Anything rendering layers through a view goes through here.
 *
 * Given `tiles`, a layer that carries `tiles` of its own draws from them: a layer drawing layers of its own
 * passes the `dims.tiles` it was handed, having asked with `tilesWithin`.
 *
 * A `draw` that throws yields no commands, and `onLayerError` is told which
 * layer it was. The layer's cache entry goes with it, so the next frame is a
 * real re-attempt.
 */
export function drawOneLayer<TData>(
  layer: RenderLayer<TData>,
  data: TData,
  view: View,
  dims: LayerDims,
  cache?: LayerCommandCache,
  onLayerError: (failure: LayerDrawFailure) => void = reportLayerFailure,
  tiles?: LayerTiles,
): DrawCommand[] {
  if (!layer.deps) cache?.delete(layer.id);
  if (tiledHere(layer) && tiles) return drawTiledLayer(layer, data, view, dims, tiles, onLayerError) ?? [];
  return drawLayerOnce(layer, data, view, dims, cache, onLayerError, false) ?? [];
}

function drawLayerOnce<TData>(
  layer: RenderLayer<TData>,
  data: TData,
  view: View,
  dims: DrawDims,
  cache: LayerCommandCache | undefined,
  onLayerError: (failure: LayerDrawFailure) => void,
  retain: LayerRetainPolicy | false,
  resolved?: { effects: readonly Effect[] | undefined },
): DrawCommand[] | undefined {
  let cmds: DrawCommand[];
  try {
    cmds = layerCommands(layer, data, view, dims, cache);
  } catch (error) {
    cache?.delete(layer.id);
    onLayerError({ layerId: layer.id, error });
    return undefined;
  }
  if (cmds.length === 0) return [];
  const effects = resolved ? resolved.effects : effectsFor(layer, view, dims, (error) => onLayerError({ layerId: layer.id, error }));
  const kept = retain && cache ? retainedId(layer, cache, view, retain, effects !== undefined) : undefined;
  const marked = kept ? { retain: kept } : {};
  if ((layer.space ?? 'world') === 'screen') {
    if (effects) return [{ kind: 'group', effects, ...marked, children: cmds }];
    return kept ? [{ kind: 'group', ...marked, children: cmds }] : cmds;
  }
  return [{ kind: 'group', transform: viewToMat3(view), ...(effects ? { effects } : {}), ...marked, children: cmds }];
}

/**
 * One layer's own commands, from cache when its deps are unchanged.
 *
 * What is cached is the layer's raw output, before the space wrap above. The
 * wrap is a function of `view`, and a layer whose content does not depend on
 * the camera is entitled to leave `view` out of its deps — caching the wrapped
 * group would then serve a stale transform the moment the camera moved.
 */
function layerCommands<TData>(
  layer: RenderLayer<TData>,
  data: TData,
  view: View,
  dims: DrawDims,
  cache: LayerCommandCache | undefined,
): DrawCommand[] {
  if (!cache || !layer.deps) return layer.draw(data, view, dims);

  const deps = layer.deps(data, view, dims);
  const entry = cache.get(layer.id);
  if (entry && depsUnchanged(entry.deps, deps)) {
    entry.reused = true;
    return entry.cmds;
  }

  const cmds = layer.draw(data, view, dims);
  cache.set(layer.id, { deps, cmds, reused: false, view: entry?.view });
  return cmds;
}

/** Whether `b` matches `a` entry for entry under `Object.is` — how
 *  `RenderLayer.deps` is compared, and any cache keyed the same way. */
export function depsUnchanged(a: readonly unknown[], b: readonly unknown[]): boolean {
  return sameList(a, b, Object.is);
}
