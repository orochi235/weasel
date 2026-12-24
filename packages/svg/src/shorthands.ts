/** The CSS shorthands the cascade orders against the longhands they set, and the longhands read as the shorthand they are part of. */
import { containerLonghands, isContainerLonghandInvalid } from './container';
import { animationLonghands, isAnimationLonghandInvalid } from './cssTiming';
import { isDeclarationInvalid } from './properties';
import { splitTopLevel } from './cssScan';

type Longhands = [string, string][];

const WIDE = /^(?:inherit|initial|unset|revert|revert-layer)$/i;
const STRETCH = /^(?:(?:ultra-|extra-|semi-)?(?:condensed|expanded))$/i;
const STYLE = /^(?:italic|oblique)$/i;
const WEIGHT = /^(?:bold|bolder|lighter|\d+(?:\.\d+)?)$/i;
const SIZE = /^(?:[+]?(?:\d+\.?\d*|\.\d+)(?:[a-z]+|%)|0|(?:xx?-|xxx-)?(?:small|large)|medium|smaller|larger)$/i;

const FONT = ['font-style', 'font-variant', 'font-weight', 'font-stretch', 'font-size', 'line-height', 'font-family'] as const;

/** The `font` shorthand as the longhands it sets, each it leaves out at its initial value; null for a value CSS
 *  rejects, or a system font's name, which names no face here. */
function fontLonghands(value: string): Longhands | null {
  if (WIDE.test(value.trim())) return FONT.map((prop) => [prop, value]);
  const words = splitTopLevel(value.trim().replace(/\s*\/\s*/, '/').replace(/\s+/g, ' '), ' ');
  const set: Record<(typeof FONT)[number], string> = {
    'font-style': 'normal', 'font-variant': 'normal', 'font-weight': 'normal', 'font-stretch': 'normal', 'font-size': '', 'line-height': 'normal', 'font-family': '',
  };
  let i = 0;
  for (; i < words.length; i++) {
    const word = words[i]!;
    if (STYLE.test(word)) set['font-style'] = word;
    else if (/^small-caps$/i.test(word)) set['font-variant'] = word;
    else if (STRETCH.test(word)) set['font-stretch'] = word;
    // `0` is both a size and, out of range, a weight.
    else if (WEIGHT.test(word) && Number(word) !== 0) set['font-weight'] = word;
    else if (!/^normal$/i.test(word)) break;
  }
  const [size = '', height] = (words[i] ?? '').split('/');
  const family = words.slice(i + 1).join(' ');
  if (!SIZE.test(size) || family === '') return null;
  set['font-size'] = size;
  if (height !== undefined) set['line-height'] = height;
  set['font-family'] = family;
  return FONT.map((prop) => [prop, set[prop]]);
}

/** Each shorthand's longhands for a value, or null for a value it does not take; a longhand's own part may still be invalid. */
export const SHORTHANDS: ReadonlyMap<string, (value: string) => Longhands | null> = new Map([
  ['container', containerLonghands],
  ['animation', animationLonghands],
  ['font', fontLonghands],
  ['marker', (value: string): Longhands => [['marker-start', value], ['marker-mid', value], ['marker-end', value]]],
  // Each is the one part of its shorthand this parser reads, so setting it sets the shorthand.
  ['font-variant-caps', (value: string): Longhands => [['font-variant', value]]],
  ['text-decoration-line', (value: string): Longhands => [['text-decoration', value]]],
]);

/** Whether CSS drops `prop: value` for a longhand. */
const isLonghandInvalid = (prop: string, value: string): boolean =>
  isDeclarationInvalid(prop, value) || isAnimationLonghandInvalid(prop, value) || isContainerLonghandInvalid(prop, value);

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
