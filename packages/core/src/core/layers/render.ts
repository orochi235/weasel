import { isOwnComposite, leavesUncovered, viewToMat3, type DrawCommand, type Effect } from '@weasel-js/renderer';
import { IDENTITY_VIEW, type View } from 'core/viewport/view';
import { effectsFor, groupMembership, wrapGroup, type LayerEffects, type LayerGroup } from './layerGroup';
import { warnLayersOnce, warnBadOrderIds } from './unknownOrderIds';
import { DEFAULT_LAYER_RETAIN, retainedId, type LayerRetainPolicy } from './retain';
import type { RenderLayer } from './renderLayer';
import type { Dims, LayerDims } from './dims';
import type { TileHost } from './tileHost';
import type { DrawDims, LayerTiles, TileOptions } from './tiles';
import { sameList } from '@weasel-js/registry';

export type { Dims, DrawDims, LayerDims, LayerTiles, LayerEffects, LayerGroup, LayerRetainPolicy, RenderLayer };
export { DEFAULT_LAYER_RETAIN };
export { subscribeToSources, liveSources, type LiveSources, type MaybeRedrawSource, type RedrawSource } from './redrawSource';
export { isLayerVisible, isLayerPainted, paintedLayers } from './layerVisibility';
import { paintedLayers } from './layerVisibility';
import { reportLayerFailure, type LayerDrawFailure } from './layerFailure';

export type { LayerDrawFailure };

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

/** Where one layer's commands landed in {@link drawLayers}' output,
 *  `[start, end)`, and the CPU milliseconds its `draw` took. A layer group's
 *  run is one span under the group's id. */
export interface LayerDrawSpan {
  id: string;
  start: number;
  end: number;
  buildMs: number;
  members?: { id: string; buildMs: number }[];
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
  try {
    return walkLayers(layers, data, visibility, order, view, dims, cache, onLayerError, groups, spans, retain, tiles);
  } catch (e) {
    // A frame that throws leaves the tiles as they were: the layers it never reached keep theirs.
    tiles?.abandonFrame?.();
    throw e;
  }
}

function walkLayers<TData>(
  layers: RenderLayer<TData>[], data: TData, visibility: Record<string, boolean>, order: string[] | undefined,
  view: View | undefined, dims: LayerDims, cache: LayerCommandCache | undefined,
  onLayerError: (failure: LayerDrawFailure) => void, groups: readonly LayerGroup[] | undefined,
  spans: LayerDrawSpan[] | undefined, retain: LayerRetainPolicy | false, tiles: TileHost | undefined,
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
  let run: { group: LayerGroup; children: DrawCommand[]; buildMs: number; draws: boolean; members?: LayerDrawSpan["members"] } | null = null;

  const closeRun = () => {
    if (!run) return;
    const { group } = run;
    const start = out.length;
    const t0 = spans ? clockMs() : 0;
    if (run.draws) for (const c of wrapGroup(run.group, run.children, v, dims, (error) => onLayerError({ layerId: group.id, error }))) out.push(c);
    spans?.push({ id: run.group.id, start, end: out.length, buildMs: run.buildMs + clockMs() - t0, members: run.members });
    run = null;
  };

  for (const layer of paintedLayers(layers, visibility, order)) {
    if (!layer.deps) cache?.delete(layer.id);
    const t0 = spans ? clockMs() : 0;
    const cmds = drawTiledOrLive(layer, data, v, dims, cache, onLayerError, retain, tiles);
    const buildMs = spans ? clockMs() - t0 : 0;
    const group = groupOf?.get(layer.id);
    const composite = group?.composite;
    const draws = cmds != null && (cmds.length > 0 || (composite && isOwnComposite(composite) && !leavesUncovered(composite)));
    if (!draws && (!spans || !group || (run && run.group !== group))) {
      spans?.push({ id: layer.id, start: out.length, end: out.length, buildMs });
      continue;
    }
    if (run && run.group !== group) closeRun();
    if (!group) {
      const start = out.length;
      for (const c of cmds ?? []) out.push(c);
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
      run = { group, children: [], buildMs: 0, draws: false };
    }
    run.buildMs += buildMs;
    if (spans) (run.members ??= []).push({ id: layer.id, buildMs });
    if (draws) {
      run.draws = true;
      for (const c of cmds) run.children.push(c);
    }
  }
  closeRun();
  tiles?.endFrame();

  return out;
}

/** A screen-space layer draws live and warns once, whether or not there is a tile host. */
function tileOptionsFor<TData>(layer: RenderLayer<TData>): TileOptions | undefined {
  const options = layer.tiles;
  if (!options || layer.space !== 'screen') return options;
  warnLayersOnce(`[weasel] layer "${layer.id}" sets \`tiles\` but is screen-space, whose pixels do not stay put in the world; it draws live.`);
  return undefined;
}

/** `tiles` for the layers `layerId` draws, whose ids are its own to choose. */
function tilesUnder(tiles: LayerTiles, layerId: string): LayerTiles {
  return { layerFrame: (id, ...rest) => tiles.layerFrame(`${layerId}\n${id}`, ...rest) };
}

/** A tiled layer's frame, from its tiles, wrapped in the view its plane is seen through: `view`, for a layer with
 *  none. The frame's last tiled layer is followed by the host's `endFrame()`, which is the caller's. */
function drawTiledLayer<TData>(
  layer: RenderLayer<TData>, options: TileOptions, data: TData, view: View, dims: LayerDims, tiles: LayerTiles,
  onLayerError: (failure: LayerDrawFailure) => void,
): DrawCommand[] | undefined {
  try {
    const plane = options.plane;
    const inner = plane ? plane.call(options, view) : view;
    let threw = false;
    const effects = effectsFor(layer, view, dims, (error) => {
      threw = true;
      onLayerError({ layerId: layer.id, error });
    });
    if (effects || threw || inner === null || (plane && !viewToMat3(inner).every(Number.isFinite)) || options.live?.call(options, data)) {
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
  return drawTiledOrLive(layer, data, view, dims, cache, onLayerError, false, tiles) ?? [];
}

/** `layer` from its own tiles when it has them and `tiles` is there to keep them, and drawn live otherwise. */
function drawTiledOrLive<TData>(
  layer: RenderLayer<TData>, data: TData, view: View, dims: DrawDims, cache: LayerCommandCache | undefined,
  onLayerError: (failure: LayerDrawFailure) => void, retain: LayerRetainPolicy | false, tiles: LayerTiles | undefined,
): DrawCommand[] | undefined {
  const options = tileOptionsFor(layer);
  if (options && tiles) return drawTiledLayer(layer, options, data, view, dimsFor(layer, dims, undefined), tiles, onLayerError);
  // A tiled layer's `deps` say when every tile stales; beside a `damage`, which reports the rest, they are not all its
  // drawing reads, so drawn live it is drawn afresh rather than kept by them.
  return drawLayerOnce(layer, data, view, dimsFor(layer, dims, tiles), options?.damage ? undefined : cache, onLayerError, retain);
}

/** `dims` as `layer`'s `draw` is handed them: `tiles` under the layer's own id when it asked with `tilesWithin`,
 *  and otherwise none, though `dims` be those of a layer that did ask. */
function dimsFor<TData>(layer: RenderLayer<TData>, dims: DrawDims, tiles: LayerTiles | undefined): DrawDims {
  if (tiles && layer.tilesWithin && !layer.deps) return { ...dims, tiles: tilesUnder(tiles, layer.id) };
  return dims.tiles ? { ...dims, tiles: undefined } : dims;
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

  const snapshot = deps.slice();
  const cmds = layer.draw(data, view, dims);
  cache.set(layer.id, { deps: snapshot, cmds, reused: false, view: entry?.view });
  return cmds;
}

/** Whether `b` matches `a` entry for entry under `Object.is` — how
 *  `RenderLayer.deps` is compared, and any cache keyed the same way. */
export function depsUnchanged(a: readonly unknown[], b: readonly unknown[]): boolean {
  return sameList(a, b, Object.is);
}
