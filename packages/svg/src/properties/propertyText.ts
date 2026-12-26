/** The keyword and text readers {@link PROPERTIES} reads presentation properties through. */

import type { FontVariantCaps, TextTransform } from '@weasel-js/text';
import { getOwn } from '@weasel-js/registry';
import type { Warn } from './propertyLengths';
import { dimension } from './propertyLengths';
import { isLengthUnit } from './lengthUnits';
import { parsePaintAttr } from './color';

/** `text-transform` keywords the runs model carries. */
const TEXT_TRANSFORMS: ReadonlySet<string> = new Set(['none', 'uppercase', 'lowercase', 'capitalize']);

/** CSS keywords are ASCII case-insensitive, so every reader folds case before comparing one. */
export const keyword = <W extends string>(...words: W[]) => (v: string): W | undefined => {
  const k = v.toLowerCase();
  return (words as string[]).includes(k) ? (k as W) : undefined;
};

export function readFontWeight(v: string): 'normal' | 'bold' | 'bolder' | 'lighter' | number | undefined {
  const word = keyword('normal', 'bold', 'bolder', 'lighter')(v);
  if (word) return word;
  const d = dimension(v);
  return d && d.unit === '' && d.n >= 1 && d.n <= 1000 ? d.n : undefined;
}

const OBLIQUE_ANGLE = /^oblique\s+[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:deg|grad|rad|turn)$/i;

export function readFontStyle(v: string, warn: Warn): 'normal' | 'italic' | undefined {
  const word = keyword('normal', 'italic', 'oblique')(v);
  if (word === 'normal' || word === 'italic') return word;
  if (word === 'oblique' || OBLIQUE_ANGLE.test(v)) {
    warn(`font-style "${v}" is read as italic`);
    return 'italic';
  }
  return undefined;
}

/** The weight `bolder` or `lighter` computes to over an inherited `parent`, by CSS Fonts 4's table. */
export function relativeWeight(word: 'bolder' | 'lighter', parent: number): number {
  if (word === 'bolder') return parent < 350 ? 400 : parent < 550 ? 700 : parent < 900 ? 900 : parent;
  return parent < 100 ? parent : parent < 550 ? 100 : parent < 750 ? 400 : 700;
}

/** A read `font-weight` as a number, `bolder` and `lighter` taken over `parent`. */
export function numericFontWeight(w: ReturnType<typeof readFontWeight>, parent = 400): number | undefined {
  if (w === 'normal') return 400;
  if (w === 'bold') return 700;
  if (w === 'bolder' || w === 'lighter') return relativeWeight(w, parent);
  return w;
}

export interface Decoration { underline?: boolean; strikethrough?: boolean; overline?: boolean }

const DECORATION_LINES = new Set(['none', 'underline', 'overline', 'line-through', 'blink']);

/** Whether `v` combines line keywords CSS rejects: `none` beside another, or one twice. */
export function badDecorationLine(v: string): boolean {
  const lines = v.toLowerCase().split(/\s+/).filter((t) => DECORATION_LINES.has(t));
  return new Set(lines).size < lines.length || (lines.length > 1 && lines.includes('none'));
}

const DECORATION_STYLES = new Set(['solid', 'double', 'dotted', 'dashed', 'wavy']);

/** A `text-decoration-thickness` word: `auto`, `from-font`, or a length or percentage. */
function isDecorationThickness(t: string): boolean {
  if (t === 'auto' || t === 'from-font') return true;
  const d = dimension(t);
  return d != null && (d.unit === '%' || isLengthUnit(d.unit) || (d.unit === '' && d.n === 0));
}

/** Whether CSS rejects `v` as a `text-decoration` shorthand: a bad line, a word that is no line, style, thickness, or
 *  color, or two of one kind. A value holding a function is checked for its lines alone, since its words split it. */
export function badDecoration(v: string): boolean {
  if (badDecorationLine(v)) return true;
  if (v.includes('(')) return false;
  const seen = { style: 0, thickness: 0, color: 0 };
  for (const t of v.toLowerCase().split(/\s+/)) {
    if (DECORATION_LINES.has(t)) continue;
    if (DECORATION_STYLES.has(t)) seen.style++;
    else if (isDecorationThickness(t)) seen.thickness++;
    else if (t === 'currentcolor' || parsePaintAttr(t)?.kind === 'solid') seen.color++;
    else return true;
  }
  return seen.style > 1 || seen.thickness > 1 || seen.color > 1;
}

export function readDecoration(v: string, warn: Warn): Decoration | undefined {
  if (badDecoration(v)) return undefined;
  const out: Decoration = {};
  for (const t of v.toLowerCase().split(/\s+/)) {
    if (t === 'underline') out.underline = true;
    else if (t === 'line-through') out.strikethrough = true;
    else if (t === 'overline') out.overline = true;
    // CSS lets a renderer decline to blink, so dropping it honors it.
    else if (t !== 'none' && t !== 'blink') warn(`text-decoration "${v}": "${t}" is not modeled; dropped`);
  }
  return out;
}

/** The `white-space` keywords that stand alone, as the collapse word each means. */
const WHITE_SPACE_ALONE: ReadonlyMap<string, string> = new Map([
  ['normal', 'collapse'], ['pre', 'preserve'], ['pre-wrap', 'preserve'], ['pre-line', 'preserve-breaks'],
]);
const COLLAPSE_WORDS: ReadonlySet<string> = new Set(['collapse', 'preserve', 'preserve-breaks', 'preserve-spaces', 'break-spaces']);
const WRAP_WORDS: ReadonlySet<string> = new Set(['wrap', 'nowrap']);

/** The collapse word of a `white-space`: a keyword that stands alone, or at most one collapse word and one wrap word in
 *  either order. `undefined` for a value CSS rejects. */
function collapseWord(v: string): string | undefined {
  const words = v.trim().toLowerCase().split(/\s+/);
  const alone = words.length === 1 ? WHITE_SPACE_ALONE.get(words[0]!) : undefined;
  if (alone) return alone;
  const collapse = words.filter((w) => COLLAPSE_WORDS.has(w));
  const wrap = words.filter((w) => WRAP_WORDS.has(w));
  if (collapse.length > 1 || wrap.length > 1 || collapse.length + wrap.length < words.length) return undefined;
  return collapse[0] ?? 'collapse';
}

/** Whether a text keeps its white space, all of it or none: a value that keeps only its line breaks is read as keeping
 *  none, and one that keeps only its spaces as keeping all. */
export function readWhiteSpace(v: string, warn: Warn): 'collapse' | 'preserve' | undefined {
  const word = collapseWord(v);
  if (word === undefined) return undefined;
  if (word === 'preserve-breaks') warn(`white-space "${v}" is read as normal: its line breaks fold to spaces`);
  if (word === 'preserve-spaces') warn(`white-space "${v}" is read as preserve: its line breaks and tabs are kept, where CSS turns them to spaces`);
  return word === 'collapse' || word === 'preserve-breaks' ? 'collapse' : 'preserve';
}

/** A `tab-size` in spaces; a length has no font here to be a count of them in. */
export function readTabSize(v: string, warn: Warn): number | undefined {
  const d = dimension(v);
  if (!d || d.n < 0) return undefined;
  if (d.unit === '' || d.n === 0) return d.n;
  if (!isLengthUnit(d.unit)) return undefined;
  warn(`tab-size "${v}" is a length, which is not read; tabs stop every 8 spaces`);
  return 8;
}

const CAPS_WORDS = ['small-caps', 'all-small-caps', 'petite-caps', 'all-petite-caps', 'unicase', 'titling-caps'];

/** The words of a `font-variant` beside `normal` and `none`, by the choice each makes: one value makes each once. */
const VARIANT_CHOICE: ReadonlyMap<string, string> = new Map([
  CAPS_WORDS,
  ['common-ligatures', 'no-common-ligatures'], ['discretionary-ligatures', 'no-discretionary-ligatures'],
  ['historical-ligatures', 'no-historical-ligatures'], ['contextual', 'no-contextual'],
  ['lining-nums', 'oldstyle-nums'], ['proportional-nums', 'tabular-nums'], ['diagonal-fractions', 'stacked-fractions'],
  ['ordinal'], ['slashed-zero'],
  ['jis78', 'jis83', 'jis90', 'jis04', 'simplified', 'traditional'], ['full-width', 'proportional-width'], ['ruby'],
  ['sub', 'super'], ['text', 'emoji', 'unicode'], ['historical-forms'],
  ['stylistic()'], ['styleset()'], ['character-variant()'], ['swash()'], ['ornaments()'], ['annotation()'],
].flatMap((words) => words.map((w) => [w, words[0]!] as const)));

/** The words of a `font-variant`, each function of it as its name and `()`. */
const variantWords = (v: string): string[] => v.trim().toLowerCase().replace(/([a-z-]+)\([^()]*\)/g, ' $1() ').trim().split(/\s+/);

/** Whether CSS rejects `v` as a `font-variant` shorthand: a word it does not have, `normal` or `none` beside another,
 *  or two words making one choice. A value holding a function that is no variant's, such as `var()`, is not checked. */
export function badFontVariant(v: string): boolean {
  const words = variantWords(v);
  if (words.length === 1 && (words[0] === 'normal' || words[0] === 'none')) return false;
  if (words.some((w) => w.includes('(') && !VARIANT_CHOICE.has(w))) return false;
  const choices = words.map((w) => VARIANT_CHOICE.get(w));
  return choices.includes(undefined) || new Set(choices).size < choices.length;
}

/** Whether `v` is one of the words `font-variant-caps` takes, or holds a `var()` that may be. */
export const isVariantCaps = (v: string): boolean => {
  const word = v.trim().toLowerCase();
  return word === 'normal' || CAPS_WORDS.includes(word) || word.includes('var(');
};

/** `small-caps`, or the `normal` a `font-variant` naming no caps resets to; any other variant is one the run model
 *  does not carry, and other caps leave the inherited ones. */
export function readFontVariant(v: string, warn: Warn): FontVariantCaps | undefined {
  if (badFontVariant(v)) return undefined;
  let out: FontVariantCaps | undefined = 'normal';
  for (const t of variantWords(v)) {
    if (t === 'normal' || t === 'none') continue;
    if (t === 'small-caps') out = t;
    else {
      warn(`font-variant "${v}": "${t}" is not modeled; dropped`);
      if (CAPS_WORDS.includes(t) || !VARIANT_CHOICE.has(t)) out = undefined;
    }
  }
  return out;
}

/** The `dominant-baseline` keywords the text importer places a box by; it reads every other as `alphabetic`. */
const PLACED_BASELINES = new Set(['auto', 'alphabetic', 'text-before-edge', 'text-top', 'hanging', 'middle', 'central']);
const BASELINES = [
  'auto', 'alphabetic', 'ideographic', 'middle', 'central', 'mathematical', 'hanging', 'text-top', 'text-bottom',
  'use-script', 'no-change', 'reset-size', 'text-before-edge', 'text-after-edge',
] as const;

export function readDominantBaseline(v: string, warn: Warn): (typeof BASELINES)[number] | undefined {
  const word = keyword(...BASELINES)(v);
  if (word && !PLACED_BASELINES.has(word)) warn(`dominant-baseline "${v}" is read as alphabetic`);
  return word;
}

const CASE_TRANSFORMS = new Set(['uppercase', 'lowercase', 'capitalize']);
const WIDTH_TRANSFORMS = new Set(['full-width', 'full-size-kana']);

/** A `text-transform`'s case, `none` where it sets none; the width transforms and `math-auto`, which the runs
 *  model does not carry, are warned of and dropped. */
export function readTextTransform(v: string, warn: Warn): TextTransform | undefined {
  const words = v.toLowerCase().split(/\s+/);
  if (words.length === 1 && TEXT_TRANSFORMS.has(words[0])) return words[0] as TextTransform;
  if (words.length === 1 && words[0] === 'math-auto') {
    warn('text-transform "math-auto" is not modeled; read as none');
    return 'none';
  }
  const cases = words.filter((w) => CASE_TRANSFORMS.has(w));
  const widths = words.filter((w) => WIDTH_TRANSFORMS.has(w));
  if (cases.length > 1 || new Set(widths).size < widths.length || cases.length + widths.length < words.length) return undefined;
  warn(`text-transform "${v}": ${widths.join(' and ')} is not modeled; dropped`);
  return (cases[0] ?? 'none') as TextTransform;
}

const DISPLAY_OUTSIDE = new Set(['block', 'inline', 'run-in']);
const DISPLAY_INSIDE = new Set(['flow', 'flow-root', 'table', 'flex', 'grid', 'ruby', 'math']);
/** The `display` keywords that stand alone. */
const DISPLAY_ALONE = new Set([
  'none', 'contents', 'list-item', 'inline-block', 'inline-table', 'inline-flex', 'inline-grid',
  'table-row-group', 'table-header-group', 'table-footer-group', 'table-row', 'table-cell', 'table-column-group',
  'table-column', 'table-caption', 'ruby-base', 'ruby-text', 'ruby-base-container', 'ruby-text-container',
]);

/** Whether CSS rejects `v` as a `display`: a keyword it does not have, or keywords it does not combine. */
export function badDisplay(v: string): boolean {
  const words = v.toLowerCase().split(/\s+/);
  if (words.length === 1) {
    return !DISPLAY_ALONE.has(words[0]) && !DISPLAY_OUTSIDE.has(words[0]) && !DISPLAY_INSIDE.has(words[0]);
  }
  const outside = words.filter((w) => DISPLAY_OUTSIDE.has(w));
  const inside = words.filter((w) => DISPLAY_INSIDE.has(w));
  const listItem = words.filter((w) => w === 'list-item');
  if (outside.length > 1 || inside.length > 1 || listItem.length > 1) return true;
  if (outside.length + inside.length + listItem.length < words.length) return true;
  return listItem.length === 1 && inside.length === 1 && inside[0] !== 'flow' && inside[0] !== 'flow-root';
}

const OVERFLOW: Readonly<Record<string, 'visible' | 'hidden'>> = {
  visible: 'visible', auto: 'visible', hidden: 'hidden', clip: 'hidden', scroll: 'hidden',
};

/** `overflow`, for one axis or each, as SVG reads it: `auto` shows what runs past the edges, and `scroll` hides it. */
export function readOverflow(v: string): 'visible' | 'hidden' | undefined {
  const axes = v.toLowerCase().split(/\s+/).map((word) => getOwn(OVERFLOW, word));
  if (axes.length > 2 || axes.includes(undefined)) return undefined;
  return axes.includes('hidden') ? 'hidden' : 'visible';
}
