/**
 * Lexical scanning shared by the stylesheet parser and the at-rule condition
 * evaluators: strings, comments, balanced blocks, top-level splitting, and
 * single declarations.
 */

/** One `prop: value [!important]` declaration. */
export interface Declaration {
  readonly prop: string;
  readonly value: string;
  readonly important: boolean;
}

/**
 * Advance past a quoted string starting at `i` (which holds the quote).
 * Returns the index just after the closing quote, or the end of input.
 */
export function skipString(s: string, i: number): number {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    if (s[j] === '\\') j++;
    else if (s[j] === q) return j + 1;
  }
  return s.length;
}

/** The end of the CSS escape whose backslash is at `i`: up to six hex digits and one whitespace, or one character. */
export function escapeEnd(s: string, i: number): number {
  let j = i + 1;
  while (j < s.length && j < i + 7 && /[0-9a-fA-F]/.test(s[j])) j++;
  if (j === i + 1) return i + 2;
  if (s[j] === '\r' && s[j + 1] === '\n') return j + 2;
  return /[ \t\n\r\f]/.test(s[j] ?? '') ? j + 1 : j;
}

/** `s` with each CSS escape replaced by the character it stands for: `th\65 me` is `theme`. */
export function unescaped(s: string): string {
  if (!s.includes('\\')) return s;
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s[i] !== '\\') {
      out += s[i++];
      continue;
    }
    const end = escapeEnd(s, i);
    const hex = /^[0-9a-fA-F]+/.exec(s.slice(i + 1, end))?.[0];
    out += hex === undefined ? s.slice(i + 1, end) : codePointOf(parseInt(hex, 16));
    i = end;
  }
  return out;
}

/** The character a hex escape names; U+FFFD for zero, a surrogate, or past the last code point, as CSS reads them. */
function codePointOf(code: number): string {
  return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? '\ufffd' : String.fromCodePoint(code);
}

const MARKERS = ['<!--', '-->', '<![CDATA[', ']]>'];

/**
 * Remove `/* … *\/` comments, leaving quoted strings and escaped characters intact. With `markers`, the XML markers
 * a `<style>` can carry around its sheet (`<!--`, `-->`, `<![CDATA[`, `]]>`) go too, each where it stands outside a
 * string, as CSS ignores them there.
 */
export function stripComments(s: string, markers = false): string {
  if (!s.includes('/*') && !(markers && MARKERS.some((m) => s.includes(m)))) return s;
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    const marker = markers ? MARKERS.find((m) => s.startsWith(m, i)) : undefined;
    if (ch === '\\') {
      out += s.slice(i, i + 2);
      i += 2;
    } else if (ch === '"' || ch === "'") {
      const end = skipString(s, i);
      out += s.slice(i, end);
      i = end;
    } else if (ch === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      i = end < 0 ? s.length : end + 2;
      out += ' ';
    } else if (marker) {
      out += ' ';
      i += marker.length;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/**
 * Split `s` on `sep` wherever it sits outside strings and (), [] nesting.
 * With `dropBlocks`, a `{…}` block at depth zero is discarded along with the
 * prelude before it, back to the previous separator.
 */
export function splitTopLevel(s: string, sep: string, dropBlocks = false): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') { i += 2; continue; }
    if (ch === '"' || ch === "'") { i = skipString(s, i); continue; }
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (depth === 0 && ch === sep) {
      parts.push(s.slice(start, i));
      start = i + 1;
    } else if (depth === 0 && dropBlocks && ch === '{') {
      i = skipBlock(s, i);
      start = i;
      continue;
    }
    i++;
  }
  parts.push(s.slice(start));
  return parts;
}

/** Given `s[i] === '{'`, return the index just after its matching `}`, or the end of `s` when none closes it. */
export function skipBlock(s: string, i: number): number {
  return closeOfBlock(s, i) ?? s.length;
}

/** Given `s[i] === '{'`, the index just after its matching `}`, or `null` when the block runs to the end of `s`. */
export function closeOfBlock(s: string, i: number): number | null {
  let depth = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') { i += 2; continue; }
    if (ch === '"' || ch === "'") { i = skipString(s, i); continue; }
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i + 1;
    i++;
  }
  return null;
}

const PROP_NAME = /^-?[a-z_][a-z0-9_-]*$/;
const IMPORTANT = /!\s*important\s*$/i;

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

/** Parse one `prop: value [!important]`, or null when it is malformed. */
export function parseDeclaration(text: string): Declaration | null {
  const colon = text.indexOf(':');
  if (colon < 0) return null;
  const prop = text.slice(0, colon).trim().toLowerCase();
  if (!PROP_NAME.test(prop)) return null;
  let value = text.slice(colon + 1).trim();
  const important = IMPORTANT.test(value);
  if (important) value = value.replace(IMPORTANT, '').trim();
  if (!value) return null;
  return { prop, value, important };
}

/** Given `s[i] === '('`, return the index just after its matching `)`, or the end of `s` when none closes it. */
export function parenEnd(s: string, i: number): number {
  return closeOfParen(s, i) ?? s.length;
}

/** Given `s[i] === '('`, the index just after its matching `)`, or `null` when the group runs to the end of `s`. */
export function closeOfParen(s: string, i: number): number | null {
  let depth = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') { i += 2; continue; }
    if (ch === '"' || ch === "'") { i = skipString(s, i); continue; }
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return i + 1;
    i++;
  }
  return null;
}
