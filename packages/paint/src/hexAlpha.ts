import { byteHex, parseHexBytes } from './hex';

/** Color hex8 helpers. All stored colors are `#rrggbbaa`. `<input type="color">`
 *  only round-trips the 6-char form, so call-sites pad the saved alpha back on
 *  when the user picks via the native widget. */

/** A `#` color as these helpers read it, whitespace around it ignored: its 0..255 channels, alpha last, and whether
 *  it names that alpha. `null` for anything else. */
export function readHex(color: string): { bytes: readonly [number, number, number, number]; namesAlpha: boolean } | null {
  const hex = color.trim();
  const bytes = parseHexBytes(hex);
  return bytes && { bytes, namesAlpha: hex.length === 5 || hex.length === 9 };
}

const hex8 = (bytes: readonly number[]): string => `#${bytes.map(byteHex).join('')}`;

/** Expand `#rgb` / `#rgba` / `#rrggbb` to `#rrggbbaa`. Pads `ff` when no alpha
 *  channel is present. Anything else — named colors, `rgba(...)`, a malformed
 *  `#` value — is returned unchanged: the kit's renderer accepts arbitrary CSS,
 *  and we only normalize the hex shapes we actually persist. */
export function toHex8(color: string): string {
  const hex = readHex(color);
  return hex ? hex8(hex.bytes) : color;
}

/** The alpha channel of `color` (`#rgba` or `#rrggbbaa`) as 0..1.
 *  Defaults to 1 for any other form. */
export function hexAlpha(color: string): number {
  return (readHex(color)?.bytes[3] ?? 255) / 255;
}

/** Replace the alpha channel of `color` with `alpha01` (clamped to 0..1).
 *  Expands shorter hex forms first. Pass-through for non-hex inputs and malformed `#` values. */
export function withAlpha01(color: string, alpha01: number): string {
  const hex = readHex(color);
  return hex ? hex8([...hex.bytes.slice(0, 3), alpha01 * 255]) : color;
}

/** Merge a freshly-picked color with the previous color's alpha channel. An
 *  alpha `picked` names (`#rgba` or `#rrggbbaa`) is kept; otherwise `prev`'s is
 *  adopted, which handles the common case where `<input type="color">` strips
 *  the alpha channel and returns a bare 6-char hex. */
export function mergeAlphaFromPrev(picked: string, prev: string): string {
  return readHex(picked)?.namesAlpha ? toHex8(picked) : withAlpha01(picked, hexAlpha(prev));
}
