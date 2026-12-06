import type { CSSProperties } from 'react';
import { paintPreviewCss, solidColorOf, type Paint } from '@weasel-js/paint';

/**
 * The style a paint swatch draws `paint` with: its preview as `--paint-swatch`, which the swatch's stylesheet lays
 * over the transparency checker, so a translucent paint reads as translucent. `undefined` for a paint with no
 * preview, which the swatch shows as the checker alone.
 */
export function paintSwatchStyle(paint: Paint | null | undefined): CSSProperties | undefined {
  const css = paint == null ? undefined : paintPreviewCss(paint);
  if (css === undefined) return undefined;
  // A bare color is only valid as a background's last layer, and the checker is that layer.
  const layer = solidColorOf(paint!) !== undefined ? `linear-gradient(${css}, ${css})` : css;
  return { '--paint-swatch': layer } as CSSProperties;
}
