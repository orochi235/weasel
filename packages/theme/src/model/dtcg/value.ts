import { cssColorNotation, rgbaToHex } from '@weasel-js/paint';
import type { TokenValue } from './types.ts';
import { refPath } from './ref.ts';
import { isPlainObject, isFiniteNumber } from '@weasel-js/registry';

/** A family CSS reads bare: one identifier. Generic keywords (`sans-serif`) and `-apple-system` break if quoted, and all are one. */
const BARE_FAMILY = /^-?[A-Za-z_][\w-]*$/;

/** A `var()` or `env()` in a stack, which CSS substitutes, or a `generic()` family: it stays bare. */
const FUNCTION = /^(?:var|env|generic)\([\s\S]*\)$/i;

/** Families that are keywords only when bare: the generic ones, the system font's, and CSS-wide values. Quoted, each is a font of that name. */
const KEYWORD_FAMILY =
  /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|math|emoji|fangsong|ui-(?:serif|sans-serif|monospace|rounded)|-apple-system|blinkmacsystemfont|inherit|initial|unset|revert|revert-layer|default)$/i;

/** A family already quoted whole, its quotes balanced and unescaped. */
const QUOTED_FAMILY = /^(['"])((?:\\[\s\S]|(?!\1)[^\\])*)\1$/;

/** Quote, escaped, each family name that is not a bare identifier; leave the rest bare. */
function fontStack(value: readonly (string | number)[]): string {
  return value
    .map((f) => (typeof f === 'number' || BARE_FAMILY.test(f) || FUNCTION.test(f) || QUOTED_FAMILY.test(f) ? String(f) : `'${String(f).replace(/[\\']/g, '\\$&').replace(/[\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}'`))
    .join(', ');
}

/** The character a CSS hex escape names: U+FFFD for 0, a surrogate, or anything past U+10FFFF, as CSS reads them. */
function escapedChar(hex: string): string {
  const cp = Number.parseInt(hex, 16);
  return cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? '\uFFFD' : String.fromCodePoint(cp);
}

/** A family quoted whole as its name, or still quoted when `fontStack` would write that name as something other than a font's. */
function unquoted(family: string): string {
  const m = QUOTED_FAMILY.exec(family);
  if (!m) return family;
  const name = m[2]!.replace(/\\([0-9a-f]{1,6} ?|[\s\S])/gi, (_, e: string) => (/^[0-9a-f]/i.test(e) ? escapedChar(e) : e));
  return KEYWORD_FAMILY.test(name) || FUNCTION.test(name) || QUOTED_FAMILY.test(name) ? family : name;
}

/** A font stack's families, split at commas outside quotes and parentheses, a name quoted whole unescaped unless that would change what it names. */
function readFontStack(text: string): string[] {
  const pieces: string[] = [];
  let cur = '';
  let depth = 0;
  let quote: string | undefined;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    cur += c;
    if (quote) {
      if (c === '\\') cur += text[++i] ?? '';
      else if (c === quote) quote = undefined;
    } else if ((c === "'" || c === '"') && (depth > 0 || cur.trim() === c)) quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (c === ',' && depth === 0) {
      pieces.push(cur.slice(0, -1));
      cur = '';
    }
  }
  pieces.push(cur);
  return pieces
    .map((p) => unquoted(p.trim()))
    .filter((f) => f !== '');
}

/**
 * A token's value as CSS renders it. A DTCG value is not always a string: a
 * `fontFamily` is a list of names and a `cubicBezier` is four numbers, and both
 * have a spelling that belongs in a stylesheet rather than in JSON.
 */
export function serializeTokenValue(type: string, value: TokenValue): string {
  if (Array.isArray(value)) {
    if (type === 'cubicBezier') return `cubic-bezier(${value.join(', ')})`;
    if (type === 'fontFamily') return fontStack(value);
    return value.join(', ');
  }
  return String(value);
}

const BEZIER = /^cubic-bezier\(\s*([^)]*)\)$/i;

/**
 * The inverse of {@link serializeTokenValue}: text a person edited, back in the
 * shape a definition stores. Text that does not parse for its type is kept as
 * text rather than thrown away, so a half-typed value stays editable. A whole
 * `{token}` reference is an alias, which DTCG spells as a string for every type.
 */
export function parseTokenValue(type: string, text: string): TokenValue {
  const raw = text.trim();
  if (refPath(raw) !== null) return raw;
  if (type === 'cubicBezier') {
    const inner = BEZIER.exec(raw)?.[1] ?? raw;
    const parts = inner.split(',').map((p) => (p.trim() === '' ? Number.NaN : Number(p)));
    return parts.length === 4 && parts.every((n) => Number.isFinite(n)) ? parts : raw;
  }
  if (type === 'fontFamily') {
    const families = readFontStack(raw);
    return families.length > 0 ? families : raw;
  }
  return raw;
}

const asNumber = (raw: string): number | null => (raw.trim() !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null);

/** Text typed over `previous`, kept a number when `previous` was one: `4` edited to `8` stays a number, not `'8'`, and
 *  a field cleared over a number keeps it rather than turning it into `''`. */
export const keepNumberness = (raw: string, previous: unknown): string | number =>
  typeof previous !== 'number' ? raw : raw.trim() === '' ? previous : (asNumber(raw) ?? raw);

/** The DTCG type `value` is spelled in as text: `type`, unless that has no spelling for the list `value` is, when four
 *  numbers read as an ease and any other list as a font stack, so editing the text keeps it a list. */
export function textTypeOf(type: unknown, value: unknown): string {
  const t = typeof type === 'string' ? type : 'string';
  if (!Array.isArray(value) || t === 'cubicBezier' || t === 'fontFamily') return t;
  return value.length === 4 && value.every((x) => typeof x === 'number') ? 'cubicBezier' : 'fontFamily';
}

/** A list's numeric items as numbers, for a `number` token holding a list. */
const numbersIn = (v: TokenValue): TokenValue => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? (asNumber(x) ?? x) : x)) : v);

/** Text typed over `previous`, a value of DTCG `type`, in the shape a definition stores: a number stays one, a list
 *  one in the spelling {@link textTypeOf} gives it, its items numbers on a `number` token, and a number typed as a
 *  `number`, or as a `fontWeight` over nothing, a number. Text over a value written out as text stays text. */
export function tokenValueFromText(type: string | undefined, raw: string, previous: unknown): TokenValue {
  if (typeof previous === 'number') return keepNumberness(raw, previous);
  if (Array.isArray(previous)) {
    const list = parseTokenValue(textTypeOf(type, previous), raw);
    return type === 'number' ? numbersIn(list) : list;
  }
  // Text written out as text stays text: a stack or a curve spelled as one string keeps that spelling.
  if (typeof previous === 'string' && refPath(previous.trim()) === null && type !== 'number') return raw.trim();
  // With nothing before it to follow, a weight is stored as the number DTCG spells it in.
  const numeric = type === 'number' || (type === 'fontWeight' && previous === undefined);
  return numeric ? (asNumber(raw) ?? raw) : parseTokenValue(textTypeOf(type, previous), raw);
}

/** A DTCG color object in CSS's own notation for its space: hex for an in-gamut sRGB color, nothing converted. */
function colorObject(v: Record<string, unknown>): string | undefined {
  const { colorSpace: space, components, alpha = 1 } = v;
  if (typeof space !== 'string' || !Array.isArray(components) || components.length !== 3) return undefined;
  if (!components.every((c) => isFiniteNumber(c) || c === 'none')) return undefined;
  if (typeof alpha !== 'number' || !(alpha >= 0 && alpha <= 1)) return undefined;
  const [r, g, b] = components as unknown[];
  if (space === 'srgb' && [r, g, b].every((c) => typeof c === 'number' && c >= 0 && c <= 1)) {
    return rgbaToHex([r as number, g as number, b as number, alpha]);
  }
  return cssColorNotation(space, components as (number | 'none')[], alpha) ?? undefined;
}

/**
 * A DTCG `$value` as a token value: a string, number or list of those passes
 * through, and the object forms of a dimension or duration (`{ value, unit }`)
 * and a color (`{ colorSpace, components, alpha }`) become their CSS spelling.
 * Throws naming `name` for anything else, such as a composite type, which no
 * one custom property can hold.
 */
export function readDtcgValue(name: string, type: string, raw: unknown): TokenValue {
  if (typeof raw === 'string' || typeof raw === 'number') return raw;
  if (Array.isArray(raw) && raw.every((x) => typeof x === 'string' || typeof x === 'number')) return raw as TokenValue;
  if (isPlainObject(raw)) {
    if ((type === 'dimension' || type === 'duration') && typeof raw.value === 'number' && typeof raw.unit === 'string') {
      return `${raw.value}${raw.unit}`;
    }
    const css = type === 'color' ? colorObject(raw) : undefined;
    if (css !== undefined) return css;
  }
  throw new Error(`Token "${name}" has a ${type} value no CSS custom property can hold: ${JSON.stringify(raw)}`);
}
