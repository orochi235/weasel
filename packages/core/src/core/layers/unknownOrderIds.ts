import { createWarnOnce } from '@weasel-js/registry';

/** Warns `message`, in development and once: for a mistake in how the layers are set up, which the frame loop meets
 *  again on every paint. */
export const warnLayersOnce = createWarnOnce();

/** Warns, in development and once per id, about a `layerOrder` id naming no layer in `layers`, or
 *  naming one more than once. */
export function warnBadOrderIds(order: readonly string[], layers: ReadonlyMap<string, unknown>): void {
  const seen = new Set<string>();
  for (const id of order) {
    if (!layers.has(id)) {
      warnLayersOnce(
        `[weasel] layerOrder names "${id}", which matches no layer in the stack, so it orders nothing. ` +
        'Check the id against the layer stack — a scene with declared layers draws as "scene:<layerId>".',
      );
      continue;
    }
    if (seen.has(id)) {
      warnLayersOnce(
        `[weasel] layerOrder names "${id}" more than once. Only its first position is used.`,
      );
    }
    seen.add(id);
  }
}
