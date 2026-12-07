/** The keyword and text readers {@link PROPERTIES} reads presentation properties through. */

import type { FontVariantCaps, TextTransform } from '@weasel-js/text';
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

const CAPS_VARIANTS = new Set(['small-caps', 'all-small-caps', 'petite-caps', 'all-petite-caps', 'unicase', 'titling-caps']);

/** Whether CSS rejects `v` as a `font-variant` shorthand: `normal` or `none` beside another word, a word twice, or
 *  two caps keywords. A value holding a function is not checked, since its words split it. */
export function badFontVariant(v: string): boolean {
  if (v.includes('(')) return false;
  const words = v.toLowerCase().split(/\s+/);
  if (words.length > 1 && (words.includes('normal') || words.includes('none'))) return true;
  return new Set(words).size < words.length || words.filter((w) => CAPS_VARIANTS.has(w)).length > 1;
}

/** `small-caps` or `normal`, out of what may be a CSS 3 shorthand; any other
 *  variant is one the run model does not carry. */
export function readFontVariant(v: string, warn: Warn): FontVariantCaps | undefined {
  if (badFontVariant(v)) return undefined;
  let out: FontVariantCaps | undefined;
  for (const t of v.toLowerCase().split(/\s+/)) {
    if (t === 'small-caps' || t === 'normal') out = t;
    else if (t) warn(`font-variant "${v}": "${t}" is not modeled; dropped`);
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
