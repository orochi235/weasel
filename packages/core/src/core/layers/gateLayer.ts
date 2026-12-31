/**
 * `RenderLayer` wrapper that conditionally emits draw commands based on a
 * predicate.
 *
 * A rule that chrome-caps can express belongs there, where `chromeVisibility`
 * and a tool's `hides` can reach it by id. This is for layers outside its
 * vocabulary.
 */
import type { RenderLayer } from './render';

/** Options for `gateLayer`. */
export interface GateLayerOptions<TData> {
  /** The wrapped layer. Everything but `draw`, `hitTest`, `deps`, and `tiles`
   *  flows through unchanged. */
  layer: RenderLayer<TData>;
  /** Returns `true` to render the layer this frame, `false` to skip. */
  visible: () => boolean;
}

const layerKeys = [
  'id', 'label', 'draw', 'deps', 'defaultVisible', 'alwaysOn', 'space', 'subscribe', 'effects',
  'retain', 'tiles', 'tilesWithin', 'hitTest', 'onUncapturedMove', 'onUncapturedLeave',
] as const satisfies readonly (keyof RenderLayer<unknown>)[];

type LayerKey = keyof RenderLayer<unknown>;
type CompleteKeys = Exclude<LayerKey, typeof layerKeys[number]> extends never ? readonly LayerKey[] : never;

/** Wrap a render layer so it only draws, and is only hit, while `visible()`
 *  is true. The predicate is consulted per frame. */
export function gateLayer<TData>(opts: GateLayerOptions<TData>): RenderLayer<TData> {
  const { layer, visible } = opts;
  const wrapped: RenderLayer<TData> = {
    draw: (data, view, dims) => (visible() ? layer.draw(data, view, dims) : []),
    get id() { return layer.id; },
    get label() { return layer.label; },
    get tiles() {
      const tiles = layer.tiles;
      if (!tiles) return undefined;
      try {
        return visible() ? tiles : undefined;
      } catch {
        // The live draw reports a failed predicate under the layer's id.
        return undefined;
      }
    },
  };
  if (layer.deps) wrapped.deps = (data, view, dims) => [visible(), ...layer.deps!(data, view, dims)];
  if (layer.hitTest) wrapped.hitTest = (...args) => (visible() ? layer.hitTest!(...args) : null);
  const bound = new WeakMap<WeakKey, unknown>();
  for (const key of layerKeys satisfies CompleteKeys) {
    if (Object.hasOwn(wrapped, key) || key === 'deps' || key === 'hitTest') continue;
    Object.defineProperty(wrapped, key, {
      enumerable: true,
      get() {
        // Prototype methods and accessors are part of the source layer.
        const value: unknown = Reflect.get(layer, key);
        if (typeof value !== 'function') return value;
        const existing = bound.get(value);
        if (existing) return existing;
        const method = value.bind(layer);
        bound.set(value, method);
        return method;
      },
    });
  }
  return wrapped;
}
