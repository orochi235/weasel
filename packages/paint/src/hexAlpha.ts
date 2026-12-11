import { tryNormalizeHex } from './color';
import { byteHex } from './hex';

/** Color hex8 helpers. All stored colors are `#rrggbbaa`. `<input type="color">`
 *  only round-trips the 6-char form, so call-sites pad the saved alpha back on
 *  when the user picks via the native widget. */

/** Expand `#rgb` / `#rgba` / `#rrggbb` to `#rrggbbaa`. Pads `ff` when no alpha
 *  channel is present. Anything else — named colors, `rgba(...)`, a malformed
 *  `#` value — is returned unchanged: the kit's renderer accepts arbitrary CSS,
 *  and we only normalize the hex shapes we actually persist. */
export function toHex8(color: string): string {
  if (!color.startsWith('#')) return color;
  return tryNormalizeHex(color, 'rgba') ?? color;
}

/** The alpha channel of `color` (`#rgba` or `#rrggbbaa`) as 0..1.
 *  Defaults to 1 for any other form. */
export function hexAlpha(color: string): number {
  if (!color.startsWith('#') || (color.length !== 5 && color.length !== 9)) return 1;
  const hex = tryNormalizeHex(color, 'rgba');
  return hex ? Number.parseInt(hex.slice(7), 16) / 255 : 1;
}

/** Replace the alpha channel of `color` with `alpha01` (clamped to 0..1).
 *  Expands shorter hex forms first. Pass-through for non-hex inputs and malformed `#` values. */
export function withAlpha01(color: string, alpha01: number): string {
  const eight = color.startsWith('#') ? tryNormalizeHex(color, 'rgba') : null;
  if (!eight) return color;
  return `${eight.slice(0, 7)}${byteHex(alpha01 * 255)}`;
}

/** Merge a freshly-picked color with the previous color's alpha channel.
 *  If `picked` is already in 8-char hex form (`#rrggbbaa`, length 9), it is
 *  used as-is — its explicit alpha is preserved. Otherwise the alpha from
 *  `prev` is adopted, which handles the common case where `<input type="color">`
 *  strips the alpha channel and returns a bare 6-char hex. */
export function mergeAlphaFromPrev(picked: string, prev: string): string {
  if (picked.length === 9 && picked.startsWith('#')) {
    const hex = tryNormalizeHex(picked);
    if (hex) return hex;
  }
  return withAlpha01(picked, hexAlpha(prev));
}
