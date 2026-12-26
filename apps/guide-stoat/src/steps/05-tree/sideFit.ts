import { CANVAS } from '../03-view/page';

/** How narrow and how wide the sidebar may be dragged, in CSS pixels, and the width of the seam that drags it. */
export const SIDE = { min: 200, max: 480, seam: 5 };

/** How the sidebar fits the body it shares with the fixed-size canvas. */
export interface SideFit {
  /** The widest the sidebar may be: what the canvas and the seam leave, within `SIDE`. */
  max: number;
  /** The body cannot hold the canvas, the seam, and the narrowest sidebar side by side, so the panels go under the
   *  canvas. */
  stacked: boolean;
}

/** How the sidebar fits a body `bodyWidth` wide. A body not measured yet, at 0, leaves it beside the canvas at its
 *  own maximum. */
export function sideFitIn(bodyWidth: number): SideFit {
  if (bodyWidth === 0) return { max: SIDE.max, stacked: false };
  const room = bodyWidth - CANVAS.width - SIDE.seam;
  return { max: Math.min(SIDE.max, Math.max(SIDE.min, room)), stacked: room < SIDE.min };
}
