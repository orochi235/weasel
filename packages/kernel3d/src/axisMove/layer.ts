/**
 * An axis move's handles as a layer a `<SceneCanvas>` paints and hit-tests:
 * the arrows in screen space, and a press on one claimed as that axis's handle,
 * as the move's own `handleAt` claims it on a dispatcher of the host's own.
 */

import { chromeColorFrom, type DrawCommand, type LayerHit, type RenderLayer } from '@weasel-js/core';
import { polygonFromPoints, polylineFromPoints } from '@weasel-js/geom';
import { AXIS_COLORS, type AxisHandle } from './handles';

/** How wide an arrow's shaft draws, in screen px. */
const SHAFT_PX = 2;

/** One arrow: its shaft, then its head over it. */
function arrowCommand(h: AxisHandle, color: string): DrawCommand {
  return {
    kind: 'group',
    children: [
      { kind: 'path', path: polylineFromPoints([h.from, h.head[0]]), stroke: { paint: { color }, width: { px: SHAFT_PX } } },
      { kind: 'path', path: polygonFromPoints(h.head), fill: { paint: { color } } },
    ],
  };
}

/** The layer `id` drawing `handles()` and hit where `claimAt` claims a point. */
export function axisHandlesLayer(
  id: string, handles: () => readonly AxisHandle[], claimAt: (point: { x: number; y: number }) => LayerHit | null,
): RenderLayer<unknown> {
  return {
    id,
    label: 'Axis handles',
    space: 'screen',
    draw: (data) => handles().map((h) => arrowCommand(h, chromeColorFrom(data, AXIS_COLORS[h.axis]))),
    hitTest: (x, y) => claimAt({ x, y }),
  };
}
