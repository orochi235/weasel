/**
 * Which scene layers a view paints.
 *
 * A view's `layerVisibility` / `layerOrder` name render layers, and `<Canvas>`
 * paints a scene as one render layer per scene layer, keyed `scene:<layerId>`.
 * Picking, marquee and select-all ask about scene layers, so this is where one
 * namespace is read in terms of the other.
 */
import { getOwn } from '@weasel-js/registry';
import { isLayerPainted, paintedLayers, type RenderLayer } from 'core/layers/render';

const SCENE_LAYER = 'scene:';

/** The render-layer id a scene layer paints under. */
export function sceneLayerKey(layerId: string): string {
  return `${SCENE_LAYER}${layerId}`;
}

/** Per-view layer settings, in `<Canvas>`'s vocabulary. */
export interface ViewLayerPaint {
  /** Narrows the surface's stack before the other two apply. */
  layers?: (surface: readonly RenderLayer<unknown>[]) => readonly RenderLayer<unknown>[];
  layerVisibility?: Record<string, boolean>;
  layerOrder?: readonly string[];
}

/** The layers a view draws, in the order it draws them: what `drawLayers`
 *  would paint of whatever `layers` narrowed to. */
export function viewPaintedLayers(
  surface: readonly RenderLayer<unknown>[],
  view: ViewLayerPaint,
): readonly RenderLayer<unknown>[] {
  const narrowed = view.layers ? view.layers(surface) : surface;
  return paintedLayers(narrowed, view.layerVisibility ?? {}, view.layerOrder);
}

export function sceneCarrierId(has: (id: string) => boolean, layerId: string): string | undefined {
  const own = sceneLayerKey(layerId);
  if (has(own)) return own;
  return has('scene') ? 'scene' : undefined;
}

/** Where the topmost carrier of the scene layer is drawn. */
export function sceneLayerRank(
  drawn: readonly RenderLayer<unknown>[], layerId: string, surface = drawn,
): number | undefined {
  const carrier = sceneCarrierId((id) => surface.some((layer) => layer.id === id), layerId);
  for (let at = drawn.length - 1; at >= 0; at--) if (drawn[at]?.id === carrier) return at;
  return undefined;
}

/** `gate` asked at most once per layer: one pick walk's or area query's snapshot of it, which the next walk takes
 *  afresh. A walk asks its gate once per candidate, and a view's answers by reading what it draws. */
export function gateSnapshot(gate: (layerId: string) => boolean): (layerId: string) => boolean {
  const seen = new Map<string, boolean>();
  return (layerId) => {
    let painted = seen.get(layerId);
    if (painted === undefined) {
      painted = gate(layerId);
      seen.set(layerId, painted);
    }
    return painted;
  };
}

/**
 * The root's gate answering "does this scene layer reach the screen", rebuilt
 * only when the surface's stack or its settings change. Each call reads live
 * visibility and any layer selector afresh.
 *
 * A scene layer is painted when the render layer carrying it is: its own
 * `scene:<id>`, or the bundled `scene` layer an adapter without layers gets.
 * A surface carrying neither paints the scene some other way, which is not
 * this gate's to judge, so it passes.
 */
export function createSceneLayerGate(): (
  surface: readonly RenderLayer<unknown>[],
  view: ViewLayerPaint,
) => (layerId: string) => boolean {
  let last: { inputs: readonly unknown[]; gate: (layerId: string) => boolean } | null = null;
  return (surface, view) => {
    const inputs = [surface, view.layers, view.layerVisibility, view.layerOrder];
    if (last && last.inputs.every((v, i) => v === inputs[i])) return last.gate;
    const byId = new Map(surface.map((layer) => [layer.id, layer]));
    const ordered = view.layerOrder ? new Set(view.layerOrder) : null;
    const visibility = view.layerVisibility ?? {};
    const hasCarrier = (id: string) => byId.has(id);
    const gate = (layerId: string): boolean => {
      const carrier = sceneCarrierId(hasCarrier, layerId);
      if (carrier === undefined) return true;
      if (view.layers) return viewPaintedLayers(surface, view).some((layer) => layer.id === carrier);
      return (!ordered || ordered.has(carrier)) && isLayerPainted(byId.get(carrier)!, visibility, undefined);
    };
    last = { inputs, gate };
    return gate;
  };
}

/**
 * Each scene layer's place, back to front, in `drawn`: what a view paints of `surface`, in its order. Null
 * where that is the surface's own order, which a pick already answers in, and for a bundled `scene` layer.
 */
export function sceneLayerRanks(
  surface: readonly RenderLayer<unknown>[], drawn: readonly RenderLayer<unknown>[],
): ReadonlyMap<string, number> | null {
  const at = new Map(surface.map((l, i) => [l.id, i]));
  const ranks = new Map<string, number>();
  let last = -1;
  let moved = false;
  drawn.forEach((l, i) => {
    if (!l.id.startsWith(SCENE_LAYER)) return;
    const place = at.get(l.id) ?? -1;
    if (place < last) moved = true;
    last = place;
    ranks.set(l.id.slice(SCENE_LAYER.length), i);
  });
  return moved ? ranks : null;
}

/** Scene layers in the order a view paints them, for a view that walks the
 *  scene itself rather than a render-layer stack. Keyed as `<SceneCanvas>`
 *  keys them, so one map serves both. */
export function paintedSceneLayers<T extends { id: string }>(
  layers: readonly T[],
  view: Pick<ViewLayerPaint, 'layerVisibility' | 'layerOrder'>,
): readonly T[] {
  const { layerVisibility, layerOrder } = view;
  if (layerVisibility === undefined && layerOrder === undefined) return layers;
  const sequence = layerOrder
    ? [...new Set(layerOrder)]
      .map((key) => layers.find((l) => sceneLayerKey(l.id) === key))
      .filter((l): l is T => l !== undefined)
    : layers;
  return sequence.filter((l) => (layerVisibility ? getOwn(layerVisibility, sceneLayerKey(l.id)) : undefined) !== false);
}
