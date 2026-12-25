import { readCssNumber } from './cssNumber.ts';
import { getOwn } from '@weasel-js/registry';

/** One layer of a CSS `box-shadow`, lengths in px. */
export interface BoxShadow {
  inset: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  /** As written; `currentColor` when the layer names none. */
  color: string;
}

/** `css` split at each top-level `sep`, ignoring any inside parentheses. */
function splitTop(css: string, sep: RegExp): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]!;
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (depth === 0 && sep.test(ch)) {
      out.push(css.slice(start, i));
      start = i + 1;
    }
  }
  out.push(css.slice(start));
  return out.map((s) => s.trim()).filter((s) => s !== '');
}

/** An escape or a quoted string, which hold no function or bracket. */
const OPAQUE = String.raw`\\[\s\S]|(["'])(?:\\[\s\S]|(?!\1)[^\\\n\r\f])*\1?`;
const BRACKETS = new RegExp(String.raw`${OPAQUE}|[()]`, 'g');
/** `var(` as a whole function name, in any case: not the end of a longer one. */
const REFERENCES = new RegExp(String.raw`${OPAQUE}|(?<![\w-]|[^\x00-\x7f])var\(`, 'gi');

/** The index of the `)` closing the `(` at `open`, or -1. */
function closing(css: string, open: number): number {
  let depth = 0;
  const brackets = new RegExp(BRACKETS);
  brackets.lastIndex = open;
  for (let m = brackets.exec(css); m; m = brackets.exec(css)) {
    if (m[0] === '(') depth++;
    else if (m[0] === ')' && --depth === 0) return m.index;
  }
  return -1;
}

/** What substitution makes of a value: its text, or why CSS holds it invalid. */
type Expanded = { readonly css: string } | { readonly invalid: string };

/** Substitutes `var()` in a value against `tokens`. Every reference is followed even past an invalid one, so each member of a cycle is seen as one. */
function substitution(tokens: Readonly<Record<string, string>>): (value: string) => Expanded {
  const open: string[] = [];
  const cyclic = new Set<string>();

  const property = (name: string): Expanded => {
    const raw = getOwn(tokens, name);
    if (raw === undefined) return { invalid: `${name} is not in the theme and has no fallback` };
    const loop = { invalid: `${name} refers to itself` };
    const at = open.indexOf(name);
    if (at >= 0) {
      for (const member of open.slice(at)) cyclic.add(member);
      return loop;
    }
    open.push(name);
    const out = expand(raw);
    open.pop();
    return cyclic.has(name) ? loop : out;
  };

  const reference = (inner: string): Expanded => {
    const comma = inner.indexOf(',');
    const own = property((comma < 0 ? inner : inner.slice(0, comma)).trim());
    return 'css' in own || comma < 0 ? own : expand(inner.slice(comma + 1).trim());
  };

  const expand = (value: string): Expanded => {
    let css = '';
    let from = 0;
    let invalid: string | undefined;
    const references = new RegExp(REFERENCES);
    for (let m = references.exec(value); m; m = references.exec(value)) {
      if (!/^var\($/i.test(m[0])) continue;
      const start = m.index + m[0].length;
      const end = closing(value, start - 1);
      if (end < 0) return { invalid: `unclosed var() in "${value}"` };
      const part = reference(value.slice(start, end));
      if ('css' in part) css += value.slice(from, m.index) + part.css;
      else invalid ??= part.invalid;
      from = references.lastIndex = end + 1;
    }
    return invalid === undefined ? { css: css + value.slice(from) } : { invalid };
  };
  return expand;
}

/**
 * `value` with every `var(--name)` and `var(--name, fallback)` replaced as a browser would: by
 * `tokens[name]`, expanded in turn, or by the fallback when the theme has no such token or the
 * token is itself invalid: a reference in it has neither, or it is part of a loop. A resolved
 * theme can hold references (a theme's bevel names its bevel colors), and a canvas reading one
 * has no cascade to substitute them. Throws when the whole value ends invalid.
 */
export function expandVars(value: string, tokens: Readonly<Record<string, string>>): string {
  const out = substitution(tokens)(value);
  if ('invalid' in out) throw new Error(`expandVars: ${out.invalid}`);
  return out.css;
}

/** A math function, which in a shadow computes a length; a color is never one. */
const MATH = /^(?:calc|min|max|clamp|round|mod|rem|abs|sign)\(/i;

/** A `box-shadow` value's layers, first (topmost) first; `none` has none. Lengths must be px or a bare 0. */
export function parseBoxShadow(value: string): BoxShadow[] {
  if (value.trim().toLowerCase() === 'none') return [];
  return splitTop(value, /,/).map((layer) => {
    let inset = false;
    const lengths: number[] = [];
    const color: string[] = [];
    for (const word of splitTop(layer, /\s/)) {
      if (word.toLowerCase() === 'inset') { inset = true; continue; }
      const n = readCssNumber(word);
      const unit = n?.unit;
      if (n && (unit === 'px' || (unit === '' && n.value === 0))) { lengths.push(n.value); continue; }
      if (n || MATH.test(word)) throw new Error(`parseBoxShadow: ${word} is not a px length`);
      color.push(word);
    }
    if (lengths.length < 2 || lengths.length > 4) throw new Error(`parseBoxShadow: cannot read "${layer}"`);
    const [x, y, blur = 0, spread = 0] = lengths as [number, number, number?, number?];
    return { inset, x, y, blur, spread, color: color.length ? color.join(' ') : 'currentColor' };
  });
}
