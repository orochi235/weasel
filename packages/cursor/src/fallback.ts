type Token = { kind: string; value: string; number?: number };

const ESCAPE = String.raw`\\(?:[0-9a-f]{1,6}[\t\n ]?|[^\n])`;
const IDENT = String.raw`(?:--|-?(?:[_a-z]|[^\x00-\x7f]|${ESCAPE}))(?:[-_a-z0-9]|[^\x00-\x7f]|${ESCAPE})*`;
const STRING = String.raw`"(?:[^"\\\n]|${ESCAPE}|\\\n)*"|'(?:[^'\\\n]|${ESCAPE}|\\\n)*'`;
const NUMBER = String.raw`[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?`;
const URL = String.raw`[\t\n ]*(?:[^\x00-\x20\x7f"'()\\]|${ESCAPE})*[\t\n ]*\)`;
const SPACE = String.raw`[\t\n ]+|/\*[\s\S]*?\*/`;

/** CSS source as its tokenizer reads it: every newline one `\n`, a null the replacement character. */
const normalized = (css: string): string => css.replace(/\r\n?|\f/g, '\n').replace(/\0/g, '\ufffd');

function identifier(value: string): string {
  return value.replace(new RegExp(ESCAPE, 'gi'), (escape) => {
    const hex = /^[0-9a-f]{1,6}/i.exec(escape.slice(1));
    if (!hex) return escape.slice(1);
    const code = Number.parseInt(hex[0], 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code) : '\ufffd';
  }).toLowerCase();
}

function* scan(css: string): Generator<Token> {
  const token = new RegExp(
    String.raw`(?<space>${SPACE})|(?<string>${STRING})|(?<number>${NUMBER})(?<unit>${IDENT}|%)?|(?<ident>${IDENT})(?<open>\()?|(?<punct>[\s\S])`,
    'iy',
  );
  const url = new RegExp(URL, 'iy');
  while (token.lastIndex < css.length) {
    const match = token.exec(css)!;
    const { space, string, number, unit, ident, open, punct } = match.groups!;
    if (space) continue;
    if (string) yield { kind: 'string', value: string };
    else if (number) yield {
      kind: unit ? 'dimension' : 'number', value: unit ? identifier(unit) : number, number: Number(number),
    };
    else if (ident) {
      const value = identifier(ident);
      if (open && value === 'url' && !/^[\t\n ]*["']/.test(css.slice(token.lastIndex))) {
        url.lastIndex = token.lastIndex;
        if (!url.exec(css)) {
          yield { kind: 'invalid', value };
          return;
        }
        token.lastIndex = url.lastIndex;
        yield { kind: 'url', value };
      } else yield { kind: open ? 'function' : 'ident', value };
    } else yield { kind: punct!, value: punct! };
  }
}

const MATH = new Set(['calc', 'min', 'max', 'clamp', 'round', 'mod', 'rem', 'abs', 'sign', 'hypot',
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'pow', 'sqrt', 'log', 'exp']);
const RESOLUTION = new Set(['x', 'dppx', 'dpi', 'dpcm']);

export function fallbackKeyword(css: string): string | undefined {
  const tokens = scan(normalized(css));
  let next = tokens.next().value as Token | undefined;
  const take = (kind: string, value?: string): boolean => {
    if (next?.kind !== kind || (value !== undefined && next.value !== value)) return false;
    next = tokens.next().value as Token | undefined;
    return true;
  };
  const url = (): boolean => take('url') || (take('function', 'url') && take('string') && take(')'));
  const dimension = (nonnegative = false): boolean =>
    (!nonnegative || (next?.number ?? -1) >= 0) && next?.kind === 'dimension' && RESOLUTION.has(next.value) && take('dimension');
  const resolution = (): boolean => {
    if (dimension(true)) return true;
    if (next?.kind !== 'function' || !MATH.has(next.value)) return false;
    take('function');
    let depth = 1;
    let operand = false;
    let hasResolution = false;
    while (next && depth > 0) {
      if (take(')')) {
        if (!operand) return false;
        depth--;
      } else if (operand) {
        if (!take('+') && !take('-') && !take('*') && !take('/') && !take(',')) return false;
        operand = false;
      } else if (take('(') || (next.kind === 'function' && MATH.has(next.value) && take('function'))) {
        depth++;
      } else if (dimension()) {
        hasResolution = true;
        operand = true;
      } else if (take('number')) operand = true;
      else return false;
    }
    return depth === 0 && hasResolution;
  };
  const type = (): boolean => take('function', 'type') && take('string') && take(')');
  const imageSet = (): boolean => {
    do {
      if (!take('string') && !url()) return false;
      if (resolution()) {
        if (next?.value === 'type' && !type()) return false;
      } else if (next?.value === 'type') {
        if (!type()) return false;
        resolution();
      }
    } while (take(','));
    return take(')');
  };

  if (!next) return '';
  while (next.kind === 'url' || next.kind === 'function') {
    const set = take('function', 'image-set') || take('function', '-webkit-image-set');
    if (!(set ? imageSet() : url())) return undefined;
    if (take('number') && !take('number')) return undefined;
    if (!take(',')) return undefined;
    if (!next) return undefined;
  }
  const keyword = next.value;
  return take('ident') && !next ? keyword : undefined;
}
