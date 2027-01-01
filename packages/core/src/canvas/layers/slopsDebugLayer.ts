/**
 * Screen-space debug overlay rendering the kit's hit-test "slops" — the
 * forgiveness regions around each point affordance (corner resize handles,
 * the rotate badge, anchor / control-handle markers). Off by default; gated
 * by SceneCanvas's `debug.slops` prop.
 *
 * It walks the same affordances the hit-test does, and draws each point
 * region's area from the same frame the hit-test reads, so a halo shows
 * exactly the pixels that grab.
 */

import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import type { Affordance } from 'affordances/types';
import { pointRegionLive, pointRegionScreenArea, regionShown, transformOf } from 'affordances/hitAffordanceRegions';
import { polygonFromPoints, viewWorldToScreen } from '@weasel-js/geom';
import { chromeStateFrom, isVisibleFrom } from '../nodeDraw/drawEnvelope';
import { chromeSlotForAffordance } from '../hitTargets/affordanceAt';
import type { CanvasViewHelpers } from '../viewWiring/useViewHelpers';

/** Options for {@link createSlopsDebugLayer}. */
export interface CreateSlopsDebugLayerOptions {
  /** The affordances the canvas hit-tests — `chromeAffordances`, the same
   *  list handed to `buildAffordanceAt`. */
  getAffordances: () => readonly Affordance[];
}

const SLOP_FILL = 'rgba(255, 80, 140, 0.18)';
const SLOP_STROKE = 'rgba(255, 80, 140, 0.55)';

/** The debug layer drawing each point affordance's hit region, as the hit-test reads it. */
export function createSlopsDebugLayer(
  opts: CreateSlopsDebugLayerOptions,
): RenderLayer<unknown> {
  return {
    id: 'slops-debug',
    label: 'Slops (debug)',
    space: 'screen',
    draw: (data, view) => {
      // Selection, bounds and visibility come off the envelope: the halos
      // have to sit on the chrome the drawing view actually painted.
      const chrome = chromeStateFrom(data);
      if (!chrome) return [];
      const isVisible = isVisibleFrom(data);
      const paintsChrome = (data as Partial<CanvasViewHelpers<unknown>> | null)?.paintsChrome;
      const selection = paintsChrome?.('selectionOverlay') ?? true;
      const anchors = paintsChrome?.('pathEditingOverlay') ?? true;
      const toScreen = (x: number, y: number): [number, number] => {
        const p = viewWorldToScreen(view, { x, y });
        return [p.x, p.y];
      };
      const out: DrawCommand[] = [];
      for (const a of opts.getAffordances()) {
        if (isVisible && !isVisible(a.id)) continue;
        if (!(chromeSlotForAffordance(a.id) === 'pathEditingOverlay' ? anchors : selection)) continue;
        for (const region of a.regions(chrome, view)) {
          if (!regionShown(region, isVisible)) continue;
          if (region.shape.kind !== 'point') continue;
          const xf = transformOf(chrome, region.targetId);
          if (!pointRegionLive(region.shape, xf, view)) continue;
          const area = pointRegionScreenArea(region.shape, xf, view, toScreen);
          if (area.length < 3) continue;
          out.push({
            kind: 'path',
            path: polygonFromPoints(area),
            fill: { paint: { kind: 'solid', color: SLOP_FILL } },
            stroke: { paint: { kind: 'solid', color: SLOP_STROKE }, width: 1 },
          });
        }
      }
      return out;
    },
  };
}
