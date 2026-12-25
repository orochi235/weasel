import { parsesAsColor, rgbaToHex, tryParseColor } from '@weasel-js/paint';


let paint: CanvasRenderingContext2D | null | undefined;

/** The browser's serialization of a color, through a canvas fill style; null where it has none or rejects `value`. */
function serialized(value: string): string | null {
  if (paint === undefined) {
    try {
      paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    } catch {
      paint = null;
    }
  }
  if (!paint) return null;
  // A rejected value leaves the previous fill style, so two different ones tell a rejection apart.
  paint.fillStyle = '#000000';
  paint.fillStyle = value;
  const onBlack = String(paint.fillStyle);
  paint.fillStyle = '#ffffff';
  paint.fillStyle = value;
  return onBlack === String(paint.fillStyle) ? onBlack : null;
}

/** The alpha after the slash of a browser's serialization (`color(display-p3 1 0 0 / 0.001)`), and the color without
 *  it; alpha 1 where there is none. */
function alphaApart(serialization: string): { opaque: string; alpha: number } {
  const slash = /\s*\/\s*([^\s/)]+)\s*\)\s*$/.exec(serialization);
  if (!slash) return { opaque: serialization, alpha: 1 };
  const text = slash[1]!;
  const n = text.endsWith('%') ? Number(text.slice(0, -1)) / 100 : Number(text);
  return { opaque: `${serialization.slice(0, slash.index)})`, alpha: Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1 };
}

/** `serialization`, one the canvas accepts, painted into one sRGB pixel: the conversion a serialization in another color
 *  space, such as display-p3, leaves undone. Its alpha is read off the text and the color painted opaque, since a canvas
 *  holds a translucent pixel in 8-bit premultiplied channels, which lose a faint alpha and the color with it. */
function painted(serialization: string): readonly [number, number, number, number] | null {
  if (!paint) return null;
  const { opaque, alpha } = alphaApart(serialization);
  paint.clearRect(0, 0, 1, 1);
  paint.fillStyle = opaque;
  paint.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = paint.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255, alpha];
}

function rgbaOf(value: string, parsedOnly = false): readonly [number, number, number, number] | null {
  const v = value.trim();
  // A detached canvas resolves currentColor to its own black, not the color the token takes where it is used.
  if (/currentcolor/i.test(v)) return null;
  const direct = tryParseColor(v);
  if (direct) return direct;
  const browser = parsedOnly || typeof document === 'undefined' ? null : serialized(v);
  if (!browser) return null;
  // Some canvases keep any string as their fill style, so only a color is painted.
  return (browser !== v ? tryParseColor(browser) : null) ?? (parsesAsColor(v) ? painted(browser) : null);
}

/** `value` as the `#rrggbb` a color input takes, alpha dropped; null when it cannot be converted. `parsedOnly` leaves the
 *  browser's canvas out, so a server and a browser answer alike. */
export function toHex(value: string, parsedOnly = false): string | null {
  const rgba = rgbaOf(value, parsedOnly);
  return rgba && rgbaToHex([rgba[0], rgba[1], rgba[2]]);
}

/** `value` as hex for a readout: `#rrggbb`, or `#rrggbbaa` when translucent; null when it cannot be converted. */
export function toHexWithAlpha(value: string): string | null {
  const rgba = rgbaOf(value);
  return rgba && rgbaToHex(rgba);
}

/** `hex`, a color input's pick, carrying the alpha of `value`, the color it replaces: `#rrggbbaa` when that is translucent.
 *  A pick over a fully transparent color comes out opaque, since keeping its alpha would leave the pick unseen. */
export function keepAlpha(hex: string, value: string): string {
  const alpha = rgbaOf(value)?.[3] ?? 1;
  const picked = tryParseColor(hex);
  if (alpha >= 1 || alpha <= 0 || !picked) return hex;
  const [r, g, b] = picked;
  // Hex holds alpha in 255ths, which would round an alpha this faint away to nothing.
  if (Math.round(alpha * 255) === 0) return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${alpha})`;
  return rgbaToHex([r, g, b, alpha]);
}
