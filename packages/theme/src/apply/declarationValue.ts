/**
 * Whether a custom property's value can be joined into a rule as authored, following CSS Syntax's tokenizer for
 * a `<declaration-value>`.
 *
 * Refused: a `;` outside every bracket (it ends the declaration), a `)`, `]` or `}` closing nothing or the wrong
 * bracket, a string broken by a line break, a bad `url(` token, and anything left open at the end (a string, a
 * comment, an unquoted `url(`, a bracket, a trailing backslash). The browser closes what is open at the end of a
 * sheet, but this text is joined into a larger one, where an open token runs on through every later rule; so it
 * stays stricter than the browser there, and `CSS.supports` cannot stand in for it.
 *
 * Kept: a closed comment (nothing, between tokens), an unquoted `url(...)` holding `;` or other delimiters (one
 * token), a balanced `(`, `[` or `{` block holding a `;`, and line breaks written as CRLF, CR or FF, which CSS
 * reads as LF.
 */
export function declarableValue(raw: string): boolean {
  const s = raw.replace(/\r\n|[\r\f]/g, '\n');
  const n = s.length;
  const open: string[] = [];
  let i = 0;

  /** Whether `s[at]` starts a valid escape: a backslash not followed by a line break or the end. */
  const escapeAt = (at: number): boolean => s[at] === '\\' && at + 1 < n && s[at + 1] !== '\n';

  /** Consumes the escape at `i` and returns the code point it stands for. */
  const consumeEscape = (): string => {
    i++;
    const hex = /^[0-9a-fA-F]{1,6}/.exec(s.slice(i, i + 6))?.[0];
    if (!hex) return s[i++];
    i += hex.length;
    if (s[i] === ' ' || s[i] === '\t' || s[i] === '\n') i++;
    const cp = parseInt(hex, 16);
    return cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? '\ufffd' : String.fromCodePoint(cp);
  };

  const isName = (c: string | undefined): boolean =>
    c !== undefined && (/[A-Za-z0-9_-]/.test(c) || c.charCodeAt(0) >= 0x80);

  /** Consumes a run of name code points and escapes at `i`, returning what it spells. */
  const consumeName = (): string => {
    let name = '';
    for (;;) {
      if (isName(s[i])) name += s[i++];
      else if (escapeAt(i)) name += consumeEscape();
      else return name;
    }
  };

  /** Consumes an unquoted url token's body, after `url(` and any whitespace; false where it is bad or unclosed. */
  const consumeUrl = (): boolean => {
    for (;;) {
      if (i >= n) return false;
      const c = s[i];
      if (c === ')') { i++; return true; }
      if (c === ' ' || c === '\t' || c === '\n') {
        while (s[i] === ' ' || s[i] === '\t' || s[i] === '\n') i++;
        if (s[i] !== ')') return false;
        i++;
        return true;
      }
      if (c === '"' || c === "'" || c === '(') return false;
      const code = c.charCodeAt(0);
      if (code <= 0x08 || code === 0x0b || (code >= 0x0e && code <= 0x1f) || code === 0x7f) return false;
      if (c === '\\') {
        if (!escapeAt(i)) return false;
        consumeEscape();
      } else i++;
    }
  };

  while (i < n) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      if (end < 0) return false;
      i = end + 2;
    } else if (c === '"' || c === "'") {
      i++;
      for (;;) {
        if (i >= n) return false;
        const d = s[i];
        if (d === c) { i++; break; }
        if (d === '\n') return false;
        if (d === '\\') {
          if (i + 1 >= n) return false;
          i += 2;
        } else i++;
      }
    } else if (c === '#' || c === '@') {
      // A hash or at-keyword: a name after it is never a function's.
      i++;
      consumeName();
    } else if (isName(c) || escapeAt(i)) {
      const name = consumeName();
      if (s[i] === '(' && name.toLowerCase() === 'url') {
        i++;
        while (s[i] === ' ' || s[i] === '\t' || s[i] === '\n') i++;
        if (s[i] === '"' || s[i] === "'") open.push(')');
        else if (!consumeUrl()) return false;
      }
    } else if (c === '\\') {
      // A backslash before a line break is a delimiter; one at the end escapes the declaration's own close.
      if (i + 1 >= n) return false;
      i++;
    } else if (c === '(') { open.push(')'); i++; }
    else if (c === '[') { open.push(']'); i++; }
    else if (c === '{') { open.push('}'); i++; }
    else if (c === ')' || c === ']' || c === '}') {
      if (open.pop() !== c) return false;
      i++;
    } else if (c === ';' && open.length === 0) return false;
    else i++;
  }
  return open.length === 0;
}
