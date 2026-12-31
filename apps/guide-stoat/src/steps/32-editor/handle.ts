import {
  HANDLE_BASE_PX, angleOf, chromeColorFrom, composeAffordanceLayer, localToWorld, normalToWorld, targetTransformOf,
  type Affordance, type AffordanceRegion, type ChromeColorRole, type ChromeState, type Scene,
} from '@weasel-js/core';
import type { CursorSpec } from '@weasel-js/cursor';
import type { NodeId } from '@weasel-js/routing';
import { standoff, type View } from '@weasel-js/geom';

/** The connection handles' id: their layer's, their affordance's, and so their chrome id. A press on one reports
 *  the hit kind `layer:stoat.connect-handle` and the owner `stoat.connect-handle`. */
export const CONNECT_HANDLE = 'stoat.connect-handle';

/** What a press on a handle hands the action that picks up the drag: the box the handle belongs to. */
export interface ConnectScratch {
  from: NodeId;
}

/** An authored cursor: the crosshair glyph with the "add" mark in its corner, baked to a CSS image. */
export const CONNECT_CURSOR: CursorSpec = { glyph: 'crosshair', mark: 'add', fallback: 'crosshair' };

/** How far the handle sits off a box's right edge, in screen pixels, so it clears the edge's resize handle. */
const STANDOFF_PX = 20;
/** The handle's painted square, in screen pixels. */
const SIZE_PX = 10;

/** What a handle is painted in: roles that follow Stoat's own tokens, and the colors they are under a theme without
 *  them. A canvas paint is a plain color, never `var(--wzl-…)`, so the view drawing resolves each one. */
export const HANDLE_FILL: ChromeColorRole = { token: '--wzl-stoat-chrome', fallback: '#08519c' };
export const HANDLE_EDGE: ChromeColorRole = { token: '--wzl-stoat-chrome-edge', fallback: '#ffffff' };

type At = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

/** Where a box's handle lands in world: off the middle of its right edge, turned with the box, `STANDOFF_PX` out on
 *  screen. The same sum the layer makes of the region's point and standoff. */
function handleAt(b: Box, view: View): At {
  const xf = targetTransformOf(b);
  const a = localToWorld(xf, b.x + b.width, b.y + b.height / 2);
  return standoff(a, normalToWorld(xf, { x: 1, y: 0 }), STANDOFF_PX, view.scale);
}

/** Whether a handle at `at`, turned by `turn` radians, would cover a press on one of the resize handles the kit
 *  puts on the union of several selected boxes: its corners and edge midpoints (counted even on a union too small
 *  for the midpoints to show, which only takes a handle away where none was needed). Squares of half-extent
 *  `HANDLE_BASE_PX` each; a turned one reaches out to its corner. */
function coversUnionHandle(at: At, turn: number, u: Box, view: View): boolean {
  // A quarter turn leaves the square axis-aligned.
  const turned = Math.abs(Math.sin(2 * turn)) > 1e-9;
  const reach = HANDLE_BASE_PX * (turned ? 1 + Math.SQRT2 : 2);
  const xs = [u.x, u.x + u.width / 2, u.x + u.width];
  const ys = [u.y, u.y + u.height / 2, u.y + u.height];
  return xs.some((x, i) => ys.some((y, j) => (i !== 1 || j !== 1)
    && Math.abs((at.x - x) * view.scale.x) < reach && Math.abs((at.y - y) * view.scale.y) < reach));
}

/** One handle on each selected box, off the middle of its right edge. While several boxes are selected, a handle that
 *  would land on a resize handle of their union is left out, so the resize handle takes the press: the connection
 *  layer is hit before the selection's chrome. Regions are asked for at every draw, so the colors are the theme's
 *  now, and the view is the one being drawn. */
function connectAffordance(sceneOf: () => Scene<unknown, string, unknown>): Affordance {
  const isBox = (id: NodeId) => (sceneOf().get(id)?.data as { role?: string } | undefined)?.role === 'box';
  return {
    id: CONNECT_HANDLE,
    regions: (state: ChromeState, view: View) => state.selection.filter(isBox).flatMap((id): AffordanceRegion<ConnectScratch>[] => {
      const b = state.boundsOf(id);
      if (!b) return [];
      const u = state.unionBounds;
      if (u && coversUnionHandle(handleAt(b, view), angleOf(targetTransformOf(b)), u, view)) return [];
      const fill = chromeColorFrom(state, HANDLE_FILL);
      const edge = chromeColorFrom(state, HANDLE_EDGE);
      return [{
        id: `${id}:connect`,
        // The point is in the box's own frame, so the handle turns with a turned box.
        targetId: id,
        shape: {
          kind: 'point', x: b.x + b.width, y: b.y + b.height / 2, hitRadiusPx: HANDLE_BASE_PX, turned: true,
          standoff: { px: STANDOFF_PX, normal: { x: 1, y: 0 } },
          // An edge-midpoint handle: on a box too small on screen to hold it, it is neither drawn nor hit, as the kit's
          // edge resize handles are, so it cannot take a press meant for a box beside it in the overview or zoomed out.
          edgeOf: { width: b.width, height: b.height },
        },
        paint: { kind: 'square', sizePx: SIZE_PX, fill: { paint: { color: fill } }, stroke: { paint: { color: edge }, width: 1 } },
        cursor: CONNECT_CURSOR,
        // A press here belongs to the handle's own bindings, whatever tool is active. A double-click is not claimed.
        strength: 'exclusive',
        claimedKinds: ['pointer'],
        bind: () => ({ initialScratch: { from: id } }),
      }];
    }),
  };
}

/** The handles as a hit-tested layer: drawn and grabbed from the one declaration. */
export function createConnectLayer(sceneOf: () => Scene<unknown, string, unknown>) {
  return composeAffordanceLayer(CONNECT_HANDLE, 'Connection handles', [connectAffordance(sceneOf)]);
}
