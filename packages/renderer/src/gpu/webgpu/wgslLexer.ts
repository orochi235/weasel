/** WGSL source as tokens, by the spec's rules for blankspace, comments, identifiers, and literals. */

const IDENT_START = /[\p{XID_Start}_]/u;
const IDENT_CONTINUE = /\p{XID_Continue}/u;
const LF = 10;
const CR = 13;
const DOT = 46;
const SLASH = 47;
const STAR = 42;
const SEMICOLON = 59;
const OPEN_BRACE = 123;
const CLOSE_BRACE = 125;

const BLANK = 1;
const DIGIT = 2;
const LETTER = 3;
/** What each ASCII character is, 0 for punctuation. */
const ASCII = Uint8Array.from({ length: 128 }, (_, c) => {
  const char = String.fromCharCode(c);
  return /[\t-\r ]/.test(char) ? BLANK : /\d/.test(char) ? DIGIT : /[A-Za-z_]/.test(char) ? LETTER : 0;
});

function isLineBreak(c: number): boolean {
  return (c >= LF && c <= CR) || c === 0x85 || c === 0x2028 || c === 0x2029;
}

function isBlank(c: number): boolean {
  return c < 128 ? ASCII[c] === BLANK : isLineBreak(c) || c === 0x200e || c === 0x200f;
}

/** Where the identifier at `at` ends, or `at` where none starts there. */
function identifierEnd(src: string, at: number): number {
  let i = at;
  while (i < src.length) {
    const c = src.charCodeAt(i);
    if (c < 128) {
      const is = ASCII[c];
      if (is !== LETTER && (is !== DIGIT || i === at)) break;
      i++;
      continue;
    }
    const char = String.fromCodePoint(src.codePointAt(i)!);
    if (!(i === at ? IDENT_START : IDENT_CONTINUE).test(char)) break;
    i += char.length;
  }
  return i;
}

/** Where the number at `at` ends: its digits, point, signed exponent, and suffix. */
function numberEnd(src: string, at: number): number {
  const hex = src[at] === '0' && (src[at + 1] === 'x' || src[at + 1] === 'X');
  let i = at;
  for (; i < src.length; i++) {
    const c = src.charCodeAt(i);
    if (c === DOT || ASCII[c] >= DIGIT) continue;
    const before = src[i - 1];
    const exponent = hex ? before === 'p' || before === 'P' : before === 'e' || before === 'E';
    if (!exponent || (src[i] !== '+' && src[i] !== '-')) break;
  }
  return i;
}

/** Where the comment at `at` ends, or `at` where none starts there: a line comment before its line break, and a block
 *  comment past the close that matches its open, since WGSL block comments nest. */
export function commentEnd(src: string, at: number): number {
  if (src.charCodeAt(at) !== SLASH) return at;
  const second = src.charCodeAt(at + 1);
  let i = at + 2;
  if (second === SLASH) {
    while (i < src.length && !isLineBreak(src.charCodeAt(i))) i++;
    return i;
  }
  if (second !== STAR) return at;
  for (let depth = 1; depth > 0 && i < src.length;) {
    const c = src.charCodeAt(i);
    if (c === SLASH && src.charCodeAt(i + 1) === STAR) {
      depth++;
      i += 2;
    } else if (c === STAR && src.charCodeAt(i + 1) === SLASH) {
      depth--;
      i += 2;
    } else {
      i++;
    }
  }
  return i;
}

function blankEnd(src: string, at: number): number {
  let i = at;
  while (i < src.length) {
    const next = isBlank(src.charCodeAt(i)) ? i + 1 : commentEnd(src, i);
    if (next === i) break;
    i = next;
  }
  return i;
}

export class WgslSyntaxError extends Error {}

/** A cursor over a module's tokens, holding the current one. A token is an identifier or keyword, a number, or one
 *  character of punctuation: a reader of operators joins those that touch, since whether `>>` is a shift or closes
 *  two template lists is the grammar's to say. */
export class WgslLexer {
  /** The current token, `''` at the source's end. */
  text = '';
  /** Whether it is an identifier or keyword. */
  word = false;
  start = 0;
  end = 0;
  /** Where the token stepped past last ends. */
  lastEnd = 0;

  constructor(readonly source: string, at = 0) {
    this.seek(at);
  }

  /** Move to the first token at or after `at`. */
  seek(at: number): void {
    const src = this.source;
    const start = blankEnd(src, at);
    const c = src.charCodeAt(start);
    let end = identifierEnd(src, start);
    this.word = end > start;
    if (!this.word && start < src.length) {
      const number = ASCII[c] === DIGIT || (c === DOT && ASCII[src.charCodeAt(start + 1)] === DIGIT);
      end = number ? numberEnd(src, start) : start + 1;
    }
    this.start = start;
    this.end = end;
    this.text = src.slice(start, end);
  }

  next(): void {
    this.lastEnd = this.end;
    this.seek(this.end);
  }

  /** Step past the current token where it is `text`, and say whether it was. */
  take(text: string): boolean {
    if (this.text !== text) return false;
    this.next();
    return true;
  }

  expect(text: string): void {
    if (!this.take(text)) throw new WgslSyntaxError(`WGSL: expected ${text} at ${this.start}`);
  }

  identifier(): string {
    const name = this.text;
    if (!this.word) throw new WgslSyntaxError(`WGSL: expected a name at ${this.start}`);
    this.next();
    return name;
  }

  /** From a `{`, step past the `}` that matches it, and give where that one ends. */
  skipBlock(): number {
    const src = this.source;
    let depth = 0;
    let i = this.start;
    while (i < src.length) {
      const c = src.charCodeAt(i++);
      if (c === SLASH) i = Math.max(i, commentEnd(src, i - 1));
      else if (c === OPEN_BRACE) depth++;
      else if (c === CLOSE_BRACE && --depth === 0) break;
    }
    this.seek(i);
    return i;
  }

  /** Step past the next `;`, or past the first `{…}` block where one comes sooner. */
  skipDeclaration(): void {
    const src = this.source;
    let i = this.start;
    while (i < src.length) {
      const c = src.charCodeAt(i);
      if (c === OPEN_BRACE) {
        this.seek(i);
        this.skipBlock();
        return;
      }
      i++;
      if (c === SEMICOLON) break;
      if (c === SLASH) i = Math.max(i, commentEnd(src, i - 1));
    }
    this.seek(i);
  }
}
