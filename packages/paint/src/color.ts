import { normalizeCssColorText } from './cssColorText';
import { getOwn } from '@weasel-js/registry';
import { NAMED_COLORS } from './namedColors';
import { linearToSrgb, oklabToSrgbClipped, oklchToOklab } from './colorSpaces';
import { hslToSrgb } from './hsl';
import { byteHex, parseHexBytes } from './hex';
import { labToSrgb, wideRgbToSrgb } from './wideColor';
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
 *   - Predefined `color()` spaces, `hwb()`, `lab()`, `lch()`, `oklab()`, and `oklch()`
 *   - `none`, CSS's missing component, in any component of the space-separated syntax, read as 0
 *
 * Wide colors are mapped into sRGB. Contextual colors such as `currentColor`
 * and system colors require resolution by the caller.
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
  return readColor(input)?.[3] ?? null;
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
  if (lower.startsWith('lab(') || lower.startsWith('lch(')) return parseLabFunction(lower);
  if (lower.startsWith('hwb(')) return parseHwbFunction(lower);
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

function component(tok: string, percentScale: number): number | null {
  if (tok === 'none') return 0;
  if (!isPercent(tok)) return cssNumber(tok);
  const percent = cssNumber(tok.slice(0, -1));
  return percent === null ? null : (percent / 100) * percentScale;
}

function parseColorFunction(s: string): [number, number, number, number] | null {
  const body = unwrapFn(s, 'color');
  const space = body?.match(/^([a-z0-9-]+)\s+/);
  if (!body || !space) return null;
  const channels = splitChannels(body.slice(space[0].length));
  if (!channels || channels.legacy) return null;
  const [r, g, b] = channels.rgb.map((tok) => component(tok, 1));
  const alpha = parseAlpha(channels.alpha);
  if (r === null || g === null || b === null || alpha === null) return null;
  if (space[1] === 'srgb') return [clamp01(r), clamp01(g), clamp01(b), alpha];
  if (space[1] === 'srgb-linear') return [
    clamp01(linearToSrgb(r)), clamp01(linearToSrgb(g)), clamp01(linearToSrgb(b)), alpha,
  ];
  const rgb = wideRgbToSrgb(space[1], [r, g, b]);
  return rgb ? [...rgb, alpha] : null;
}

function parseLabFunction(s: string): [number, number, number, number] | null {
  const lch = s.startsWith('lch(');
  const body = unwrapFn(s, lch ? 'lch' : 'lab');
  if (body === null) return null;
  const channels = splitChannels(body);
  if (!channels || channels.legacy) return null;
  const lightness = parseChannel(channels.rgb[0], 100);
  const second = component(channels.rgb[1], lch ? 150 : 125);
  const third = lch ? parseHue(channels.rgb[2]) : component(channels.rgb[2], 125);
  const alpha = parseAlpha(channels.alpha);
  if (lightness === null || second === null || third === null || alpha === null) return null;
  const hue = third * Math.PI / 180;
  const chroma = Math.max(0, second);
  const [a, b] = lch ? [chroma * Math.cos(hue), chroma * Math.sin(hue)] : [second, third];
  const rgb = labToSrgb(lightness * 100, a, b);
  return rgb ? [...rgb, alpha] : null;
}

function parseHwbFunction(s: string): [number, number, number, number] | null {
  const body = unwrapFn(s, 'hwb');
  if (body === null) return null;
  const channels = splitChannels(body);
  if (!channels || channels.legacy) return null;
  const hue = parseHue(channels.rgb[0]);
  const white = parseChannel(channels.rgb[1], 100);
  const black = parseChannel(channels.rgb[2], 100);
  const alpha = parseAlpha(channels.alpha);
  if (hue === null || white === null || black === null || alpha === null) return null;
  if (white + black >= 1) {
    const gray = white / (white + black);
    return [gray, gray, gray, alpha];
  }
  const [r, g, b] = hslToSrgb(hue, 1, 0.5);
  const scale = 1 - white - black;
  return [white + scale * r, white + scale * g, white + scale * b, alpha];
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
