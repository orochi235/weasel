import { useMemo } from 'react';
import type { RenderLayer } from 'core/layers/render';
import { CHROME_COLORS, chromeColorFrom } from 'core/selection/chromeColors';
import type { EnteredGroupApi } from 'canvas/deps/enteredGroup';
import { transformPath, translatePath, viewRectToScreen, type Path, type FramedRect as Bounds } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { enteredOperandOutlines } from './enteredOperands';

const FRAME_WIDTH = 1;
const FRAME_DASH = [6, 4];

/**
 * The frame around the group a canvas is working inside: one dashed outline on the group's
 * box, in the selection chrome's own screen space, repainting when the entered group changes.
 * Inside a boolean group, whose children are drawn only through its result, each of them is
 * outlined too.
 */
export function createEnteredGroupFrameLayer(opts: {
  entered: EnteredGroupApi;
  /** The box to frame, in world units. */
  boundsOf: (id: string) => Bounds | null;
  /** The world outlines to draw while `id` is entered: `enteredOperandOutlines`. */
  outlinesOf?: (id: string) => readonly Path[];
  /** Hears that `outlinesOf` may answer differently: a scene edit or a pose override. */
  outlinesChanged?: (fn: () => void) => () => void;
}): RenderLayer<unknown> {
  return {
    id: 'entered-group-frame',
    label: 'Entered group',
    space: 'screen',
    subscribe: (repaint) => {
      const offGroup = opts.entered.subscribe(repaint);
      const offOutlines = opts.outlinesChanged?.(repaint);
      return () => { offGroup(); offOutlines?.(); };
    },
    draw: (data, view) => {
      const id = opts.entered.get();
      const b = id === null ? null : opts.boundsOf(id);
      if (b === null) return [];
      const paint = { kind: 'solid', color: chromeColorFrom(data, CHROME_COLORS.enteredGroup) } as const;
      const scale = [view.scale.x, 0, 0, view.scale.y, 0, 0] as const;
      const outlines: DrawCommand[] = (opts.outlinesOf?.(id!) ?? []).map((p) => ({
        kind: 'path',
        path: transformPath(translatePath(p, -view.x, -view.y), scale),
        stroke: { paint, width: FRAME_WIDTH },
      }));
      return [...outlines, {
        kind: 'path',
        path: { kind: 'rect', ...viewRectToScreen(view, b) },
        stroke: { paint, width: FRAME_WIDTH, dash: FRAME_DASH },
      }];
    },
  };
}

/** The frame layer over `scene`, outlining a boolean group's children while it is entered. */
export function useEnteredGroupFrameLayer(
  entered: EnteredGroupApi,
  boundsOf: (id: string) => Bounds | null,
  scene?: Scene<unknown, string, unknown>,
): RenderLayer<unknown> {
  return useMemo(
    () => createEnteredGroupFrameLayer({
      entered, boundsOf,
      ...(scene ? {
        outlinesOf: (id: string) => enteredOperandOutlines(scene, id as NodeId),
        outlinesChanged: (fn: () => void) => {
          const whileEntered = () => { if (entered.get() !== null) fn(); };
          const offScene = scene.subscribe(whileEntered);
          const offOverrides = scene.overrides.subscribe(whileEntered);
          return () => { offScene(); offOverrides(); };
        },
      } : {}),
    }),
    [entered, boundsOf, scene],
  );
}
