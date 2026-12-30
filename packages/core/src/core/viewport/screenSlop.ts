/**
 * Pointer forgiveness measured on screen.
 *
 * A pick slop is a screen distance: "within 4px of the outline". Converting it
 * to a world distance — per axis or as one scalar — is exact only when the
 * frame the geometry lives in reaches the screen by a similarity. A rotated
 * node under non-uniform zoom does not: a screen circle pulled back into its
 * frame is a tilted ellipse, so the test is run against the geometry's screen
 * image instead (`strokeHitTest`'s `slop`).
 */
import { multiply, scale as scaleMat, type Affine } from '@weasel-js/geom';
import type { Scale2 } from '@weasel-js/geom';

/** `px` screen pixels under a view whose per-axis scale is `scale`. */
export interface ScreenSlop {
  px: number;
  scale: Scale2;
  /** Linear map from the queried plane to screen pixels, where the axes may be sheared. */
  toScreen?: Affine;
}

/** A slop in world units (a number, the view-less form) or on screen. */
export type PickSlop = number | ScreenSlop;

/**
 * How `strokeHitTest` should apply a slop to geometry in a frame that
 * reaches world by `frame` (`poseFrameOf`; only its linear part is read): a
 * world slop adds to the threshold, a screen slop is handed over with the
 * frame's map to the screen.
 */
export function slopForStrokeHit(
  slop: PickSlop | undefined,
  frame?: Affine | null,
): { extra: number; opts: { slop?: { px: number; transform: Affine } } } {
  if (slop === undefined) return { extra: 0, opts: {} };
  if (typeof slop === 'number') return { extra: slop, opts: {} };
  const s = slop.toScreen ?? scaleMat(slop.scale.x, slop.scale.y);
  return {
    extra: 0,
    opts: { slop: { px: slop.px, transform: frame ? multiply(s, frame) : s } },
  };
}

/** `slop` widened by `px` screen pixels — kept on screen when it is measured
 *  there, and read at `scale`'s magnitude when it is a world distance. */
export function widenSlop(slop: PickSlop | undefined, px: number, scale = 1): PickSlop | undefined {
  if (!(px > 0)) return slop;
  if (typeof slop === 'object') return { ...slop, px: slop.px + px };
  const magnitude = Math.abs(scale);
  return (slop ?? 0) + px / (magnitude > 0 ? magnitude : 1);
}

/** Is any slop set at all? A zero reach plus a zero slop hits nothing. */
export function hasSlop(slop: PickSlop | undefined): boolean {
  if (slop === undefined) return false;
  return typeof slop === 'number' ? slop > 0 : slop.px > 0;
}
