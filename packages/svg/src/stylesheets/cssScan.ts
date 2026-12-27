/**
 * What the stylesheet parser and the at-rule condition evaluators share above
 * tokens: comments, top-level splitting, names, and single declarations.
 */
import { cssUnescape } from '@weasel-js/registry';
import { CSS_WIDE_KEYWORDS } from '../properties/cssWide';
import { closeOf, closerOf, cssTokens, escapeEnd, isDelim, tokenAt, type CssToken } from './cssTokens';

/** One `prop: value [!important]` declaration. */
export interface Declaration {
  readonly prop: string;
  readonly value: string;
  readonly important: boolean;
}

/** `s` with each token `drop` takes written as `by`. */
function replacing(s: string, drop: CssToken['kind'], by: string): string {
  let out = '';
  for (let t = tokenAt(s, 0); t; t = tokenAt(s, t.end)) out += t.kind === drop ? by : s.slice(t.start, t.end);
  return out;
}

/** `s` with a space for each `/* … *\/` comment, for a value or a condition, where whitespace only parts tokens. */
export function stripComments(s: string): string {
  return s.includes('/*') ? replacing(s, 'comment', ' ') : s;
}

/** `s` with a space for each XML marker a `<style>` can carry around its sheet, as CSS ignores them there. */
export function stripMarkers(s: string): string {
  return /<!|-->|]]>/.test(s) ? replacing(s, 'marker', ' ') : s;
}

/** Selector text without its comments, where whitespace would be a combinator: one stays, empty, only where the
 *  tokens around it would read as one without it. */
export function selectorText(s: string): string {
  if (!s.includes('/*')) return s.trim();
  let out = '';
  let last = '';
  let parted = false;
  for (let t = tokenAt(s, 0); t; t = tokenAt(s, t.end)) {
    if (t.kind === 'comment') {
      parted = true;
      continue;
    }
    const text = s.slice(t.start, t.end);
    const spaces = t.kind === 'space' && last.trim() === '';
    if (parted && last !== '' && !spaces && tokenAt(last + text, 0)!.end !== last.length) out += '/**/';
    out += text;
    last = text;
    parted = false;
  }
  return out.trim();
}

/**
 * Split `s` on `sep` wherever it sits outside strings, `url()`, comments, and (), [] nesting.
 * With `dropBlocks`, a `{…}` block at depth zero is discarded along with the
 * prelude before it, back to the previous separator.
 */
export function splitTopLevel(s: string, sep: string, dropBlocks = false): string[] {
  const parts: string[] = [];
  let start = 0;
  let t = tokenAt(s, 0);
  while (t) {
    let end = t.end;
    if (t.kind !== 'string' && t.kind !== 'bad-string' && t.kind !== 'url' && t.kind !== 'comment') {
      for (let i = t.start; i < t.end; i = s[i] === '\\' ? escapeEnd(s, i) : i + 1) {
        if (s[i] !== sep) continue;
        parts.push(s.slice(start, i));
        start = i + 1;
      }
      const closer = closerOf(t);
      if (closer && (closer !== '}' || dropBlocks)) {
        end = closeOf(s, t.start) ?? s.length;
        if (closer === '}') start = end;
      }
    }
    t = tokenAt(s, end);
  }
  parts.push(s.slice(start));
  return parts;
}

/** The parts of `s` that white space outside strings and brackets sets apart, each as written. */
export function splitSpaces(s: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let t = tokenAt(s, 0); t;) {
    const end = closerOf(t) ? closeOf(s, t.start) ?? s.length : t.end;
    if (t.kind === 'space') {
      parts.push(s.slice(start, t.start));
      start = end;
    }
    t = tokenAt(s, end);
  }
  parts.push(s.slice(start));
  return parts.filter(Boolean);
}

/** The name `s` is, an identifier or a string, with its escapes resolved; null where it is not exactly one. */
export function nameOf(s: string): { value: string; quoted: boolean } | null {
  const tokens = [...cssTokens(s)].filter((t) => t.kind !== 'space');
  const [only] = tokens;
  if (tokens.length !== 1 || (only.kind !== 'ident' && only.kind !== 'string')) return null;
  return { value: only.value, quoted: only.kind === 'string' };
}

/** The custom identifier `t` is, unescaped; null for any other token, a CSS-wide keyword, or a word of `reserved`,
 *  which is lowercase. */
export function customIdent(t: CssToken | undefined, reserved: readonly string[] = []): string | null {
  if (t?.kind !== 'ident') return null;
  const word = t.value.toLowerCase();
  return CSS_WIDE_KEYWORDS.has(word) || reserved.includes(word) ? null : t.value;
}

const PROP_NAME = /^-?[a-z_][a-z0-9_-]*$/;

/**
 * Parse a CSS declaration block — a `style=""` value or a rule body — in
 * source order. Malformed declarations are dropped, as CSS does.
 */
export function parseDeclarations(block: string): Declaration[] {
  const out: Declaration[] = [];
  for (const part of splitTopLevel(stripComments(block), ';', true)) {
    const d = parseDeclaration(part);
    if (d) out.push(d);
  }
  return out;
}

/** Where the `!important` that ends `value` starts; null where none does. */
function priorityAt(value: string): number | null {
  if (!value.includes('!')) return null;
  const tokens = [...cssTokens(value)].filter((t) => t.kind !== 'space');
  const [bang, word] = tokens.slice(-2);
  return isDelim(bang, '!') && word?.kind === 'ident' && word.value.toLowerCase() === 'important' ? bang.start : null;
}

/** Whether a newline cuts off a string in `value`, which makes the declaration invalid. */
function hasBadString(value: string): boolean {
  if (!/["']/.test(value) || !/[\n\r\f]/.test(value)) return false;
  for (const t of cssTokens(value)) if (t.kind === 'bad-string') return true;
  return false;
}

/** Parse one `prop: value [!important]`, or null when it is malformed. */
export function parseDeclaration(text: string): Declaration | null {
  const colon = text.indexOf(':');
  if (colon < 0) return null;
  const prop = cssUnescape(text.slice(0, colon).trim()).toLowerCase();
  if (!PROP_NAME.test(prop)) return null;
  const written = text.slice(colon + 1);
  if (hasBadString(written)) return null;
  const priority = priorityAt(written);
  const value = (priority === null ? written : written.slice(0, priority)).trim();
  if (!value) return null;
  return { prop, value, important: priority !== null };
}
