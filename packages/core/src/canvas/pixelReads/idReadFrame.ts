/**
 * What an id read replays a painted frame with. A replay is no paint: it must neither count as a repaint in the
 * frame panel nor record into the debug sink, where records made between paints are held for the next one to show.
 */
import { reportLayerFailure } from 'core/layers/layerFailure';
import { drawLayers, type RenderLayer } from 'core/layers/render';
import type { DrawCommand } from '@weasel-js/renderer';
import { DEBUG_OVERLAY_ID } from '../../debug/createDebugOverlayLayer';

/** `layers` without the debug overlay. Paint with no `pickId` leaves the ids beneath it alone, so leaving the
 *  overlay out changes no pick. */
export function idReadLayers<L extends RenderLayer<unknown>>(layers: readonly L[]): L[] {
  return layers.filter((l) => l.id !== DEBUG_OVERLAY_ID);
}

const noDebug = (): null => null;

/** `helpers` with a `getDebug` that answers null, when it has one; otherwise `helpers` itself. */
export function idReadHelpers<H>(helpers: H): H {
  if (helpers === null || typeof helpers !== 'object' || !('getDebug' in helpers)) return helpers;
  return { ...helpers, getDebug: noDebug };
}

export function lazyIdCommands(
  layers: readonly RenderLayer<unknown>[],
  helpers: unknown,
  visibility: Parameters<typeof drawLayers>[2],
  order: Parameters<typeof drawLayers>[3],
  view: Parameters<typeof drawLayers>[4],
  dims: Parameters<typeof drawLayers>[5],
  groups: Parameters<typeof drawLayers>[8],
): { commands: () => DrawCommand[]; built: () => boolean } {
  let frozen: DrawCommand[] | undefined;
  return {
    built: () => frozen !== undefined,
    commands: () => {
      if (frozen) return frozen;
      let complete = true;
      const commands = drawLayers(idReadLayers(layers), idReadHelpers(helpers), visibility, order, view, dims, undefined,
        (failure) => {
          complete = false;
          reportLayerFailure(failure);
        }, groups);
      if (complete) frozen = commands;
      return commands;
    },
  };
}
