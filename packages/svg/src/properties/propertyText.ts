/** The keyword and text readers {@link PROPERTIES} reads presentation properties through. */

import type { FontVariantCaps, TextTransform } from '@weasel-js/text';
import { getOwn } from '@weasel-js/registry';
import type { Warn } from './propertyLengths';
import { dimension } from './propertyLengths';
import { cssQuantity, cssValueWithin } from '../stylesheets/cssNumeric';
import { cssCalls } from '../stylesheets/cssCalls';
import { customIdent } from '../stylesheets/cssScan';
import { closeOf, cssTokens, hasSubstitution, tokenAt } from '../stylesheets/cssTokens';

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

const OBLIQUE_ANGLE = /^oblique\s+(.+)$/is;

export function readFontStyle(v: string, warn: Warn): 'normal' | 'italic' | undefined {
  const word = keyword('normal', 'italic', 'oblique')(v);
  if (word === 'normal' || word === 'italic') return word;
  const angle = OBLIQUE_ANGLE.exec(v)?.[1];
  if (word === 'oblique' || (angle !== undefined && cssValueWithin(angle, 'angle', -90, 90) !== null)) {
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
  const q = cssQuantity(v);
  if (!q || (q.type !== 'number' && q.type !== 'length') || (!q.math && q.v < 0)) return undefined;
  if (q.type === 'number' || (q.v <= 0 && (!q.math || !q.unknown))) return Math.max(0, q.v);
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

const VARIANT_LISTS: ReadonlySet<string> = new Set(['styleset', 'character-variant']);

function variantWords(value: string): string[] | null {
  const words: string[] = [];
  for (let t = tokenAt(value, 0); t;) {
    let next = t.end;
    if (t.kind === 'ident') words.push(t.value.toLowerCase());
    else if (t.kind === 'function') {
      next = closeOf(value, t.start) ?? value.length;
      const call = cssCalls(value.slice(t.start, next))?.[0];
      if (!call || !validVariantCall(call.name, call.args)) return null;
      words.push(`${call.name}()`);
    } else if (t.kind !== 'space' && t.kind !== 'comment') return null;
    t = tokenAt(value, next);
  }
  if (words.length === 1 && (words[0] === 'normal' || words[0] === 'none')) return words;
  const choices = words.map((w) => VARIANT_CHOICE.get(w));
  return !words.length || choices.includes(undefined) || new Set(choices).size < choices.length ? null : words;
}

function validVariantCall(name: string, args: readonly string[]): boolean {
  if (!VARIANT_CHOICE.has(`${name}()`) || (!VARIANT_LISTS.has(name) && args.length !== 1)) return false;
  return args.length > 0 && args.every((arg) => {
    const tokens = [...cssTokens(arg)].filter((t) => t.kind !== 'space');
    return tokens.length === 1 && customIdent(tokens[0], ['default']) !== null;
  });
}

/** Whether CSS rejects the shorthand before substituting any computed values. */
export function badFontVariant(v: string): boolean {
  return !hasSubstitution(v) && variantWords(v) === null;
}

/** Whether `v` is one of the words `font-variant-caps` takes, or holds a `var()` that may be. */
export const isVariantCaps = (v: string): boolean => {
  const word = v.trim().toLowerCase();
  return word === 'normal' || CAPS_WORDS.includes(word) || word.includes('var(');
};

/** `small-caps`, or the `normal` a `font-variant` naming no caps resets to; any other variant is one the run model
 *  does not carry, and other caps leave the inherited ones. */
export function readFontVariant(v: string, warn: Warn): FontVariantCaps | undefined {
  const words = variantWords(v);
  if (!words) return undefined;
  let out: FontVariantCaps | undefined = 'normal';
  for (const t of words) {
    if (t === 'normal') continue;
    if (t === 'none') {
      warn('font-variant "none": ligature suppression is not modeled; dropped');
      continue;
    }
    if (t === 'small-caps') out = t;
    else {
      warn(`font-variant "${v}": "${t}" is not modeled; dropped`);
      if (CAPS_WORDS.includes(t)) out = undefined;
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

/** What each axis of a box does with what runs past its edges. */
export interface AxisOverflow { readonly x: 'visible' | 'hidden'; readonly y: 'visible' | 'hidden' }

/** `overflow`, for both axes or `x` then `y`, as SVG reads it: `auto` shows what runs past the edges, and `scroll` hides it. */
export function readOverflow(v: string): AxisOverflow | undefined {
  const words = v.toLowerCase().split(/\s+/);
  if (words.length > 2) return undefined;
  const x = getOwn(OVERFLOW, words[0]);
  const y = getOwn(OVERFLOW, words[words.length - 1]);
  return x && y && { x, y };
}
