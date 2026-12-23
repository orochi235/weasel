import type { CSSProperties } from 'react';
import { hexAlpha, isImagePatternPaint, isTilePaint, paintAlpha, paintPreviewCss, solidColorOf, withAlpha01, type Paint, type TilePaint } from '@weasel-js/paint';
import { tilePreviewCssUrl } from '@weasel-js/paint-kinds';

/** Room for a couple of tiles across a swatch, as the pattern picker shows them. */
const TILE_PX = 12;

/** `color` faded by `alpha`, where it is a hex color the alpha can fold into. */
const fadedHex = (color: string, alpha: number): string => (alpha >= 1 ? color : withAlpha01(color, hexAlpha(color) * alpha));

/** A built-in tile repeated across the swatch, faded by its opacity. */
function tileLayer(tile: TilePaint): string {
  const alpha = paintAlpha(tile);
  const faded = { ...tile, color: fadedHex(tile.color, alpha), ...('bg' in tile && tile.bg ? { bg: fadedHex(tile.bg, alpha) } : {}) };
  return `${tilePreviewCssUrl(faded)} center / ${TILE_PX}px ${TILE_PX}px repeat`;
}

/**
 * The style a paint swatch draws `paint` with: its preview as `--paint-swatch`, which the swatch's stylesheet lays
 * over the transparency checker, so a translucent paint reads as translucent. `undefined` for a paint with no
 * preview, which the swatch shows as the checker alone.
 */
export function paintSwatchStyle(paint: Paint | null | undefined): CSSProperties | undefined {
  if (paint == null) return undefined;
  if (isTilePaint(paint)) return { '--paint-swatch': tileLayer(paint) } as CSSProperties;
  const css = paintPreviewCss(paint);
  if (css === undefined) return undefined;
  if (isImagePatternPaint(paint)) {
    return { '--paint-swatch-image': css, '--paint-swatch-opacity': imageSwatchOpacity(paint) } as CSSProperties;
  }
  // A bare color is only valid as a background's last layer, and the checker is that layer.
  const layer = solidColorOf(paint) !== undefined ? `linear-gradient(${css}, ${css})` : css;
  return { '--paint-swatch': layer } as CSSProperties;
}

/** Image previews need a separate layer to composite their opacity over the checker. */
export function imageSwatchOpacity(paint: Paint | null | undefined): number | undefined {
  return paint != null && isImagePatternPaint(paint) ? paintAlpha(paint) : undefined;
}
