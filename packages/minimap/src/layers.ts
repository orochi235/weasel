/**
 * The minimap's chrome: the main camera's visible rect, drawn in the minimap,
 * and the linked crosshair, drawn in every view the pointer is not over.
 */
import type { RenderLayer } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { ViewApi } from '@weasel-js/core';
import type { PointerWorldPos } from '@weasel-js/routing/react';
import { computeIndicatorCommand, type IndicatorStyle } from './minimapMath';

/** What a layer's `data` carries for this feature: the view it draws for. */
function viewIdOf(data: unknown): string | null {
  return (data as { viewId?: string | null } | null)?.viewId ?? null;
}

/**
 * The main camera's visible world rect, painted only in view `viewId`. Its
 * stroke and dash are screen pixels whatever the minimap's scale. `color`,
 * read each draw, is its stroke where `style` names none.
 */
export function createIndicatorLayer(opts: {
  viewId: string;
  root: () => ViewApi | undefined;
  style?: IndicatorStyle;
  color?: () => string;
}): RenderLayer<unknown> {
  const { viewId, root, style = {}, color } = opts;
  return {
    id: `${viewId}.indicator`,
    label: 'Minimap indicator',
    draw: (data, view: View): DrawCommand[] => {
      if (viewIdOf(data) !== viewId) return [];
      const r = root();
      const size = r?.hostSize?.();
      if (!r || !size) return [];
      return [computeIndicatorCommand(r.get(), size, style, view, color?.())];
    },
  };
}

/** Screen-pixel geometry of the crosshair: arm length, the gap at its center,
 *  line thickness, and the dark halo that keeps it legible over any content. */
const ARM = 9;
const GAP = 3;
const THICK = 2;
const HALO = 1;
/** The halo's color: dark enough to separate the accent from any content. */
export const CROSSHAIR_HALO = 'rgba(0, 0, 0, 0.6)';

/** An axis-aligned rect, `{ x, y, width, height }`. */
export interface CrosshairRect { x: number; y: number; width: number; height: number }

/**
 * The linked crosshair at (`x`, `y`) as rects in the caller's units, where one
 * screen pixel is `unitsPerPx.x` of them across and `unitsPerPx.y` down (their
 * signs are ignored): four halo rects to paint first, then four bars. A painter
 * with no weasel renderer — a 2D canvas — draws the same crosshair from these.
 */
export function crosshairRects(
  x: number, y: number, unitsPerPx: { x: number; y: number },
): { halo: CrosshairRect[]; bars: CrosshairRect[] } {
  const kx = Math.abs(unitsPerPx.x), ky = Math.abs(unitsPerPx.y);
  const bars: CrosshairRect[] = [
    { x: x - (GAP + ARM) * kx, y: y - (THICK / 2) * ky, width: ARM * kx, height: THICK * ky },
    { x: x + GAP * kx, y: y - (THICK / 2) * ky, width: ARM * kx, height: THICK * ky },
    { x: x - (THICK / 2) * kx, y: y - (GAP + ARM) * ky, width: THICK * kx, height: ARM * ky },
    { x: x - (THICK / 2) * kx, y: y + GAP * ky, width: THICK * kx, height: ARM * ky },
  ];
  const hx = HALO * kx, hy = HALO * ky;
  const halo = bars.map((b) => ({ x: b.x - hx, y: b.y - hy, width: b.width + 2 * hx, height: b.height + 2 * hy }));
  return { halo, bars };
}

/**
 * A crosshair at the pointer's world point, in each of `views` the pointer is
 * not over — the other side of a linked cursor. A fixed screen size in every
 * view. `views` omitted paints in every view.
 */
export function createLinkedCursorLayer(opts: {
  id: string;
  pointer: () => PointerWorldPos;
  color: () => string;
  views?: readonly (string | null)[];
}): RenderLayer<unknown> {
  const { id, pointer, color, views } = opts;
  return {
    id,
    label: 'Linked cursor',
    draw: (data, view: View): DrawCommand[] => {
      const p = pointer();
      const here = viewIdOf(data);
      if (!p || p.viewId === here || (views && !views.includes(here))) return [];
      const { halo, bars } = crosshairRects(p.world.x, p.world.y, { x: 1 / view.scale.x, y: 1 / view.scale.y });
      const rect = (r: CrosshairRect, c: string): DrawCommand => ({
        kind: 'path',
        path: { kind: 'rect', ...r },
        fill: { paint: { kind: 'solid', color: c } },
      });
      const accent = color();
      return [
        ...halo.map((r) => rect(r, CROSSHAIR_HALO)),
        ...bars.map((r) => rect(r, accent)),
      ];
    },
  };
}
