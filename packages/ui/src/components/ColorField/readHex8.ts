import { normalizeHex, parseColor, rgbaToHex } from '@weasel-js/paint';

/** `value`, any color CSS writes (hex, `rgba()`, `hsl()`, a name), as `#rrggbbaa`; null where it cannot be read
 *  here (`rgb(from …)`, `color-mix()`). */
export function readHex8(value: string): string | null {
  try {
    return normalizeHex(rgbaToHex(parseColor(value)), 'rgba');
  } catch {
    return null;
  }
}
