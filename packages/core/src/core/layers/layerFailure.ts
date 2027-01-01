/** A failed layer draw or layer/group effects evaluation. */
export interface LayerDrawFailure {
  layerId: string;
  error: unknown;
  stage: 'draw' | 'effects';
  owner: 'layer' | 'group';
}

/** Log the frame's fallback when the caller provides no error handler. */
export function reportLayerFailure({ layerId, error, stage, owner }: LayerDrawFailure): void {
  const label = owner === 'group' ? 'layer group' : 'layer';
  const detail = stage === 'effects'
    ? 'threw while resolving effects; it drew without effects this frame.'
    : 'threw while drawing; it painted nothing this frame.';
  console.error(`[weasel] ${label} "${layerId}" ${detail}`, error);
}
