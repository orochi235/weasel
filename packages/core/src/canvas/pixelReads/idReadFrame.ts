/**
 * What an id read replays a painted frame with. A replay is no paint: it must neither count as a repaint in the
 * frame panel nor record into the debug sink, where records made between paints are held for the next one to show.
 */
import { reportLayerFailure } from 'core/layers/layerFailure';
import { drawLayers, type RenderLayer } from 'core/layers/render';
import type { DrawCommand } from '@weasel-js/renderer';
const ID_READ_REPLAY = Symbol('id read replay');
const noDebug = (): null => null;

export function isIdReadReplay(data: unknown): boolean {
  return (data as { [ID_READ_REPLAY]?: boolean } | null | undefined)?.[ID_READ_REPLAY] === true;
}

export function idReadHelpers(helpers: unknown): object {
  return { ...(helpers as object), [ID_READ_REPLAY]: true, getDebug: noDebug };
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
      const commands = drawLayers([...layers], idReadHelpers(helpers), visibility, order, view, dims, undefined,
        (failure) => {
          complete = false;
          reportLayerFailure(failure);
        }, groups);
      if (complete) frozen = commands;
      return commands;
    },
  };
}
