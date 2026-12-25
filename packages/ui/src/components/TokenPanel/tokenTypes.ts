import { parsesAsColor } from '@weasel-js/paint';

/** A design token as `TokenPanel` edits it. */
export interface TokenEntry {
  /** The custom property, e.g. `--wzl-gray-50`. */
  name: string;
  /** A DTCG type name. A type the panel has no control for edits as text. */
  type: string;
  /** Tokens sharing a group sit together; a color group large enough draws as one row of swatches. */
  group: string;
  value: string;
  /** Whether `value` overrides the token's own, which offers Reset. */
  overridden?: boolean;
  description?: string;
}

/** A token's new value, or null to drop its override. */
export interface TokenChange {
  name: string;
  value: string | null;
}

/** Every change one edit makes, each token at most once: a group's reset drops all its overrides in one call. */
export type OnTokenChange = (changes: readonly TokenChange[]) => void;

/** How the panel's number fields show an amount. */
export const NUMBER_FORMAT = { maximumFractionDigits: 4, useGrouping: false } as const;

// Rounds as a number field does, from the shortest decimal that reads back as the number: `toFixed` rounds the
// binary value, so it writes 0.00015 as 0.0001 where a field shows 0.0002.
const SHOWN = new Intl.NumberFormat('en-US', NUMBER_FORMAT);

/** Whether a number field shows `a` and `b` as the same text. A field commits
 *  what it shows on blur, so an untouched one reports its value rounded. */
export function shownAlike(a: number, b: number): boolean {
  return SHOWN.format(a) === SHOWN.format(b);
}

/** How a scale's steps follow from its base: one multiplier per step, a constant ratio, or a constant step. */
export type TokenScaleRule =
  | { kind: 'factors'; factors: readonly number[] }
  | { kind: 'ratio'; ratio: number }
  | { kind: 'step'; step: number };

/** A group whose steps are generated from a base, so the panel edits the base and the rule rather than each step. */
export interface TokenScale {
  /** The generated tokens, smallest first. Anything else in the group draws as an ordinary step. */
  tokens: readonly string[];
  base: number;
  rule: TokenScaleRule;
}

/** The amount `scale`'s rule gives each of its tokens, or undefined for a step a `factors` rule has no factor for. */
export function generatedAmounts(scale: TokenScale): (number | undefined)[] {
  const { base, rule } = scale;
  return scale.tokens.map((_, i) => {
    switch (rule.kind) {
      case 'factors': {
        const factor = rule.factors[i];
        return factor === undefined ? undefined : base * factor;
      }
      case 'ratio':
        return base * rule.ratio ** i;
      case 'step':
        return base + rule.step * i;
    }
  });
}

/**
 * The amount each of `scale`'s tokens stands at in the scale's unit, which a refit fits. The unit is that of the first
 * step where the rule puts it, or else of the first with an amount. A step in another unit, or missing from `tokens`,
 * stands at what the rule gives it. A bare zero is in every unit.
 */
export function standingAmounts(scale: TokenScale, tokens: readonly TokenEntry[]): number[] {
  const made = generatedAmounts(scale);
  const held = scale.tokens.map((name) => splitUnit(tokens.find((t) => t.name === name)?.value ?? ''));
  const sized = held.map((h) => (h && !isBareZero(h) ? h : null));
  const ruled = sized.find((h, i) => h && made[i] !== undefined && shownAlike(h.amount, made[i]));
  const unit = (ruled ?? sized.find((h) => h !== null))?.unit.toLowerCase();
  return held.map((h, i) => (h && standsIn(h, unit) ? h.amount : (made[i] ?? scale.base)));
}

const isBareZero = ({ amount, unit }: { amount: number; unit: string }) => amount === 0 && unit === '';

/** Whether an amount split from its unit stands in `unit`, lowercased: written in it, in any case, or a bare zero, which
 *  is in every unit. */
export function standsIn(held: { amount: number; unit: string }, unit: string | undefined): boolean {
  return isBareZero(held) || held.unit.toLowerCase() === unit;
}

/** Rounds to `places` decimals as a number field does, from the shortest decimal that reads back as the number, so
 *  0.00015 to four places is 0.0002. Make one per precision and keep it: each holds a formatter. */
export function decimalRounder(places: number): (n: number) => number {
  const format = new Intl.NumberFormat('en-US', { ...NUMBER_FORMAT, maximumFractionDigits: places });
  return (n) => (Number.isFinite(n) ? Number(format.format(n)) : n);
}

/** A fitted multiplier, ratio or step, kept to the places a number field shows, so a refit regenerates the steps it
 *  was fitted to. */
export const roundFit = decimalRounder(NUMBER_FORMAT.maximumFractionDigits);

/** The factor that makes `amount` of `base`: rounded as a field shows it, unless that would regenerate the step as
 *  another amount than it shows, or a nonzero one as zero, where the exact factor keeps the step. */
export function factorFor(amount: number, base: number): number {
  const exact = amount / base;
  const rounded = roundFit(exact);
  return shownAlike(base * rounded, amount) && (rounded !== 0 || amount === 0) ? rounded : exact;
}

/**
 * A fitted ratio or step, `exact` to twelve places so a quotient's rounding error is not kept, and rounded as a field
 * shows it where the rule `ruleOf` builds from the rounded one regenerates every step as the exact fit shows it: a
 * rounded ratio or step errs more with each step it is applied over.
 */
function fitParam(exact: number, ruleOf: (param: number) => TokenScaleRule, scale: TokenScale): number {
  if (!Number.isFinite(exact)) return exact;
  const clean = Number(exact.toPrecision(12));
  const rounded = roundFit(clean);
  const want = generatedAmounts({ ...scale, rule: ruleOf(clean) });
  const got = generatedAmounts({ ...scale, rule: ruleOf(rounded) });
  return got.every((amount, i) => shownAlike(amount!, want[i]!)) ? rounded : clean;
}

/**
 * The same scale under another rule, fitted to the amounts its steps have now.
 * A ratio or step counts from the first step, so switching to one moves the
 * base there. Factors need a positive base, so from one that is not they move it to the first positive step, or with
 * none to the size of the first step that is not zero, its factors signed; steps all zero take base 1 and factors of 0.
 */
export function refitScale(scale: TokenScale, kind: TokenScaleRule['kind'], amounts: readonly number[]): TokenScale {
  const first = amounts[0] ?? scale.base;
  const last = amounts.at(-1) ?? first;
  const spans = Math.max(1, amounts.length - 1);
  switch (kind) {
    case 'factors': {
      const size = Math.abs(amounts.find((a) => a !== 0) ?? 1);
      const base = scale.base > 0 ? scale.base : (amounts.find((a) => a > 0) ?? size);
      return { ...scale, base, rule: { kind, factors: amounts.map((a) => factorFor(a, base)) } };
    }
    case 'ratio': {
      // Steps of one sign, negative ones too, grow by a positive ratio.
      const growth = first === 0 ? 0 : last / first;
      const from = { ...scale, base: first };
      return { ...from, rule: { kind, ratio: growth > 0 ? fitParam(growth ** (1 / spans), (ratio) => ({ kind, ratio }), from) : 1 } };
    }
    case 'step': {
      const from = { ...scale, base: first };
      return { ...from, rule: { kind, step: fitParam((last - first) / spans, (step) => ({ kind, step }), from) } };
    }
  }
}

/** A section of the token panel; `tokenCategory` files each token under one. */
export type TokenCategory ='color' | 'type' | 'size' | 'motion' | 'depth' | 'other';

/** The panel's sections, in the order it draws them. */
export const TOKEN_CATEGORIES: readonly { id: TokenCategory; title: string }[] = [
  { id: 'color', title: 'Color' },
  { id: 'type', title: 'Type' },
  { id: 'size', title: 'Size' },
  { id: 'motion', title: 'Motion' },
  { id: 'depth', title: 'Depth' },
  { id: 'other', title: 'Other' },
];

const TYPE_SCALE = /^(?:font|tracking|leading|letter|line-height)/;

/** The section a token is filed under: by its type, and for a bare dimension or number by its group. */
export function tokenCategory(token: TokenEntry): TokenCategory {
  switch (token.type) {
    case 'color':
      return 'color';
    case 'fontFamily':
    case 'fontWeight':
      return 'type';
    case 'duration':
    case 'cubicBezier':
      return 'motion';
    case 'shadow':
    case 'gradient':
      return 'depth';
    case 'dimension':
    case 'number':
      if (TYPE_SCALE.test(token.group)) return 'type';
      if (token.type === 'number' && (token.group === 'z' || token.group === 'z-index')) return 'depth';
      return 'size';
    default:
      return 'other';
  }
}

// CSS's <number>: a sign, and an exponent as `${n}` writes one past 1e21 or below 1e-6.
const AMOUNT = String.raw`[+-]?(?:\d*\.\d+|\d+)(?:[eE][+-]?\d+)?`;
// CSS's length units: font-relative ones and their root forms, viewport ones in every size, container ones, and absolute ones.
const LENGTH_UNIT = `r?(?:em|ex|cap|ch|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|px|pt|pc|cm|mm|in|q`;
const DIMENSION = new RegExp(`^${AMOUNT}(?:%|${LENGTH_UNIT})$`, 'i');
const DURATION = new RegExp(`^${AMOUNT}m?s$`, 'i');
const NUMBER = new RegExp(`^${AMOUNT}$`);
const LENGTH = new RegExp(`^${AMOUNT}(?:${LENGTH_UNIT})$`, 'i');
/** A shadow's offset or radius: a length, or a bare zero, the one number CSS takes as a length. */
const isLength = (part: string) => LENGTH.test(part) || (NUMBER.test(part) && Number(part) === 0);
const BEZIER = new RegExp(`^cubic-bezier\\(\\s*(${AMOUNT})\\s*,\\s*(${AMOUNT})\\s*,\\s*(${AMOUNT})\\s*,\\s*(${AMOUNT})\\s*\\)$`, 'i');
const GRADIENT = /^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i;
/** `value` split at each character `isSeparator` accepts outside parentheses: a shadow's layers at commas, or a layer's
 *  parts at spaces, not a color function's arguments. A scan, since a regular expression cannot count nesting. */
function splitOutside(value: string, isSeparator: (ch: string) => boolean): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]!;
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && isSeparator(ch)) {
      out.push(value.slice(start, i));
      start = i + 1;
    }
  }
  out.push(value.slice(start));
  return out;
}

/** Whether `value` is one call, its first parenthesis closed by its last character, with something inside. */
function isOneCall(value: string): boolean {
  let depth = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return i === value.length - 1 && value.slice(value.indexOf('(') + 1, i).trim() !== '';
  }
  return false;
}

/** `CSS.supports(property, value)` where the page has it. Read off globalThis, as paint's color check does. */
type Supports = (property: string, value: string) => boolean;

function browserSupports(): Supports | null {
  const css = (globalThis as { CSS?: { supports?: Supports } }).CSS;
  const supports = css?.supports;
  return typeof supports === 'function' ? (property, value) => supports.call(css, property, value) : null;
}

/** What `CSS.supports` accepts for any property: a CSS-wide keyword, or a value holding a function CSS substitutes
 *  before it reads the value. */
const ANY_PROPERTY = /^(?:inherit|initial|unset|revert|revert-layer)$|(?<![\w-])(?:var|env|attr|if|inherit|--[\w-]+)\(/i;

/** The most parentheses a shadow nests: a relative color around `color-mix`, or `calc()` within `clamp()`. */
const MAX_SHADOW_DEPTH = 16;

/** A layer's parts, split at spaces outside parentheses. */
const layerParts = (layer: string) => splitOutside(layer, (ch) => /\s/.test(ch)).filter(Boolean);

/** Whether `v` is shaped like a shadow can be: no brackets, braces or semicolons, parentheses balanced and nested no
 *  deeper than {@link MAX_SHADOW_DEPTH}, and each layer two to six parts (`inset`, a color, and up to four lengths).
 *  jsdom's `CSS.supports` overflows the stack on long runs of brackets, and is slow on long text of any kind. */
function couldBeShadow(v: string): boolean {
  if (/[[\]{};]/.test(v)) return false;
  let depth = 0;
  for (const c of v) {
    if (c === '(' && ++depth > MAX_SHADOW_DEPTH) return false;
    if (c === ')' && --depth < 0) return false;
  }
  return depth === 0 && splitOutside(v, (ch) => ch === ',').every((layer) => {
    const parts = layerParts(layer).length;
    return parts >= 2 && parts <= 6;
  });
}

/** A length computed by a math function: one closed `calc()`, `min()`, `max()` or `clamp()`. */
const isMathLength = (part: string) => /^(?:calc|min|max|clamp)\(/i.test(part) && isOneCall(part);

type ShadowPart = { kind: 'inset' | 'color' } | { kind: 'length'; text: string };

function shadowPartOf(part: string): ShadowPart | null {
  if (/^inset$/i.test(part)) return { kind: 'inset' };
  if (isLength(part) || isMathLength(part)) return { kind: 'length', text: part };
  return parsesAsColor(part, null) ? { kind: 'color' } : null;
}

/** The parser's answer, for a browser's absence: every layer is `inset`, two to four lengths, and a color, each at most
 *  once and in any order, as CSS takes them. The lengths stand together, in order, and the third, the blur, is not a
 *  negative number; `inset` may sit between them and the color. */
function parsesAsShadow(value: string): boolean {
  return splitOutside(value, (ch) => ch === ',').every((layer) => {
    const parts = layerParts(layer).map(shadowPartOf);
    if (parts.includes(null)) return false;
    const kinds = (parts as ShadowPart[]).map((part) => part.kind);
    const runs = kinds.filter((kind, i) => kind !== kinds[i - 1]);
    const count = (kind: ShadowPart['kind']) => kinds.filter((k) => k === kind).length;
    const lengths = (parts as ShadowPart[]).flatMap((part) => (part.kind === 'length' ? [part.text] : []));
    const blur = splitUnit(lengths[2] ?? '')?.amount ?? 0;
    return new Set(runs).size === runs.length && count('inset') <= 1 && count('color') <= 1 && lengths.length >= 2 && lengths.length <= 4 && blur >= 0;
  });
}

/** Whether `value` is a box shadow: the browser's answer where it has `CSS.supports`, a small parser's otherwise.
 *  `none`, which draws no shadow, is not one, nor is anything `CSS.supports` accepts for any property. */
export function isShadow(value: string, supports: Supports | null = browserSupports()): boolean {
  const v = value.trim();
  if (!v || /^none$/i.test(v) || ANY_PROPERTY.test(v) || !couldBeShadow(v)) return false;
  return supports ? supports('box-shadow', v) : parsesAsShadow(v);
}

/** A DTCG type read off the shape of a value, for a token that arrives without one. `'string'` when nothing fits. */
export function inferTokenType(value: string): string {
  const v = value.trim();
  if (!v) return 'string';
  if (DURATION.test(v)) return 'duration';
  if (DIMENSION.test(v)) return 'dimension';
  if (NUMBER.test(v)) return 'number';
  if (bezierPoints(v)) return 'cubicBezier';
  if (GRADIENT.test(v) && isOneCall(v)) return 'gradient';
  if (parsesAsColor(v)) return 'color';
  if (isShadow(v)) return 'shadow';
  return 'string';
}

/** A number and its unit, or null for a value that is not one, or whose number is too large to hold. */
export function splitUnit(value: string): { amount: number; unit: string } | null {
  const match = new RegExp(`^(${AMOUNT})([a-z%]*)$`, 'i').exec(value.trim());
  const amount = Number(match?.[1]);
  return match && Number.isFinite(amount) ? { amount, unit: match[2] ?? '' } : null;
}

/** The four control points of a `cubic-bezier()`, or null for any other easing, and for one whose time coordinates
 *  CSS rejects: outside 0 to 1. Its outputs may overshoot. */
export function bezierPoints(value: string): readonly [number, number, number, number] | null {
  const match = BEZIER.exec(value.trim());
  if (!match) return null;
  const [x1, y1, x2, y2] = match.slice(1, 5).map(Number) as [number, number, number, number];
  const inTime = (x: number) => x >= 0 && x <= 1;
  return inTime(x1) && inTime(x2) && Number.isFinite(y1) && Number.isFinite(y2) ? [x1, y1, x2, y2] : null;
}
