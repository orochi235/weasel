/** CSS Syntax 3 tokens, as far as a stylesheet's structure and its selectors need them. */
import { cssUnescape } from '@weasel-js/registry';

/**
 * `function` runs through its `(`, `url` through the `)` of an unquoted one, and `number` through its unit.
 * `bad-string` is one an unescaped newline cuts off, which it stops before.
 * `marker` is one an XML `<style>` can carry around its sheet: `<!--`, `-->`, `<![CDATA[`, or `]]>`.
 */
export type CssTokenKind =
  | 'ident' | 'function' | 'at' | 'hash' | 'string' | 'bad-string' | 'url' | 'number' | 'space' | 'comment' | 'marker' | 'delim';

/** One token of CSS source: its kind, its value, and where it sits in the source. */
export interface CssToken {
  readonly kind: CssTokenKind;
  /** A name or a string's contents, unescaped, without the `@`, `#`, `(`, or quotes; any other token as written. */
  readonly value: string;
  readonly start: number;
  readonly end: number;
}

const MARKERS = ['<!--', '-->', '<![CDATA[', ']]>'];
const NEWLINE = /[\n\r\f]/;
const SPACE = /[ \t\n\r\f]/;
const NAME_START = /[a-zA-Z_\u0080-\uffff]/;
const NAME_CHAR = /[\w\u0080-\uffff-]/;
const NUMBER = /[+-]?(?:\d*\.)?\d+(?:[eE][+-]?\d+)?/y;

/** The end of the CSS escape whose backslash is at `i`: up to six hex digits and one whitespace, or one character. */
export function escapeEnd(s: string, i: number): number {
  let j = i + 1;
  while (j < s.length && j < i + 7 && /[0-9a-fA-F]/.test(s[j])) j++;
  if (j > i + 1 && !SPACE.test(s[j] ?? '')) return j;
  return Math.min(s[j] === '\r' && s[j + 1] === '\n' ? j + 2 : j + 1, s.length);
}

const startsEscape = (s: string, i: number): boolean => s[i] === '\\' && i + 1 < s.length && !NEWLINE.test(s[i + 1]);

function startsName(s: string, i: number): boolean {
  const at = s[i] === '-' ? i + 1 : i;
  return (at > i && s[at] === '-') || NAME_START.test(s[at] ?? '') || startsEscape(s, at);
}

function nameEnd(s: string, i: number): number {
  let j = i;
  for (;;) {
    if (startsEscape(s, j)) j = escapeEnd(s, j);
    else if (j < s.length && NAME_CHAR.test(s[j])) j++;
    else return j;
  }
}

/** The string whose quote is at `start`, which runs to the end of the input where none closes it, or as a
 *  `bad-string` to an unescaped newline. A backslash that ends the input inside a string is dropped, as CSS drops it there. */
function stringToken(s: string, start: number): CssToken {
  let j = start + 1;
  let body = s.length;
  while (j < s.length && s[j] !== s[start] && !NEWLINE.test(s[j])) {
    if (s[j] !== '\\') j++;
    else if (j + 1 === s.length) body = j++;
    else j = escapeEnd(s, j);
  }
  const value = cssUnescape(s.slice(start + 1, Math.min(j, body)));
  if (j < s.length && s[j] !== s[start]) return { kind: 'bad-string', value, start, end: j };
  return { kind: 'string', value, start, end: Math.min(j + 1, s.length) };
}

/** The end of the unquoted `url(` whose contents start at `i`, or null where they are a string. */
function urlEnd(s: string, i: number): number | null {
  let j = i;
  while (j < s.length && SPACE.test(s[j])) j++;
  if (s[j] === '"' || s[j] === "'") return null;
  while (j < s.length) {
    if (s[j] === '\\') j = escapeEnd(s, j);
    else if (s[j++] === ')') return j;
  }
  return s.length;
}

function nameToken(s: string, start: number): CssToken {
  const end = nameEnd(s, start);
  const value = cssUnescape(s.slice(start, end));
  if (s[end] !== '(') return { kind: 'ident', value, start, end };
  const url = value.toLowerCase() === 'url' ? urlEnd(s, end + 1) : null;
  return url === null ? { kind: 'function', value, start, end: end + 1 } : { kind: 'url', value: s.slice(start, url), start, end: url };
}

/** The token of `s` that starts at `i`, or null at its end. */
export function tokenAt(s: string, i: number): CssToken | null {
  if (i >= s.length) return null;
  const ch = s[i];
  const raw = (kind: CssTokenKind, end: number): CssToken => ({ kind, value: s.slice(i, end), start: i, end });
  if (SPACE.test(ch)) {
    let end = i + 1;
    while (end < s.length && SPACE.test(s[end])) end++;
    return raw('space', end);
  }
  if (ch === '"' || ch === "'") return stringToken(s, i);
  if (ch === '/' && s[i + 1] === '*') {
    const close = s.indexOf('*/', i + 2);
    return raw('comment', close < 0 ? s.length : close + 2);
  }
  const marker = ch === '<' || ch === '-' || ch === ']' ? MARKERS.find((m) => s.startsWith(m, i)) : undefined;
  if (marker) return raw('marker', i + marker.length);
  if ((ch === '#' && (NAME_CHAR.test(s[i + 1] ?? '') || startsEscape(s, i + 1))) || (ch === '@' && startsName(s, i + 1))) {
    const end = nameEnd(s, i + 1);
    return { kind: ch === '#' ? 'hash' : 'at', value: cssUnescape(s.slice(i + 1, end)), start: i, end };
  }
  NUMBER.lastIndex = i;
  if (NUMBER.test(s)) {
    const end = NUMBER.lastIndex;
    return raw('number', startsName(s, end) ? nameEnd(s, end) : s[end] === '%' ? end + 1 : end);
  }
  return startsName(s, i) ? nameToken(s, i) : raw('delim', i + 1);
}

/** Every token of `s` from `from` but its comments. */
export function* cssTokens(s: string, from = 0): Generator<CssToken, void> {
  for (let t = tokenAt(s, from); t; t = tokenAt(s, t.end)) if (t.kind !== 'comment') yield t;
}

const SUBSTITUTION_FUNCTIONS: ReadonlySet<string> = new Set(['var', 'env', 'attr', 'if']);

export function hasSubstitution(raw: string): boolean {
  if (!raw.includes('(')) return false;
  for (const token of cssTokens(raw)) {
    if (token.kind === 'function' && SUBSTITUTION_FUNCTIONS.has(token.value.toLowerCase())) return true;
  }
  return false;
}

const CLOSERS: ReadonlyMap<string, string> = new Map([['(', ')'], ['[', ']'], ['{', '}']]);

/** Whether `t` is the delimiter token `ch`, such as `,`, `&` or `>`. */
export const isDelim = (t: CssToken | null | undefined, ch: string): boolean => t?.kind === 'delim' && t.value === ch;

/** What closes the block `t` opens; undefined where it opens none. */
export function closerOf(t: CssToken): string | undefined {
  return t.kind === 'function' ? ')' : t.kind === 'delim' ? CLOSERS.get(t.value) : undefined;
}

/** The index just after what closes the block the token at `i` opens, or null when it runs to the end of `s`. */
export function closeOf(s: string, i: number): number | null {
  const open: string[] = [];
  for (let t = tokenAt(s, i); t; t = tokenAt(s, t.end)) {
    const closer = closerOf(t);
    if (closer) open.push(closer);
    else if (isDelim(t, open[open.length - 1])) {
      open.pop();
      if (open.length === 0) return t.end;
    }
  }
  return null;
}
