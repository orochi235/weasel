import { type LayerHit, type RenderLayer } from '@weasel-js/core';
import { viewWorldToScreen, type View } from '@weasel-js/geom';
import type { Guide } from '../guides/types';

/** Which part of the rulers a press landed on. */
export type RulerPart = 'top' | 'left' | 'corner';

/** What a press on the rulers, or on a guide placed off them, carries to the
 *  drag it starts. */
export type RulerHit = { part: RulerPart } | { part: 'guide'; guide: Guide };

/** Screen px either side of a guide that a press picks it within. */
export const GUIDE_HIT_PX = 4;

/** The part of the rulers at canvas point (`x`, `y`) in CSS px, for rulers
 *  `size` px thick along the top and left edges of a canvas `canvas` CSS px
 *  in size; `null` off them, past the canvas's right or bottom edge included.
 *  Without `canvas`, or with one of no width or height, as a canvas not yet
 *  measured has, the strips run on past any edge. */
export function rulerPartAt(x: number, y: number, size: number, canvas?: { width: number; height: number }): RulerPart | null {
  if (x < 0 || y < 0) return null;
  const measured = canvas !== undefined && canvas.width > 0 && canvas.height > 0;
  if (measured && (x >= canvas.width || y >= canvas.height)) return null;
  if (x < size && y < size) return 'corner';
  if (y < size) return 'top';
  if (x < size) return 'left';
  return null;
}

/** The guide a drag off `part` places: the top ruler's runs across the
 *  canvas, at a world y; the left ruler's runs down it, at a world x. */
export const guideAxisOf = (part: 'top' | 'left'): 'x' | 'y' => (part === 'top' ? 'y' : 'x');

const CURSOR: Record<RulerPart, string> = { top: 'row-resize', left: 'col-resize', corner: 'default' };

/** Whether screen point `s` is along `g`'s span, within `GUIDE_HIT_PX` of
 *  its ends, as the guides layer draws it; always for a guide with no span. */
function alongSpan(g: Guide, view: View, s: { x: number; y: number }): boolean {
  if (g.span === undefined) return true;
  const lo = viewWorldToScreen(view, { x: g.span.min, y: g.span.min });
  const hi = viewWorldToScreen(view, { x: g.span.max, y: g.span.max });
  const [a, b, at] = g.axis === 'x' ? [lo.y, hi.y, s.y] : [lo.x, hi.x, s.x];
  return at >= Math.min(a, b) - GUIDE_HIT_PX && at <= Math.max(a, b) + GUIDE_HIT_PX;
}

/** The guide whose line passes within `GUIDE_HIT_PX` of screen point `s`,
 *  nearest first; a spanned guide only along its span. */
function guideAt(guides: readonly Guide[], view: View, s: { x: number; y: number }): Guide | null {
  let best: Guide | null = null;
  let bestPx = GUIDE_HIT_PX;
  for (const g of guides) {
    const on = viewWorldToScreen(view, { x: g.offset, y: g.offset });
    const px = Math.abs(g.axis === 'x' ? s.x - on.x : s.y - on.y);
    if (px <= bestPx && alongSpan(g, view, s)) { best = g; bestPx = px; }
  }
  return best;
}

/**
 * The rulers' input layer: it draws nothing — a ruler is drawn as chrome over
 * the canvas — and claims every press on the strips the rulers cover, so a
 * drag there places a guide rather than reaching the tool, and the corner box
 * swallows its presses. Off the rulers it claims a press on one of
 * `getGuides`, so a drag moves that guide.
 */
export function createRulersHitLayer(id: string, size: number, getGuides: () => readonly Guide[]): RenderLayer<unknown> {
  return {
    id,
    label: 'Rulers',
    space: 'screen',
    draw: () => [],
    hitTest: (wx, wy, _data, view, dims): LayerHit<RulerHit> | null => {
      const s = viewWorldToScreen(view, { x: wx, y: wy });
      const part = rulerPartAt(s.x, s.y, size, dims);
      if (part !== null) return { initialScratch: { part }, strength: 'exclusive', claimedKinds: ['pointer'], cursor: CURSOR[part] };
      const guide = guideAt(getGuides(), view, s);
      if (guide === null) return null;
      return {
        initialScratch: { part: 'guide', guide }, strength: 'exclusive', claimedKinds: ['pointer'],
        cursor: guide.axis === 'y' ? 'row-resize' : 'col-resize',
      };
    },
  };
}
