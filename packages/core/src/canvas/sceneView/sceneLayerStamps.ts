/**
 * What a cached scene layer is keyed by (`SceneSlotConfig.cache`): a stamp per scene layer that
 * moves whenever anything the layer paints from may have changed, read off the scene's touched-ids
 * feed so an edit to one layer leaves the others' stamps where they were.
 */
import { bitmapNameGeneration } from '@weasel-js/renderer';
import { lateContentGeneration } from '../frame/lateContent';
import { markerGeneration } from '@weasel-js/stroke';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { LayerDims, RenderLayer } from 'core/layers/render';
import { chromeStateFrom, debugRecordsNodes, lodStateOf } from '../nodeDraw/drawEnvelope';
import type { LodState } from '../lod/lodState';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';

/** A stamp that equals no other, for a layer whose paint cannot be keyed this frame. */
const fresh = (): readonly unknown[] => [{}];

/**
 * Each scene layer's stamp: equal across two frames only when no node on the layer, nor anything
 * it paints from, changed between them. A change that names no node (`changesSince` answering
 * `'unknown'`) or reorders the roots moves every layer's; a node with
 * live animated paint (`overrides`) leaves its layer unkeyable, since its paint moves with the clock.
 */
export function createSceneLayerStamps<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  overrides?: PaintOverrides,
): (layer: string) => readonly unknown[] {
  const revs = new Map<string, number>();
  const bump = (layer: string | undefined) => { if (layer !== undefined) revs.set(layer, (revs.get(layer) ?? 0) + 1); };
  /** Each node's layer as last seen, so a node that leaves a layer, or the scene, moves the stamp of the layer it was on. */
  const layerOf = new Map<NodeId, string>();
  let all = 0;
  let token: number | undefined;
  const catchUp = () => {
    const changed = scene.changesSince(token);
    token = changed.token;
    if (changed.ids === 'unknown') {
      // The first look, or a change that names no node: start over from the whole scene.
      all++;
      revs.clear();
      layerOf.clear();
      for (const node of scene.nodes.values()) layerOf.set(node.id, node.layer);
      return;
    }
    for (const id of changed.ids) {
      bump(layerOf.get(id));
      const node = scene.get(id);
      if (node === undefined) { layerOf.delete(id); continue; }
      layerOf.set(id, node.layer);
      bump(node.layer);
    }
    // The roots' order runs across every layer's roots.
    for (const parent of changed.parents) if (parent === null) all++; else bump(layerOf.get(parent));
  };
  const animated = (layer: string): boolean => {
    const colors = overrides?.colorOverrides;
    const trims = overrides?.trimOverrides;
    if (!colors && !trims) return false;
    return scene.nodesOnLayer(layer as TLayer).some((n) => colors?.has(n.id) === true || trims?.has(n.id) === true);
  };
  return (layer) => {
    catchUp();
    if (animated(layer)) return fresh();
    return [all, revs.get(layer) ?? 0, scene.overrides.getGeneration(), markerGeneration(),
      lateContentGeneration(), bitmapNameGeneration(),
      overrides?.colorOverrides?.version(), overrides?.trimOverrides?.version()];
  };
}

function* take<T>(from: Iterable<T>, n: number): Iterable<T> {
  for (const x of from) {
    if (n-- <= 0) return;
    yield x;
  }
}

/** Which built layer the cache entry under an id came from: a slot rebuilt with other functions keys anew. */
let built = 0;

/**
 * A cached scene layer's deps: its stamp, the ids a gesture ghosts, and what its paint reads of the
 * view — the zoom and density always, its position and size too where a cull reads them or `readsPlace`
 * says something else does: a `postProcess`, or a parallax layer, whose plane any layer may be drawn, clipped, or
 * copied through. Any other pan is the renderer's to move.
 */
export function sceneLayerDeps(
  stampOf: (layer: string) => readonly unknown[], layer: string, hideIds: () => Set<string> | null,
  culls: (dims: LayerDims) => boolean, readsPlace: () => boolean, lodState?: LodState,
): NonNullable<RenderLayer<unknown>['deps']> {
  const own = ++built;
  return (data, view, dims) => {
    // A debug overlay records each node as it is painted, which a kept frame would skip.
    if (debugRecordsNodes(data)) return [{}];
    // So does a node between two rungs, until it settles.
    const state = lodStateOf(lodState, data);
    if (state?.fading?.()) return [{}];
    const hidden = hideIds();
    // A container drawn as one item may still show what is selected in it.
    const folded = state !== undefined && [...take(state.skipping(), 1)].length > 0;
    const selected = folded ? JSON.stringify(chromeStateFrom(data)?.selection ?? []) : '';
    const place = culls(dims) || readsPlace() ? [view.x, view.y, dims.width, dims.height] : [];
    return [own, ...stampOf(layer), hidden ? JSON.stringify([...hidden].sort()) : '', selected, view.scale.x, view.scale.y, dims.dpr, ...place];
  };
}
