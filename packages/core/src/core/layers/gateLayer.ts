/**
 * `RenderLayer` wrapper that conditionally emits draw commands based on a
 * predicate.
 *
 * A rule that chrome-caps can express belongs there, since it gates the
 * hit-test as well as the paint. This is for layers outside its vocabulary.
 */
import { subscribeToSources, type RenderLayer } from './render';

/** Options for `gateLayer`. */
export interface GateLayerOptions<TData> {
  /** The wrapped layer. Everything but `draw`, `hitTest`, `deps`, and `tiles`
   *  flows through unchanged. */
  layer: RenderLayer<TData>;
  /** Returns `true` to render the layer this frame, `false` to skip. */
  visible: () => boolean;
}

/** Wrap a render layer so it only draws, and is only hit, while `visible()`
 *  is true. The predicate is consulted per frame. */
export function gateLayer<TData>(opts: GateLayerOptions<TData>): RenderLayer<TData> {
  const { layer, visible } = opts;
  const wrapped: RenderLayer<TData> = {
    ...layer,
    draw: (data, view, dims) => (visible() ? layer.draw(data, view, dims) : []),
  };
  // Each method is called on `layer`, and a class layer's prototype methods, which the spread skips, are carried.
  if (layer.deps) wrapped.deps = (data, view, dims) => [visible(), ...layer.deps!(data, view, dims)];
  if (layer.hitTest) wrapped.hitTest = (...args) => (visible() ? layer.hitTest!(...args) : null);
  if (layer.subscribe) wrapped.subscribe = subscribeToSources([layer]);
  if (layer.onUncapturedMove) wrapped.onUncapturedMove = (...args) => layer.onUncapturedMove!(...args);
  if (layer.onUncapturedLeave) wrapped.onUncapturedLeave = () => layer.onUncapturedLeave!();
  // A tiled layer paints from its tiles without calling `draw`, so a hidden one must stop being tiled.
  const { tiles } = layer;
  if (tiles) Object.defineProperty(wrapped, 'tiles', { get: () => (visible() ? tiles : undefined), enumerable: true });
  return wrapped;
}
