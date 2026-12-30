import { normalizeCssColorText } from './cssColorText';
import { getOwn } from '@weasel-js/registry';
import { linearToSrgb, oklabToSrgbClipped, oklchToOklab } from './colorSpaces';
import { hslToSrgb } from './hsl';
import { byteHex, parseHexBytes } from './hex';
import { wrapDeg } from './hue';
import { clamp01 } from './scalar';

/**
 * Parse a CSS color string into [r, g, b, a] with 0..1 components.
 *
 * Supported forms:
 *   - Hex: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa` (any case)
 *   - `rgb()` / `rgba()` with integer, float, or percent R/G/B; number or
 *     percent alpha; commas, which take R/G/B all numbers or all percents, or
 *     modern space-separated `R G B / A` syntax
 *   - `hsl()` / `hsla()` with hue as a unitless number (deg) or with `deg`,
 *     `rad`, `grad`, `turn` units; saturation/lightness as percent (or
 *     unitless 0..100 in the space-separated syntax, as CSS Color 4 reads it); same alpha rules and separator rules
 *     as `rgb()`
 *   - The 148 CSS named colors plus `transparent`
 *   - `color(srgb …)` and `color(srgb-linear …)`; `oklab()` and `oklch()`, chroma-clipped into sRGB
 *   - `none`, CSS's missing component, in any component of the space-separated syntax, read as 0
 *
 * Not supported: `lab()`, `lch()`, other `color()` spaces, `currentColor`, system
 * colors. Throws on anything unrecognized.
 *
 * Results are cached by input-string identity and shared, which is why the
 * tuple is read-only: renderer hot paths call this per frame.
 */
export function parseColor(input: string): readonly [number, number, number, number] {
  const parsed = readColor(input);
  if (parsed === null) throw new Error(`parseColor: unrecognized color "${input}"`);
  return parsed;
}

/** {@link parseColor}'s reading of `input`, or null where it would throw. The tuple is read-only, as there. */
export function tryParseColor(input: string): readonly [number, number, number, number] | null {
  return readColor(input);
}

/** Alpha of an absolute CSS color, or null when the color needs context or cannot be parsed. */
export function tryParseColorAlpha(input: string): number | null {
  const parsed = readColor(input);
  if (parsed !== null) return parsed[3];
  const text = normalizeCssColorText(input).trim().toLowerCase();
  const lch = unwrapFn(text, 'lch');
  let body = lch ?? unwrapFn(text, 'lab');
  if (body === null) {
    const color = unwrapFn(text, 'color');
    const space = color?.match(/^(?:display-p3(?:-linear)?|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?)\s+/);
    if (!color || !space) return null;
    body = color.slice(space[0].length);
  }
  const channels = splitChannels(body);
  if (!channels || channels.legacy) return null;
  const [first, second, third] = channels.rgb;
  if (parseChannel(first, 1) === null || parseChannel(second, 1) === null
    || (lch === null ? parseChannel(third, 1) : parseHue(third)) === null) return null;
  return parseAlpha(channels.alpha);
}

/** Failures are cached too, as null: a solid of `var(--accent)` is read on every frame. */
function readColor(input: string): readonly [number, number, number, number] | null {
  const cached = CACHE.get(input);
  if (cached !== undefined) return cached;
  const result = parseColorUncached(input);
  if (CACHE.size >= CACHE_MAX) CACHE.clear();
  CACHE.set(input, result);
  return result;
}

const CACHE = new Map<string, [number, number, number, number] | null>();
const CACHE_MAX = 1024;

function parseColorUncached(input: string): [number, number, number, number] | null {
  const s = normalizeCssColorText(input).trim();
  if (s.startsWith('#')) return parseHexOrNull(s);

  const lower = s.toLowerCase();

  const named = getOwn(NAMED_COLORS, lower);
  if (named) return named;

  if (lower.startsWith('rgb')) {
    const parsed = parseRgbFunction(lower);
    if (parsed) return parsed;
  }
  if (lower.startsWith('hsl')) {
    const parsed = parseHslFunction(lower);
    if (parsed) return parsed;
  }
  if (lower.startsWith('color(')) {
    const parsed = parseColorFunction(lower);
    if (parsed) return parsed;
  }
  if (lower.startsWith('ok')) {
    const parsed = parseOkFunction(lower);
    if (parsed) return parsed;
  }
  return null;
}

/** Whether `name` is one of CSS's named colors, in any case. */
export function isNamedColor(name: string): boolean {
  return getOwn(NAMED_COLORS, name.trim().toLowerCase()) !== undefined;
}

/** @internal Test-only: drops the color cache so tests can assert behavior in
 *  isolation. Never call from production code. */
export function __resetParseColorCache(): void {
  CACHE.clear();
}

/** `parseColor` as four integer 0..255 channels, alpha last, as `parseHexBytes` returns them. */
export function parseColorBytes(input: string): [number, number, number, number] {
  const [r, g, b, a] = parseColor(input);
  return [
    Math.round(r * 255),
    Math.round(g * 255),
    Math.round(b * 255),
    Math.round(a * 255),
  ];
}

/** The hex form {@link normalizeHex} writes: `'rgb'` drops alpha, `'rgba'` always writes it (`ff` when none was named). */
export type HexForm = 'rgb' | 'rgba';

/**
 * Canonicalize a hex color string to lowercase `#rrggbb` or `#rrggbbaa`: the
 * latter when `form` is `'rgba'`, or with no `form`, when the input names an alpha.
 *
 * Accepts: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, with or without the
 * leading `#`, any case. Throws on other inputs.
 */
export function normalizeHex(input: string, form?: HexForm): string {
  const hex = tryNormalizeHex(input, form);
  if (hex === null) throw new Error(`normalizeHex: invalid hex "${input}"`);
  return hex;
}

/** {@link normalizeHex}, null where it would throw, the way {@link tryParseColor} answers. */
export function tryNormalizeHex(input: string, form?: HexForm): string | null {
  const trimmed = input.trim();
  const hashed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  const bytes = parseHexBytes(hashed);
  if (!bytes) return null;
  const digits = bytes.map(byteHex).join('');
  const alpha = form ? form === 'rgba' : hashed.length === 5 || hashed.length === 9;
  return `#${alpha ? digits : digits.slice(0, 6)}`;
}

/**
 * Parse a hex color into [r, g, b, a] with 0..1 components. Accepts the same
 * forms as `normalizeHex`, including a missing leading `#`.
 */
export function hexToRgba(input: string): [number, number, number, number] {
  return parseHex(normalizeHex(input));
}

/**
 * Format [r, g, b, a] (0..1 components) as a hex string. Emits `#rrggbb` when
 * alpha is exactly 1 (or omitted), otherwise `#rrggbbaa`.
 */
export function rgbaToHex(rgba: readonly [number, number, number, number] | readonly [number, number, number]): string {
  const [r, g, b] = rgba;
  const a = rgba.length === 4 ? rgba[3] : 1;
  const f = (n: number) => byteHex(n * 255);
  const base = `#${f(r)}${f(g)}${f(b)}`;
  return a >= 1 ? base : `${base}${f(a)}`;
}

function parseHex(s: string): [number, number, number, number] {
  const rgba = parseHexOrNull(s);
  if (!rgba) throw new Error(`parseColor: invalid hex "${s}"`);
  return rgba;
}

function parseHexOrNull(s: string): [number, number, number, number] | null {
  const bytes = parseHexBytes(s);
  return bytes && [bytes[0] / 255, bytes[1] / 255, bytes[2] / 255, bytes[3] / 255];
}

/** Match `name( body )` and return the trimmed body, or null. */
function unwrapFn(s: string, name: string): string | null {
  if (!s.startsWith(name + '(') || !s.endsWith(')')) return null;
  return s.slice(name.length + 1, -1).trim();
}

/**
 * Split a function body into the value tokens (3 channels + optional alpha).
 * Supports both legacy `r, g, b[, a]` and modern `r g b[ / a]` separators.
 * Returns null if the token count is wrong. `legacy` says the commas were there,
 * which allows fewer mixes of units.
 */
export function splitChannels(body: string): { rgb: [string, string, string]; alpha: string | null; legacy: boolean } | null {
  if (body.includes(',')) {
    const parts = body.split(',').map((p) => p.trim());
    // CSS's missing component, `none`, has no legacy comma form.
    if ((parts.length !== 3 && parts.length !== 4) || parts.includes('none')) return null;
    return {
      rgb: [parts[0], parts[1], parts[2]],
      alpha: parts.length === 4 ? parts[3] : null,
      legacy: true,
    };
  }
  // Modern syntax: whitespace-separated, with optional `/ alpha` tail.
  const slash = body.indexOf('/');
  const head = (slash === -1 ? body : body.slice(0, slash)).trim();
  const alpha = slash === -1 ? null : body.slice(slash + 1).trim();
  const parts = head.split(/\s+/);
  if (parts.length !== 3) return null;
  if (alpha !== null && alpha === '') return null;
  return { rgb: [parts[0], parts[1], parts[2]], alpha, legacy: false };
}

const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/;

/** A CSS `<number>` token, or null: `Number` alone reads `''` as 0 and accepts `0x10`. */
function cssNumber(tok: string): number | null {
  if (!CSS_NUMBER.test(tok)) return null;
  const n = Number(tok);
  return Number.isFinite(n) ? n : null;
}

/** OKLab's a or b, or OKLCh's C: a `<number>`, a percent of 0.4, or `none`, read as 0. Unclamped. */
function okComponent(tok: string): number | null {
  if (tok === 'none') return 0;
  if (!isPercent(tok)) return cssNumber(tok);
  const n = cssNumber(tok.slice(0, -1));
  return n === null ? null : (n / 100) * 0.4;
}

export const isPercent = (tok: string): boolean => tok.endsWith('%');

/** Parse a channel value: integer, float, percent, or `none`. Returns 0..1 (with `max` as the integer scale). */
export function parseChannel(tok: string, max: number): number | null {
  if (tok === 'none') return 0;
  const percent = isPercent(tok);
  const n = cssNumber(percent ? tok.slice(0, -1) : tok);
  return n === null ? null : clamp01(n / (percent ? 100 : max));
}

/** Alpha may be a number 0..1 or a percent; absent is opaque. */
export function parseAlpha(tok: string | null): number | null {
  return tok === null ? 1 : parseChannel(tok, 1);
}

function parseRgbFunction(s: string): [number, number, number, number] | null {
  const body = unwrapFn(s, 'rgba') ?? unwrapFn(s, 'rgb');
  if (body === null) return null;
  const channels = splitChannels(body);
  if (!channels) return null;
  // The comma form takes three numbers or three percents, never a mix.
  const percents = channels.rgb.filter(isPercent).length;
  if (channels.legacy && percents !== 0 && percents !== 3) return null;
  const r = parseChannel(channels.rgb[0], 255);
  const g = parseChannel(channels.rgb[1], 255);
  const b = parseChannel(channels.rgb[2], 255);
  const a = parseAlpha(channels.alpha);
  if (r === null || g === null || b === null || a === null) return null;
  return [r, g, b, a];
}

function parseHslFunction(s: string): [number, number, number, number] | null {
  const body = unwrapFn(s, 'hsla') ?? unwrapFn(s, 'hsl');
  if (body === null) return null;
  const channels = splitChannels(body);
  if (!channels) return null;
  if (channels.legacy && !(isPercent(channels.rgb[1]) && isPercent(channels.rgb[2]))) return null;
  const h = parseHue(channels.rgb[0]);
  // CSS Color 4 reads a unitless saturation or lightness on the percent scale: 50 is 50%.
  const sat = parseChannel(channels.rgb[1], 100);
  const lit = parseChannel(channels.rgb[2], 100);
  const a = parseAlpha(channels.alpha);
  if (h === null || sat === null || lit === null || a === null) return null;
  const [r, g, b] = hslToSrgb(h, sat, lit);
  return [r, g, b, a];
}

/** `color(srgb …)` or `color(srgb-linear …)`, channels as numbers 0..1 or percents. */
function parseColorFunction(s: string): [number, number, number, number] | null {
  const body = unwrapFn(s, 'color');
  const space = body?.match(/^(srgb-linear|srgb)\s+/);
  if (!body || !space || body.includes(',')) return null;
  const channels = splitChannels(body.slice(space[0].length));
  if (!channels) return null;
  const rgb = channels.rgb.map((tok) => parseChannel(tok, 1));
  const a = parseAlpha(channels.alpha);
  if (rgb.some((c) => c === null) || a === null) return null;
  const [r, g, b] = (space[1] === 'srgb' ? rgb : rgb.map((c) => linearToSrgb(c as number))) as number[];
  return [clamp01(r as number), clamp01(g as number), clamp01(b as number), a];
}

/** `oklab(L a b)` or `oklch(L C h)`, chroma-clipped into sRGB as `oklchDegToHex` clips it. L is 0..1 or a percent;
 *  a, b and C are numbers or percents, 100% being 0.4. */
function parseOkFunction(s: string): [number, number, number, number] | null {
  const lch = unwrapFn(s, 'oklch');
  const body = lch ?? unwrapFn(s, 'oklab');
  if (body === null || body.includes(',')) return null;
  const channels = splitChannels(body);
  if (!channels) return null;
  const L = parsePercentOrNumber(channels.rgb[0]);
  const second = okComponent(channels.rgb[1]);
  const third = lch !== null ? parseHue(channels.rgb[2]) : okComponent(channels.rgb[2]);
  const alpha = parseAlpha(channels.alpha);
  if (L === null || second === null || third === null || alpha === null) return null;
  // CSS clamps a negative chroma to 0 rather than turning the hue half a turn.
  const [, A, B] = lch !== null ? oklchToOklab(L, Math.max(0, second), third * (Math.PI / 180)) : [L, second, third];
  const [r, g, b] = oklabToSrgbClipped(L, A, B);
  return [r, g, b, alpha];
}

/** Parse a hue token:`<number>`, `<number>deg`, `<number>rad`, `<number>grad`, `<number>turn`. Returns degrees 0..360 (modulo). */
export function parseHue(tok: string): number | null {
  if (tok === 'none') return 0;
  const unit = /(deg|grad|rad|turn)$/.exec(tok)?.[1];
  const n = cssNumber(unit === undefined ? tok : tok.slice(0, -unit.length));
  if (n === null) return null;
  // 400grad = 360deg
  const deg = unit === 'grad' ? n * 0.9 : unit === 'rad' ? n * (180 / Math.PI) : unit === 'turn' ? n * 360 : n;
  return wrapDeg(deg);
}

/** An OKLab lightness: a percent or a unitless number 0..1. */
function parsePercentOrNumber(tok: string): number | null {
  return parseChannel(tok, 1);
}

// CSS Color Module Level 4 named colors. Stored as already-resolved tuples so
// lookup is O(1) and avoids a second parse hop.
const NAMED_COLORS: Record<string, [number, number, number, number]> = (() => {
  const hex: Record<string, number> = {
    aliceblue: 0xf0f8ff, antiquewhite: 0xfaebd7, aqua: 0x00ffff, aquamarine: 0x7fffd4,
    azure: 0xf0ffff, beige: 0xf5f5dc, bisque: 0xffe4c4, black: 0x000000,
    blanchedalmond: 0xffebcd, blue: 0x0000ff, blueviolet: 0x8a2be2, brown: 0xa52a2a,
    burlywood: 0xdeb887, cadetblue: 0x5f9ea0, chartreuse: 0x7fff00, chocolate: 0xd2691e,
    coral: 0xff7f50, cornflowerblue: 0x6495ed, cornsilk: 0xfff8dc, crimson: 0xdc143c,
    cyan: 0x00ffff, darkblue: 0x00008b, darkcyan: 0x008b8b, darkgoldenrod: 0xb8860b,
    darkgray: 0xa9a9a9, darkgreen: 0x006400, darkgrey: 0xa9a9a9, darkkhaki: 0xbdb76b,
    darkmagenta: 0x8b008b, darkolivegreen: 0x556b2f, darkorange: 0xff8c00, darkorchid: 0x9932cc,
    darkred: 0x8b0000, darksalmon: 0xe9967a, darkseagreen: 0x8fbc8f, darkslateblue: 0x483d8b,
    darkslategray: 0x2f4f4f, darkslategrey: 0x2f4f4f, darkturquoise: 0x00ced1, darkviolet: 0x9400d3,
    deeppink: 0xff1493, deepskyblue: 0x00bfff, dimgray: 0x696969, dimgrey: 0x696969,
    dodgerblue: 0x1e90ff, firebrick: 0xb22222, floralwhite: 0xfffaf0, forestgreen: 0x228b22,
    fuchsia: 0xff00ff, gainsboro: 0xdcdcdc, ghostwhite: 0xf8f8ff, gold: 0xffd700,
    goldenrod: 0xdaa520, gray: 0x808080, green: 0x008000, greenyellow: 0xadff2f,
    grey: 0x808080, honeydew: 0xf0fff0, hotpink: 0xff69b4, indianred: 0xcd5c5c,
    indigo: 0x4b0082, ivory: 0xfffff0, khaki: 0xf0e68c, lavender: 0xe6e6fa,
    lavenderblush: 0xfff0f5, lawngreen: 0x7cfc00, lemonchiffon: 0xfffacd, lightblue: 0xadd8e6,
    lightcoral: 0xf08080, lightcyan: 0xe0ffff, lightgoldenrodyellow: 0xfafad2, lightgray: 0xd3d3d3,
    lightgreen: 0x90ee90, lightgrey: 0xd3d3d3, lightpink: 0xffb6c1, lightsalmon: 0xffa07a,
    lightseagreen: 0x20b2aa, lightskyblue: 0x87cefa, lightslategray: 0x778899, lightslategrey: 0x778899,
    lightsteelblue: 0xb0c4de, lightyellow: 0xffffe0, lime: 0x00ff00, limegreen: 0x32cd32,
    linen: 0xfaf0e6, magenta: 0xff00ff, maroon: 0x800000, mediumaquamarine: 0x66cdaa,
    mediumblue: 0x0000cd, mediumorchid: 0xba55d3, mediumpurple: 0x9370db, mediumseagreen: 0x3cb371,
    mediumslateblue: 0x7b68ee, mediumspringgreen: 0x00fa9a, mediumturquoise: 0x48d1cc, mediumvioletred: 0xc71585,
    midnightblue: 0x191970, mintcream: 0xf5fffa, mistyrose: 0xffe4e1, moccasin: 0xffe4b5,
    navajowhite: 0xffdead, navy: 0x000080, oldlace: 0xfdf5e6, olive: 0x808000,
    olivedrab: 0x6b8e23, orange: 0xffa500, orangered: 0xff4500, orchid: 0xda70d6,
    palegoldenrod: 0xeee8aa, palegreen: 0x98fb98, paleturquoise: 0xafeeee, palevioletred: 0xdb7093,
    papayawhip: 0xffefd5, peachpuff: 0xffdab9, peru: 0xcd853f, pink: 0xffc0cb,
    plum: 0xdda0dd, powderblue: 0xb0e0e6, purple: 0x800080, rebeccapurple: 0x663399,
    red: 0xff0000, rosybrown: 0xbc8f8f, royalblue: 0x4169e1, saddlebrown: 0x8b4513,
    salmon: 0xfa8072, sandybrown: 0xf4a460, seagreen: 0x2e8b57, seashell: 0xfff5ee,
    sienna: 0xa0522d, silver: 0xc0c0c0, skyblue: 0x87ceeb, slateblue: 0x6a5acd,
    slategray: 0x708090, slategrey: 0x708090, snow: 0xfffafa, springgreen: 0x00ff7f,
    steelblue: 0x4682b4, tan: 0xd2b48c, teal: 0x008080, thistle: 0xd8bfd8,
    tomato: 0xff6347, turquoise: 0x40e0d0, violet: 0xee82ee, wheat: 0xf5deb3,
    white: 0xffffff, whitesmoke: 0xf5f5f5, yellow: 0xffff00, yellowgreen: 0x9acd32,
  };
  const rgba = (n: number): [number, number, number, number] =>
    [((n >> 16) & 0xff) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255, 1];
  return {
    transparent: [0, 0, 0, 0],
    ...Object.fromEntries(Object.entries(hex).map(([name, n]) => [name, rgba(n)])),
  };
})();
