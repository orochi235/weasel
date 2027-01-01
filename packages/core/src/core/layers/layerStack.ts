import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { backgroundFillCommands } from './backgroundFill';
import { reportLayerFailure } from './layerFailure';
import { drawOneLayer, paintedLayers, type Dims, type RenderLayer } from './render';

/** Layers drawn together onto one surface: what they draw with, and the surface they fill. */
export interface LayerStack<TData = unknown> {
  /** The layers to draw, bottom first. */
  layers: readonly RenderLayer<TData>[];
  /** Visibility overrides by layer id. */
  layerVisibility?: Record<string, boolean>;
  /** The complete list of layer ids to draw, bottom first. */
  layerOrder?: readonly string[];
  /** Whether the layers already have their visibility and order resolved. */
  layersArePainted?: boolean;
  /** What the layers receive as `data`. */
  data: TData;
  /** The view they draw through. */
  view: View;
  /** The surface's size in CSS pixels. */
  size: Dims;
  /** Solid color painted under the layers. Default: transparent. */
  background?: string;
}

/** `stack`'s commands in its surface's CSS pixels, its layers seeing `dpr` device pixels to the CSS pixel. */
export function layerStackCommands<TData>(stack: LayerStack<TData>, dpr: number): DrawCommand[] {
  const dims = { width: stack.size.width, height: stack.size.height, dpr };
  const out: DrawCommand[] = stack.background
    ? backgroundFillCommands({ kind: 'solid', color: stack.background }, dims)
    : [];
  const layers = stack.layersArePainted ? stack.layers : paintedLayers(
    stack.layers, stack.layerVisibility ?? {}, stack.layerOrder, undefined,
    (layerId, error) => reportLayerFailure({ layerId, error, stage: 'draw', owner: 'layer' }),
  );
  for (const layer of layers) {
    for (const c of drawOneLayer(layer, stack.data, stack.view, dims)) out.push(c);
  }
  return out;
}
