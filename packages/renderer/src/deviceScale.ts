/**
 * Device pixels to the CSS pixel, along each axis. The drawing buffer rounds each side on its own, so on a canvas of
 * fractional CSS size the two differ, and the frame's projection maps y by the vertical one. A bare number is both.
 */
export type DeviceScale = number | { readonly x: number; readonly y: number };

export const scaleXOf = (s: DeviceScale): number => (typeof s === 'number' ? s : s.x);
export const scaleYOf = (s: DeviceScale): number => (typeof s === 'number' ? s : s.y);

/** The scale of a buffer `width × height` device pixels drawn for a `widthCss × heightCss` canvas. */
export function deviceScaleFor(width: number, height: number, widthCss: number, heightCss: number): DeviceScale {
  return { x: width / widthCss, y: height / heightCss };
}

/** The larger of `s`'s axes, or `nominal` where a side of no length leaves it no finite size. */
export function finestScale(s: DeviceScale, nominal: number): number {
  const scale = Math.max(scaleXOf(s), scaleYOf(s));
  return scale > 0 && Number.isFinite(scale) ? scale : nominal;
}
