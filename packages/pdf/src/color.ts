import { parseColor, type SolidPaint } from '@weasel-js/paint';
import { applyColorMatrix, composeColorMatrix } from '@weasel-js/renderer';
import type { DrawState } from './drawCommands';

export type Rgba = [number, number, number, number];

/** A row-major 4x5 matrix on straight rgba in 0..1, clamped; null is identity. Group alpha is not part of it. */
export function foldColor(rgba: readonly [number, number, number, number], m: readonly number[] | null): Rgba {
  const [r, g, b, a] = rgba;
  return m ? applyColorMatrix(m, r, g, b, a) : [r, g, b, a];
}

/** `foldColor` before it clamps, which is affine in the color: what a color blended before the matrix runs is read off. */
export function foldUnclamped(rgba: readonly [number, number, number, number], m: readonly number[] | null): Rgba {
  const [r, g, b, a] = rgba;
  if (!m) return [r, g, b, a];
  const row = (i: number) => m[i] * r + m[i + 1] * g + m[i + 2] * b + m[i + 3] * a + m[i + 4];
  return [row(0), row(5), row(10), row(15)];
}

/** `inner` applied first, then `outer`: the order the renderer's group stack composes them in. */
export function composeMatrix(outer: readonly number[] | null, inner: ArrayLike<number> | undefined): number[] | null {
  if (!inner) return outer ? [...outer] : null;
  if (!outer) return Array.from(inner);
  return composeColorMatrix(outer, inner, new Array<number>(20));
}

/**
 * Whether `m` gives the same color applied to several that are then blended as applied to their blend, so the
 * writer may put it through what PDF blends: overlapping shapes, neighboring texels. Colors blend weighted by
 * their alpha, so it must leave alpha alone and not read it, and no color may reach a clamp.
 */
export function foldsBeforeBlend(m: readonly number[] | null): boolean {
  if (!m) return true;
  if (!leavesAlpha(m)) return false;
  return [0, 5, 10].every((r) => {
    const [least, most] = [m[r], m[r + 1], m[r + 2]].reduce(([lo, hi], k) => [lo + Math.min(k, 0), hi + Math.max(k, 0)], [m[r + 4], m[r + 4]]);
    return least >= -SLACK && most <= 1 + SLACK;
  });
}

/** How far past 0..1 a mapped channel may land and still count as inside: rows meant to sum to 1 pass it by rounding. */
const SLACK = 1e-6;

/** Whether `m` neither reads alpha into a color nor changes alpha, so colors blended by their alpha blend the same. */
function leavesAlpha(m: readonly number[]): boolean {
  return m[3] === 0 && m[8] === 0 && m[13] === 0 && m[15] === 0 && m[16] === 0 && m[17] === 0 && m[18] === 1 && m[19] === 0;
}

/**
 * Whether texels `data` (straight RGBA) put through `m` and then blended give what blending them and then applying
 * `m` gives, as the renderer does: a PDF image holds texels already through the matrix, and the viewer smooths
 * between them. An affine map commutes with that blend unless it clamps, so it holds where `m` leaves alpha alone
 * and maps no texel's channel outside 0..1. The decision for an enlarged, smoothed image or texture.
 */
export function foldsBeforeSampling(data: Uint8ClampedArray, m: readonly number[] | null): boolean {
  if (!m) return true;
  if (!leavesAlpha(m)) return false;
  if (foldsBeforeBlend(m)) return true;
  for (let i = 0; i + 3 < data.length; i += 4) {
    const [r, g, b] = foldUnclamped([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, data[i + 3] / 255], m);
    if (Math.min(r, g, b) < -SLACK || Math.max(r, g, b) > 1 + SLACK) return false;
  }
  return true;
}

/** `m` as an alpha to fade a finished surface by and a matrix `foldsBeforeBlend` passes, or `null` where it is not that. */
export function splitFade(m: readonly number[] | null): { alpha: number; colorMatrix: number[] | null } | null {
  if (!m) return { alpha: 1, colorMatrix: null };
  const alpha = m[18];
  const colorMatrix = [...m.slice(0, 18), 1, m[19]];
  return alpha >= 0 && alpha <= 1 && foldsBeforeBlend(colorMatrix) ? { alpha, colorMatrix } : null;
}

/**
 * Every color the writer emits comes through here, so a color matrix has one place to apply. A paint's
 * `opacity` scales the alpha the matrix reads, as the renderer's paint color carries it.
 */
export function colorFor(color: string, state: DrawState, opacity = 1): Rgba {
  const [r, g, b, a] = parseColor(color);
  return foldColor([r, g, b, a * opacity], state.colorMatrix);
}

/** A color as a content stream takes it, its channels and its alpha from 0 to 1. */
export interface SolidColor {
  rgb: [number, number, number];
  alpha: number;
}

/** A solid paint's color under `state`, and the alpha it paints at: its own and its opacity's through the matrix, then the group's. */
export function solidColor(paint: SolidPaint, state: DrawState): SolidColor {
  const [r, g, b, a] = colorFor(paint.color, state, paint.opacity ?? 1);
  return { rgb: [r, g, b], alpha: a * state.alpha };
}

/** Every image pixel comes through here, so a color matrix has one place to apply. Straight RGBA in, straight RGBA out. */
export function foldPixels(data: Uint8ClampedArray, m: readonly number[] | null): Uint8ClampedArray {
  if (!m) return data;
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i + 3 < data.length; i += 4) {
    const [r, g, b, a] = foldColor([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, data[i + 3] / 255], m);
    out[i] = r * 255;
    out[i + 1] = g * 255;
    out[i + 2] = b * 255;
    out[i + 3] = a * 255;
  }
  return out;
}
