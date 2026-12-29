/**
 * What a layer's `draw` threw, and which layer threw it — or which layer group, when its
 * `effects` thunk threw. A throw that escaped
 * the frame loop would take the whole frame with it, every other layer
 * included.
 */
export interface LayerDrawFailure {
  layerId: string;
  error: unknown;
}

/** Log a layer's failed draw to the console: what `drawLayers` does with one when its caller gives no handler. */
export function reportLayerFailure({ layerId, error }: LayerDrawFailure): void {
  console.error(
    `[weasel] layer "${layerId}" threw while drawing; it painted nothing this frame.`,
    error,
  );
}
