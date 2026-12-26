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
  return { aim: aimIn(host, reticle), factor: lensFactor(factor, unit, slotScale) };
}

/** The part of a source a lens of `size` shows at `factor`, in the source's px. */
export function patchSize(
  size: { width: number; height: number },
  factor: PerAxis,
): { width: number; height: number } {
  const { x, y } = axesOf(factor);
  return { width: size.width / x, height: size.height / y };
}
