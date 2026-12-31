import {
  HANDLE_BASE_PX, chromeColorFrom, composeAffordanceLayer, type Affordance, type AffordanceRegion,
  type ChromeColorRole, type ChromeState, type Scene,
} from '@weasel-js/core';
import type { CursorSpec } from '@weasel-js/cursor';
import type { NodeId } from '@weasel-js/routing';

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

/** One handle on each selected box this view draws, off the middle of its right edge: a box in a collapsed group has
 *  none. Regions are asked for at every draw, so the colors are the theme's now. */
function connectAffordance(sceneOf: () => Scene<unknown, string, unknown>): Affordance {
  const isBox = (id: NodeId) => (sceneOf().get(id)?.data as { role?: string } | undefined)?.role === 'box';
  return {
    id: CONNECT_HANDLE,
    regions: (state: ChromeState) => {
      const drawn = state.drawnNow?.();
      return state.selection.filter(isBox).flatMap((id): AffordanceRegion<ConnectScratch>[] => {
        const b = state.boundsOf(id);
        if (!b || drawn?.(id) === null) return [];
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
      });
    },
  };
}

/** The handles as a hit-tested layer: drawn and grabbed from the one declaration. */
export function createConnectLayer(sceneOf: () => Scene<unknown, string, unknown>) {
  return composeAffordanceLayer(CONNECT_HANDLE, 'Connection handles', [connectAffordance(sceneOf)]);
}
