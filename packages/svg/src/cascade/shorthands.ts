/** The CSS shorthands the cascade orders against the longhands they set, and the longhands read as the shorthand they are part of. */
import { containerLonghands, isContainerLonghandInvalid } from '../stylesheets/container';
import { animationLonghandNames, animationLonghands, isAnimationLonghandInvalid } from '../cssAnimation/cssTiming';
import { isPlacementInvalid, PLACING_PROPERTIES } from '../cssAnimation/cssPlacementSyntax';
import { isDeclarationInvalid, PROPERTIES } from '../properties/properties';
import { closeOf, closerOf, isDelim, tokenAt } from '../stylesheets/cssTokens';
import { DEFAULT_FONT_SIZE } from '../properties/fontSize';
import { dimension, isLineHeightInvalid, readFontSize } from '../properties/propertyLengths';
import { DECORATION_RESETS, decorationLonghands, isDecorationLookInvalid } from '../properties/textDecoration';
import { isVariantCaps, readFontStyle, readFontWeight } from '../properties/propertyText';

type Longhands = [string, string][];

const WIDE = /^(?:inherit|initial|unset|revert|revert-layer)$/i;
const STRETCH = /^(?:(?:ultra-|extra-|semi-)?(?:condensed|expanded))$/i;
const STYLE = /^(?:italic|oblique)$/i;

const quiet = (): void => {};
/** Whether `word` can be the size in a `font`: one the longhand takes, but for a number with no unit, which a font takes only at 0. */
function isFontSize(word: string): boolean {
  const d = dimension(word);
  return word.includes('(') || (readFontSize(word, quiet, 'font-size', DEFAULT_FONT_SIZE) !== undefined && (d?.unit !== '' || d.n === 0));
}

const FONT = ['font-style', 'font-variant', 'font-weight', 'font-stretch', 'font-size', 'line-height', 'font-family'] as const;

/** The `font` shorthand as the longhands it sets, each it leaves out at its initial value; null for a value CSS
 *  rejects, or a system font's name, which names no face here. */
function fontLonghands(value: string): Longhands | null {
  if (WIDE.test(value.trim())) return FONT.map((prop) => [prop, value]);
  const set: Partial<Record<(typeof FONT)[number], string>> = {};
  let at = spaceEnd(value, 0);
  let word = wordAt(value, at);
  // At most one of each part, and `normal` for any it names no more of.
  for (let words = 0, part = fontPart(value, at, word); part !== null; words++, part = fontPart(value, at, word)) {
    if (words === 4 || (part !== 'normal' && set[part] !== undefined)) return null;
    at = spaceEnd(value, at + word.length);
    const next = wordAt(value, at);
    const angled = /^oblique$/i.test(word) && readFontStyle(`${word} ${next}`, quiet) !== undefined;
    if (part !== 'normal') set[part] = angled ? `${word} ${next}` : word;
    if (angled) at = spaceEnd(value, at + next.length);
    word = wordAt(value, at);
  }
  if (!isFontSize(word)) return null;
  set['font-size'] = word;
  at = spaceEnd(value, at + word.length);
  if (value[at] === '/') {
    at = spaceEnd(value, at + 1);
    const height = wordAt(value, at);
    set['line-height'] = height;
    at = spaceEnd(value, at + height.length);
  }
  set['font-family'] = value.slice(at).trim();
  if (set['font-family'] === '' || set['line-height'] === '') return null;
  return FONT.map((prop) => [prop, set[prop] ?? 'normal']);
}

/** Which part of the `font` `value` before its size the `word` at `at` sets, `normal` for any of them, or null for none. */
function fontPart(value: string, at: number, word: string): 'font-style' | 'font-variant' | 'font-weight' | 'font-stretch' | 'normal' | null {
  if (STYLE.test(word)) return 'font-style';
  if (/^small-caps$/i.test(word)) return 'font-variant';
  if (STRETCH.test(word)) return 'font-stretch';
  if (/^normal$/i.test(word)) return 'normal';
  // A function may be a weight or a size: it is the weight where a size follows it.
  const weighs = word.includes('(') ? isFontSize(wordAt(value, spaceEnd(value, at + word.length))) : readFontWeight(word) !== undefined;
  return weighs ? 'font-weight' : null;
}

/** The word of `s` at `at`, up to a space, a slash, or a string outside any brackets. */
function wordAt(s: string, at: number): string {
  let end = at;
  for (let t = tokenAt(s, at); t && t.kind !== 'space' && t.kind !== 'string' && t.kind !== 'bad-string' && !isDelim(t, '/'); t = tokenAt(s, end)) {
    end = closerOf(t) ? closeOf(s, t.start) ?? s.length : t.end;
  }
  return s.slice(at, end);
}

/** The end of the white space of `s` at `at`. */
function spaceEnd(s: string, at: number): number {
  const t = tokenAt(s, at);
  return t?.kind === 'space' ? t.end : at;
}

/** The `text-decoration` shorthand: a CSS-wide keyword for each longhand, or what each is given. */
const decoration = (value: string): Longhands | null => {
  const word = value.trim();
  return WIDE.test(word) ? ['text-decoration-line', ...Object.keys(DECORATION_RESETS)].map((prop) => [prop, word]) : decorationLonghands(value);
};

/** What `all` leaves alone, as CSS does. */
const NOT_ALL: ReadonlySet<string> = new Set(['direction', 'unicode-bidi']);

/** The `all` shorthand, which takes a CSS-wide keyword alone, as every longhand this parser knows. */
function allLonghands(value: string): Longhands | null {
  if (!WIDE.test(value.trim())) return null;
  return [...Object.keys(PROPERTIES), ...PLACING_PROPERTIES, ...animationLonghandNames(), 'container-name', 'container-type']
    .filter((prop) => !NOT_ALL.has(prop)).map((prop) => [prop, value]);
}

/** Each shorthand's longhands for a value, or null for a value it does not take; a longhand's own part may still be invalid. */
export const SHORTHANDS: ReadonlyMap<string, (value: string) => Longhands | null> = new Map([
  ['all', allLonghands],
  ['container', containerLonghands],
  ['animation', animationLonghands],
  ['font', fontLonghands],
  ['marker', (value: string): Longhands => [['marker-start', value], ['marker-mid', value], ['marker-end', value]]],
  ['text-decoration', decoration],
  // The one part of its shorthand this parser reads, so setting it sets the shorthand.
  ['font-variant-caps', (value: string): Longhands | null => (WIDE.test(value.trim()) || isVariantCaps(value) ? [['font-variant', value]] : null)],
]);

/** Whether CSS drops `prop: value` for a longhand. */
const isLonghandInvalid = (prop: string, value: string): boolean =>
  isDeclarationInvalid(prop, value) || isAnimationLonghandInvalid(prop, value) || isPlacementInvalid(prop, value) || isContainerLonghandInvalid(prop, value)
  || (!WIDE.test(value.trim()) && (isDecorationLookInvalid(prop, value) || (prop === 'line-height' && isLineHeightInvalid(value.trim()))));

/**
 * The longhands a declaration of `prop: value` sets, each shorthand expanded through the shorthands it names in turn:
 * `[[prop, value]]` for a longhand, and null where CSS drops the declaration, whole, for any part of it.
 */
export function longhandsOf(prop: string, value: string): Longhands | null {
  const expand = SHORTHANDS.get(prop);
  if (!expand) return isLonghandInvalid(prop, value) ? null : [[prop, value]];
  const parts = expand(value);
  if (!parts) return null;
  const out: Longhands = [];
  for (const [longhand, part] of parts) {
    const leaves = longhandsOf(longhand, part);
    if (!leaves) return null;
    out.push(...leaves);
  }
  return out;
}
