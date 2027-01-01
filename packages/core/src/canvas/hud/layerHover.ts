import { useEffect, useRef } from 'react';
import { paintedLayers, type Dims, type RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { SurfaceInputHandlers } from '../surface/useSurfaceInput';
import { NO_LAYER_VISIBILITY } from '../layers/useExtraLayers';

/** Where a hover lands, as of the render that built the handlers. */
export interface HoverFrame {
  viewRef: { readonly current: View };
  toWorld: (clientX: number, clientY: number) => [number, number] | null;
  layerVisibility: Record<string, boolean> | undefined;
  layerOrder: string[] | undefined;
  dims: Dims;
}

type Layer = RenderLayer<unknown>;

/** The painted stack hover is delivered to: what the paint resolver draws, so a duplicated id is
 *  its last instance and a hidden or unlisted layer is absent. */
function hoverStack(layers: readonly Layer[], frame: Pick<HoverFrame, 'layerVisibility' | 'layerOrder'>): Layer[] {
  return paintedLayers(layers, frame.layerVisibility ?? NO_LAYER_VISIBILITY, frame.layerOrder);
}

/** Tell each layer in `heard` that the stack no longer paints a leave, once, and forget it. */
function leaveUnpainted(heard: Set<Layer>, painted: readonly Layer[]): void {
  if (heard.size === 0) return;
  const now = new Set(painted);
  for (const layer of [...heard]) {
    if (now.has(layer)) continue;
    heard.delete(layer);
    layer.onUncapturedLeave?.();
  }
}

/**
 * Deliver an uncaptured hover, and the pointer leaving, to every painted layer that asks.
 *
 * The canvas remembers which layers have heard a move. One the stack stops painting (hidden,
 * dropped from the order, removed, or replaced by another object) hears one leave and is
 * forgotten, on the next move or as soon as the committed stack changes, so its hover clears
 * with the pointer standing still. A canvas leave reaches the layers that heard a move and those
 * painted now, never a hidden layer that heard nothing.
 */
export function useLayerHover(
  layers: readonly Layer[],
  frame: HoverFrame,
): Pick<SurfaceInputHandlers, 'onHover' | 'onLeave'> {
  const heardRef = useRef<Set<Layer>>(new Set());
  const { layerVisibility, layerOrder } = frame;

  useEffect(() => {
    leaveUnpainted(heardRef.current, hoverStack(layers, { layerVisibility, layerOrder }));
  }, [layers, layerVisibility, layerOrder]);
  useEffect(() => {
    const heard = heardRef.current;
    return () => leaveUnpainted(heard, []);
  }, []);

  return {
    onHover: (_el, e) => {
      const heard = heardRef.current;
      const painted = hoverStack(layers, frame);
      leaveUnpainted(heard, painted);
      const at = frame.toWorld(e.clientX, e.clientY);
      if (!at) return;
      const [worldX, worldY] = at;
      const view = frame.viewRef.current;
      // Same gate as `hitTestExtrasIn`: a layer nobody can see takes no input.
      for (const layer of painted) {
        if (!layer.onUncapturedMove) continue;
        heard.add(layer);
        layer.onUncapturedMove(worldX, worldY, e, view, { width: frame.dims.width, height: frame.dims.height });
      }
    },
    onLeave: () => {
      const heard = heardRef.current;
      const told = new Set<Layer>([...heard, ...hoverStack(layers, frame)]);
      heard.clear();
      for (const layer of told) layer.onUncapturedLeave?.();
    },
  };
}
