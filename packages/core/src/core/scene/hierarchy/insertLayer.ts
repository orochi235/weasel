import type { LayerRecord } from '../layers/layerTypes';

/**
 * The layer a new top-level node goes on: the first that is unlocked and shown, else the first
 * unlocked, since a locked layer refuses an insert, else the first. `undefined` for a scene with
 * no layers. Every writer that places a node with no parent and no layer of its own defaults here.
 */
export function insertLayerOf<TLayer extends string>(scene: { readonly layers: readonly LayerRecord<TLayer>[] }): TLayer | undefined {
  const { layers } = scene;
  return (layers.find((l) => !l.locked && l.visible) ?? layers.find((l) => !l.locked) ?? layers[0])?.id;
}

/**
 * The layer a new child of a node on `layer` goes on: `layer` itself when it is unlocked, else the first
 * layer above it that is unlocked and shown, since a child may not sit below its parent and a locked layer
 * refuses an insert; else `layer`, whose refusal then stands.
 */
export function childInsertLayerOf<TLayer extends string>(
  scene: { readonly layers: readonly LayerRecord<TLayer>[] },
  layer: TLayer,
): TLayer {
  const { layers } = scene;
  const at = layers.findIndex((l) => l.id === layer);
  if (at < 0 || !layers[at]!.locked) return layer;
  return layers.slice(at + 1).find((l) => !l.locked && l.visible)?.id ?? layer;
}

/** The lowest of `layers` in `scene`'s stacking, or `undefined` for none it has. */
export function lowestLayerOf<TLayer extends string>(
  scene: { readonly layers: readonly LayerRecord<TLayer>[] },
  layers: Iterable<TLayer>,
): TLayer | undefined {
  const named = new Set(layers);
  return scene.layers.find((l) => named.has(l.id))?.id;
}
