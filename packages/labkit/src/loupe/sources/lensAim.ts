import type { LoupePoint } from '@weasel-js/loupe';
import { contentBoxOf } from '@weasel-js/routing';
import type { LensSourceRequest } from './lensSource';

/** One number for both axes, or one for each. */
export type PerAxis = number | { x: number; y: number };

/** `n` as one number for each axis. */
export const axesOf = (n: PerAxis): { x: number; y: number } =>
  typeof n === 'number' ? { x: n, y: n } : n;

/** `client`, a client point, in the px of `host`'s content box; itself with no host. */
export function aimIn(host: HTMLElement | null, client: LoupePoint): LoupePoint {
  if (!host) return client;
  const { left, top, scale } = contentBoxOf(host);
  return { x: (client.x - left) / scale.x, y: (client.y - top) / scale.y };
}

/** What a source measuring in `host`'s px, or client px with no host, draws for a request. */
export interface LensAim {
  /** The reticle in those px. */
  aim: LoupePoint;
  /** Slot px to draw each of those px at. The page then shows the lens at the request's `factor`, so what it draws at a
   *  point is what a pick there reads, however the host and the slot are each scaled. */
  factor: { x: number; y: number };
  /** The axes to draw mirrored about the lens's middle: {@link lensMirror}. */
  mirrored: { x: boolean; y: boolean };
}

/**
 * Slot px to draw each source px at, on each axis, so the page shows a lens at `factor`: `factor` × the source's own
 * client px per px (`sourceScale`) ÷ the slot's (`slotScale`). An axis a transform flattens, on either side, counts as
 * unscaled.
 */
export function lensFactor(
  factor: number,
  sourceScale: { x: number; y: number },
  slotScale: { x: number; y: number },
): { x: number; y: number } {
  // Sizes: a reflected source or slot is enlarged as much.
  const along = (own: number, slot: number) =>
    own !== 0 && slot !== 0 ? (factor * Math.abs(own)) / Math.abs(slot) : factor;
  return { x: along(sourceScale.x, slotScale.x), y: along(sourceScale.y, slotScale.y) };
}

/**
 * The axes on which a source and the slot it is drawn in run opposite ways on the page, one of them reflected and the
 * other not. A source draws mirrored about the lens's middle there, so the lens shows the page the way round the page
 * shows it. Both scales are signed, as `clientScaleOf` answers them.
 */
export function lensMirror(
  sourceScale: { x: number; y: number },
  slotScale: { x: number; y: number },
): { x: boolean; y: boolean } {
  return { x: sourceScale.x * slotScale.x < 0, y: sourceScale.y * slotScale.y < 0 };
}

/** The CSS `transform` that mirrors a box about its middle on the axes `mirrored` names; empty for neither. */
export const mirrorTransform = ({ x, y }: { x: boolean; y: boolean }): string =>
  x || y ? `scale(${x ? -1 : 1}, ${y ? -1 : 1})` : '';

/** `request` as a source measuring in `host`'s px draws it. An axis a transform flattens counts as unscaled. */
export function lensAimIn(
  host: HTMLElement | null,
  {
    reticle,
    factor,
    slotScale,
  }: Pick<LensSourceRequest<unknown>, 'reticle' | 'factor' | 'slotScale'>,
): LensAim {
  const unit = host ? contentBoxOf(host).scale : { x: 1, y: 1 };
  return {
    aim: aimIn(host, reticle),
    factor: lensFactor(factor, unit, slotScale),
    mirrored: lensMirror(unit, slotScale),
  };
}

/** The part of a source a lens of `size` shows at `factor`, in the source's px. */
export function patchSize(
  size: { width: number; height: number },
  factor: PerAxis,
): { width: number; height: number } {
  const { x, y } = axesOf(factor);
  return { width: size.width / x, height: size.height / y };
}
