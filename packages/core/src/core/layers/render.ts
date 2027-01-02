import { isOwnComposite, leavesUncovered, viewToMat3, type DrawCommand, type Effect } from '@weasel-js/renderer';
import { IDENTITY_VIEW } from 'core/viewport/view';
import type { View } from '@weasel-js/geom';
import { readEffects, groupMembership, wrapGroup, type LayerEffects, type LayerGroup } from './layerGroup';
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
import { paintedLayers, passesLayerGate } from './layerVisibility';
import { layerAfterGate } from './gateLayer';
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

  let deferred: LayerDrawSpan[] | undefined;

  const closeRun = () => {
    if (!run) return;
    const { group } = run;
    const start = out.length;
    const t0 = spans ? clockMs() : 0;
    if (run.draws) for (const c of wrapGroup(run.group, run.children, v, dims, (error) => onLayerError({ layerId: group.id, error, stage: 'effects', owner: 'group' }))) out.push(c);
    spans?.push({ id: run.group.id, start, end: out.length, buildMs: run.buildMs + clockMs() - t0, members: run.members });
    if (deferred && spans) {
      for (const span of deferred) {
        span.start = span.end = out.length;
        spans.push(span);
      }
      deferred = undefined;
    }
    run = null;
  };

  for (const layer of paintedLayers(layers, visibility, order, undefined, onLayerError)) {
    const group = groupOf?.get(layer.id);
    const composite = group?.composite;
    const requireCoverage = !!composite && isOwnComposite(composite) && !leavesUncovered(composite);
    const t0 = spans ? clockMs() : 0;
    const cmds = drawTiledOrLive(layer, data, v, dims, cache, onLayerError, retain, tiles, requireCoverage);
    const buildMs = spans ? clockMs() - t0 : 0;
    const draws = cmds != null && (cmds.length > 0 || requireCoverage);
    if (!draws && (!spans || !group || (run && run.group !== group))) {
      if (spans) {
        const span = { id: layer.id, start: out.length, end: out.length, buildMs };
        if (run) (deferred ??= []).push(span);
        else spans.push(span);
      }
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
      run = { group, children: [], buildMs: 0, draws: false };
    }
    run.buildMs += buildMs;
    if (spans) (run.members ??= []).push({ id: layer.id, buildMs });
    if (draws) {
      if (!run.draws) {
        if (bracketed.has(group)) {
          warnLayersOnce(
            `[weasel] layer group "${group.id}" is not one run — another layer is drawn ` +
            'between its members, so it composites as more than one pass over more than ' +
            'one buffer. Move its members together in the layer order.',
          );
        }
        bracketed.add(group);
      }
      run.draws = true;
      for (const c of cmds) run.children.push(c);
    }
  }
  closeRun();
  tiles?.endFrame();

  return out;
}

function tilesUnder(tiles: LayerTiles, layerId: string, requireCoverage: boolean): LayerTiles {
  return {
    layerFrame: (id, options, view, dims, draw, deps, coverage) =>
      tiles.layerFrame(`${layerId}\n${id}`, options, view, dims, draw, deps, requireCoverage || coverage),
  };
}

function drawFromTiles<TData>(
  layer: RenderLayer<TData>, options: TileOptions, data: TData, view: View, dims: DrawDims, tiles: LayerTiles,
  deps: RenderLayer<TData>['deps'], requireCoverage: boolean,
): DrawCommand[] | undefined {
  const plane = options.plane;
  const inner = plane ? plane.call(options, view) : view;
  if (inner === null || (plane && !viewToMat3(inner).every(Number.isFinite)) || options.live?.call(options, data)) return;
  const at: DrawDims = plane ? { ...dims, inPlane: true } : dims;
  const cmds = tiles.layerFrame(layer.id, options, inner, at, (v, d) => layer.draw(data, v, d), deps?.call(layer, data, inner, at), requireCoverage);
  return cmds.length === 0 ? [] : [{ kind: 'group', transform: viewToMat3(inner), children: cmds }];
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
  if (!passesLayerGate(layer, onLayerError)) return [];
  return drawTiledOrLive(layer, data, view, dims, cache, onLayerError, false, tiles) ?? [];
}

function drawTiledOrLive<TData>(
  layer: RenderLayer<TData>, data: TData, view: View, dims: DrawDims, cache: LayerCommandCache | undefined,
  onLayerError: (failure: LayerDrawFailure) => void, retain: LayerRetainPolicy | false, tiles: LayerTiles | undefined,
  requireCoverage = false,
): DrawCommand[] | undefined {
  let deps: RenderLayer<TData>['deps'];
  let options: TileOptions | undefined;
  let space: RenderLayer<TData>['space'];
  let childDims: DrawDims;
  try {
    if (layer.visible) layer = layerAfterGate(layer);
    deps = layer.deps;
    options = layer.tiles;
    space = layer.space;
    const tiled = options && space !== 'screen' && tiles;
    childDims = !tiled && tiles && !deps && layer.tilesWithin
      ? { ...dims, tiles: tilesUnder(tiles, layer.id, requireCoverage) }
      : dims.tiles ? { ...dims, tiles: undefined } : dims;
  } catch (error) {
    cache?.delete(layer.id);
    onLayerError({ layerId: layer.id, error, stage: 'draw', owner: 'layer' });
    return;
  }
  if (!deps) cache?.delete(layer.id);
  if (options && space === 'screen') {
    warnLayersOnce(`[weasel] layer "${layer.id}" sets \`tiles\` but is screen-space, whose pixels do not stay put in the world; it draws live.`);
  }
  let effectsFailed = false;
  let effects: readonly Effect[] | undefined;
  try {
    effects = readEffects(layer, view, childDims);
  } catch (error) {
    effectsFailed = true;
    onLayerError({ layerId: layer.id, error, stage: 'effects', owner: 'layer' });
  }

  const tileOptions = space === 'screen' ? undefined : options;
  let cmds: DrawCommand[];
  let kept: string | undefined;
  try {
    if (tileOptions && tiles && !effects && !effectsFailed) {
      const commands = drawFromTiles(layer, tileOptions, data, view, childDims, tiles, deps, requireCoverage);
      if (commands !== undefined) return commands;
    }
    // A tile-wide key cannot describe edits in the damage feed.
    const commandCache = deps && !(tileOptions && tiles) && !options?.damage ? cache : undefined;
    cmds = layerCommands(layer, data, view, childDims, commandCache, deps);
    if (cmds.length === 0) return [];
    kept = retain && commandCache ? retainedId(layer, commandCache, view, retain, effects !== undefined) : undefined;
  } catch (error) {
    cache?.delete(layer.id);
    onLayerError({ layerId: layer.id, error, stage: 'draw', owner: 'layer' });
    return;
  }
  const marked = kept ? { retain: kept } : {};
  if (space === 'screen') {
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
  readDeps: RenderLayer<TData>['deps'],
): DrawCommand[] {
  if (!cache || !readDeps) return layer.draw(data, view, dims);

  const deps = readDeps.call(layer, data, view, dims);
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
