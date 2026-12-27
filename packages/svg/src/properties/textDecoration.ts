/** `text-decoration`: the shorthand, the grammar of each longhand it sets, and the reader of the one longhand this parser draws. */
import { splitTopLevel } from '../stylesheets/cssScan';
import { parsePaintAttr } from './color';
import { isLengthUnit } from './lengthUnits';
import { dimension, type Warn } from './propertyLengths';

export interface Decoration { underline?: boolean; strikethrough?: boolean; overline?: boolean }

type Longhand = 'text-decoration-line' | 'text-decoration-style' | 'text-decoration-color' | 'text-decoration-thickness';

const LINES = new Set(['none', 'underline', 'overline', 'line-through', 'blink']);
const STYLES = new Set(['solid', 'double', 'dotted', 'dashed', 'wavy']);

/** The longhands beside the line, at the value the shorthand resets each to. */
export const DECORATION_RESETS = {
  'text-decoration-style': 'solid', 'text-decoration-color': 'currentcolor', 'text-decoration-thickness': 'auto',
} as const satisfies Partial<Record<Longhand, string>>;

const wordsOf = (v: string): string[] => splitTopLevel(v.replace(/\s/g, ' '), ' ').filter(Boolean);

function isThickness(word: string): boolean {
  if (word === 'auto' || word === 'from-font' || /^(?:calc|min|max|clamp)\(/.test(word)) return true;
  const d = dimension(word);
  return d != null && (d.unit === '%' || isLengthUnit(d.unit) || (d.unit === '' && d.n === 0));
}

/** The longhand `written` is a word of, or null for none. A function this parser does not know is taken for a color. */
function longhandOfWord(written: string): Longhand | null {
  const word = written.toLowerCase();
  if (LINES.has(word)) return 'text-decoration-line';
  if (STYLES.has(word)) return 'text-decoration-style';
  if (isThickness(word)) return 'text-decoration-thickness';
  const isColor = parsePaintAttr(word)?.kind === 'solid' || (word.includes('(') && !word.startsWith('url('));
  return isColor ? 'text-decoration-color' : null;
}

/** The `text-decoration` shorthand's longhands, each it leaves out at its initial value; null for a value CSS rejects,
 *  though a line it combines wrongly is left for the longhand to refuse. No CSS-wide keyword is handled here. */
export function decorationLonghands(value: string): [Longhand, string][] | null {
  const words = wordsOf(value);
  const set = new Map<Longhand, string>();
  for (const word of words) {
    const longhand = longhandOfWord(word);
    const before = longhand && set.get(longhand);
    if (longhand === null || (before !== undefined && longhand !== 'text-decoration-line')) return null;
    set.set(longhand, before === undefined ? word : `${before} ${word}`);
  }
  if (words.length === 0) return null;
  return Object.entries({ 'text-decoration-line': 'none', ...DECORATION_RESETS })
    .map(([longhand, initial]) => [longhand as Longhand, set.get(longhand as Longhand) ?? initial]);
}

/** Whether CSS rejects `v` as a `text-decoration-line`: a word that is no line, `none` beside another, or one twice. */
export function badDecorationLine(v: string): boolean {
  if (v.includes('(')) return false;
  const words = wordsOf(v.toLowerCase());
  return words.length === 0 || !words.every((w) => LINES.has(w)) || new Set(words).size < words.length
    || (words.length > 1 && words.includes('none'));
}

/** Whether CSS drops `prop: value`, no CSS-wide keyword, for a decoration's style, color, or thickness; false for any other property. */
export function isDecorationLookInvalid(prop: string, value: string): boolean {
  if (!Object.hasOwn(DECORATION_RESETS, prop) || value.includes('(')) return false;
  const words = wordsOf(value);
  return words.length !== 1 || longhandOfWord(words[0]!) !== prop;
}

export function readDecorationLine(v: string, warn: Warn): Decoration | undefined {
  if (badDecorationLine(v)) return undefined;
  const out: Decoration = {};
  for (const t of wordsOf(v.toLowerCase())) {
    if (t === 'underline') out.underline = true;
    else if (t === 'line-through') out.strikethrough = true;
    else if (t === 'overline') out.overline = true;
    // CSS lets a renderer decline to blink, so dropping it honors it.
    else if (t !== 'none' && t !== 'blink') warn(`text-decoration-line "${v}": "${t}" is not modeled; dropped`);
  }
  return out;
}
