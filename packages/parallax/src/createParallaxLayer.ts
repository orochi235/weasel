import { drawOneLayer, paintedLayers, subscribeToSources, type RenderLayer } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import { deriveParallaxView, type ParallaxOptions } from '@weasel-js/core';
import { frozenOpts, isParallaxSource, type ParallaxSource } from './createParallaxPlane';

/** Options for `createParallaxLayer`. */
export interface CreateParallaxLayerOptions<TData> {
  id: string;
  label: string;
  /** Layers re-rendered through the derived inner view. */
  source: RenderLayer<TData>[];
  /** Visibility overrides by source layer id. */
  layerVisibility?: Record<string, boolean>;
  /** The complete list of source layer ids to draw, bottom first. */
  layerOrder?: readonly string[];
  /** How the plane tracks the camera. Pass a `ParallaxSource` (such as
   *  `createParallaxPlane`) to change it after the layer is built — an
   *  animator tweening `pan` or `zoom` writes the plane, not the layer. Plain
   *  opts are copied when the layer is built. */
  parallax: ParallaxOptions | ParallaxSource;
  /** Where the camera view comes from. Defaults to the view the Canvas hands
   *  the layer — the `view` prop. A consumer running a 60 Hz camera through
   *  refs pins that prop to identity, and would otherwise get identity back
   *  for every `pan` value and a backdrop that never moves. */
  getOuterView?: () => View;
}

/**
 * Wrap source RenderLayers in a parallax plane. The plane's inner view is
 * derived from the camera view per {@link deriveParallaxView}; each source
 * layer is drawn through it by `drawOneLayer`, so a `space: 'world'` source
 * gets the inner view's transform and a `space: 'screen'` one does not. The
 * plane itself is emitted as `space: 'screen'` — its children already carry
 * whatever transform they need, and the outer Canvas must add none.
 *
 * What this draws is paint: pointer events target the camera's view. Content
 * that should be clickable belongs on a scene layer carrying `parallax`
 * instead, which `<SceneCanvas>` renders and picks through the same view.
 *
 * A source with `tiles` is kept as a tile pyramid in the plane's world: a pan slides
 * its tiles rather than staling them. Its `deps` and `damage` say when it changed.
 *
 * A plane so deep, or zoomed so far, that its view has no finite transform
 * is infinitely far away: its world sources draw nothing.
 *
 * **Screen-space source layers don't compose meaningfully** — they ignore
 * the derived view by definition. Same constraint as `createViewportLayer`.
 */
export function createParallaxLayer<TData>(
  opts: CreateParallaxLayerOptions<TData>,
): RenderLayer<TData> {
  const { id, label, source, parallax, getOuterView, layerVisibility, layerOrder } = opts;
  // Fixed opts are copied here, so editing the object passed in never moves the plane at some unrelated repaint.
  const fixed = isParallaxSource(parallax) ? undefined : frozenOpts(parallax);
  const read = isParallaxSource(parallax) ? () => parallax.get() : () => fixed!;
  const shown = () => paintedLayers(source, layerVisibility ?? {}, layerOrder);
  const fromSources = subscribeToSources(source);
  return {
    id,
    label,
    space: 'screen',
    // Read live: a gated source stops being tiled while it is hidden.
    get tilesWithin() { return shown().some((layer) => layer.tiles !== undefined); },
    subscribe: isParallaxSource(parallax)
      ? (listener) => {
        const offSources = fromSources(listener);
        const offPlane = parallax.subscribe(listener);
        return () => { offSources(); offPlane(); };
      }
      : fromSources,
    draw: (data, outer, dims) => {
      const inner = deriveParallaxView(getOuterView?.() ?? outer, read());
      const far = !reachable(inner);
      return shown().flatMap((layer) => (far && (layer.space ?? 'world') === 'world' ? [] : drawOneLayer(layer, data, inner, dims, undefined, undefined, dims.tiles)));
    },
  };
}

/** Whether the transform a world layer is drawn through for `v` is finite. */
function reachable(v: View): boolean {
  return [v.x, v.y, v.x * v.scale.x, v.y * v.scale.y].every(Number.isFinite);
}
