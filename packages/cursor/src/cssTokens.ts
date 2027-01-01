/** One CSS token. `kind` is a class of token or, for punctuation, the character itself. */
export interface CssToken {
  readonly kind: string;
  /** Lowercased, with its escapes read, for a name or a unit. */
  readonly value: string;
  readonly number?: number;
  /** Whether whitespace comes before it; a comment alone is none. */
  readonly spaced: boolean;
}

/** A CSS value's tokens, read one at a time. */
export interface CssTokens {
  peek(): CssToken | undefined;
  /** Steps past the next token when it is of `kind`, and is `value` where one is given. */
  take(kind: string, value?: string): boolean;
}

// Each escape reads one way only, or a string or URL that never closes tries every split of its digits.
const ESCAPE = String.raw`\\(?:(?:[0-9a-f]{6}|[0-9a-f]{1,5}(?![0-9a-f]))(?:[\t\n ]|(?![\t\n ]))|[^\n0-9a-f])`;
const IDENT = String.raw`(?:--|-?(?:[_a-z]|[^\x00-\x7f]|${ESCAPE}))(?:[-_a-z0-9]|[^\x00-\x7f]|${ESCAPE})*`;
const STRING = String.raw`"(?:[^"\\\n]|${ESCAPE}|\\\n)*"|'(?:[^'\\\n]|${ESCAPE}|\\\n)*'`;
const NUMBER = String.raw`[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?`;
const URL = String.raw`(?:[^\x00-\x20\x7f"'()\\]|${ESCAPE})*[\t\n ]*\)`;
// A comment the end of input leaves open ends there, as CSS reads it.
const SPACE = String.raw`[\t\n ]+|/\*[\s\S]*?(?:\*/|$)`;

/** CSS source as its tokenizer reads it: every newline one `\n`, a null the replacement character. */
const normalized = (css: string): string => css.replace(/\r\n?|\f/g, '\n').replace(/\0/g, '\ufffd');

function identifier(value: string): string {
  return value.replace(new RegExp(ESCAPE, 'gi'), (escape) => {
    const hex = /^[0-9a-f]{1,6}/i.exec(escape.slice(1));
    if (!hex) return escape.slice(1);
    const code = Number.parseInt(hex[0], 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code) : '\ufffd';
  // CSS folds ASCII letters alone, where `toLowerCase` also makes a `k` of a Kelvin sign.
  }).replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

// A comment is open when the end of input closes it, a bare slash, star and slash included: its star is the opener's.
const openComment = (space: string): boolean => space.startsWith('/*') && (space.length < 4 || !space.endsWith('*/'));

function* scan(css: string, end: { open: boolean } = { open: false }): Generator<CssToken> {
  const token = new RegExp(
    String.raw`(?<space>${SPACE})|(?<string>${STRING})|(?<number>${NUMBER})(?<unit>${IDENT}|%)?|(?<ident>${IDENT})(?<open>\()?|(?<punct>[\s\S])`,
    'iy',
  );
  const url = new RegExp(URL, 'iy');
  const urlSpace = /[\t\n ]*/y;
  let spaced = false;
  while (token.lastIndex < css.length) {
    const match = token.exec(css)!;
    const { space, string, number, unit, ident, open, punct } = match.groups!;
    if (space) {
      spaced ||= !space.startsWith('/*');
      end.open = openComment(space);
      continue;
    }
    if (string) yield { kind: 'string', value: string, spaced };
    else if (number) yield {
      kind: unit === '%' ? 'percentage' : unit ? 'dimension' : 'number',
      value: unit && unit !== '%' ? identifier(unit) : unit ?? number,
      number: Number(number),
      spaced,
    };
    else if (ident) {
      const value = identifier(ident);
      if (open && value === 'url') {
        urlSpace.lastIndex = token.lastIndex;
        urlSpace.exec(css);
        const start = urlSpace.lastIndex;
        if (css[start] === '"' || css[start] === "'") {
          yield { kind: 'function', value, spaced };
          spaced = false;
          continue;
        }
        url.lastIndex = start;
        if (!url.exec(css)) {
          yield { kind: 'invalid', value, spaced };
          return;
        }
        token.lastIndex = url.lastIndex;
        yield { kind: 'url', value, spaced };
      } else yield { kind: open ? 'function' : 'ident', value, spaced };
    } else yield { kind: punct!, value: punct!, spaced };
    spaced = false;
  }
}

export function cssTokens(css: string): CssTokens {
  const tokens = scan(normalized(css));
  const read = (): CssToken | undefined => tokens.next().value as CssToken | undefined;
  let next = read();
  return {
    peek: () => next,
    take(kind, value) {
      if (next?.kind !== kind || (value !== undefined && next.value !== value)) return false;
      next = read();
      return true;
    },
  };
}

/** `css` with a comment the end of input leaves open closed, so text written after it is not swallowed. */
export function closeCssComment(css: string): string {
  const end = { open: false };
  // Read to the end: only the last space says whether a comment is open.
  Array.from(scan(normalized(css), end));
  return end.open ? `${css}*/` : css;
}
