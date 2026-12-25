export interface GlslToken {
  text: string;
  start: number;
  end: number;
  macros: ReadonlyMap<string, string | null>;
}

const IDENT = /^[A-Za-z_]\w*$/;
const WORDS = /[A-Za-z_]\w*|\d[\w.]*|&&|\|\||<<|>>|[=!<>]=|\S/g;
const COMMENTS = /\/\*[^]*?(?:\*\/|$)|\/\/[^\r\n]*/g;

function logicalSource(source: string): { code: string; offsets: number[] } {
  const offsets: number[] = [];
  let code = '';
  let start = 0;
  for (const splice of source.matchAll(/\\(?:\r\n|\r|\n)/g)) {
    code += source.slice(start, splice.index);
    for (; start < splice.index; start++) offsets.push(start);
    start += splice[0].length;
  }
  code += source.slice(start);
  for (; start < source.length; start++) offsets.push(start);
  return { code, offsets };
}

/** Remove GLSL comments after joining continued lines. */
export function stripComments(code: string): string {
  return logicalSource(code).code.replace(COMMENTS, (comment) => comment.replace(/[^\r\n]/g, ' '));
}

/** Identifiers include directives, macro bodies, and inactive branches. */
export function glslNames(source: string): Set<string> {
  return new Set(stripComments(source).match(/[A-Za-z_]\w*/g));
}

type Macros = ReadonlyMap<string, string | null>;
type Operator = [number, (a: number, b: number) => number];
const OPS = new Map<string, Operator>([
  ['||', [1, (a, b) => Number(!!a || !!b)]], ['&&', [2, (a, b) => Number(!!a && !!b)]],
  ['|', [3, (a, b) => a | b]], ['^', [4, (a, b) => a ^ b]], ['&', [5, (a, b) => a & b]],
  ['==', [6, (a, b) => Number(a === b)]], ['!=', [6, (a, b) => Number(a !== b)]],
  ['<', [7, (a, b) => Number(a < b)]], ['<=', [7, (a, b) => Number(a <= b)]],
  ['>', [7, (a, b) => Number(a > b)]], ['>=', [7, (a, b) => Number(a >= b)]],
  ['<<', [8, (a, b) => a << b]], ['>>', [8, (a, b) => a >> b]],
  ['+', [9, (a, b) => a + b]], ['-', [9, (a, b) => a - b]],
  ['*', [10, (a, b) => a * b]], ['/', [10, (a, b) => Math.trunc(a / b)]],
  ['%', [10, (a, b) => a % b]],
]);

function defined(name: string, macros: Macros): string {
  if (macros.has(name)) return '1';
  return /^(?:GL_|__)/.test(name) ? '?' : '0';
}

function expand(words: string[], macros: Macros, seen: ReadonlySet<string>, condition: boolean): string[] {
  const expanded: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word === 'defined' && condition) {
      const grouped = words[i + 1] === '(';
      const name = words[i + (grouped ? 2 : 1)] ?? '';
      if (!IDENT.test(name) || (grouped && words[i + 3] !== ')')) return ['?'];
      expanded.push(defined(name, macros));
      i += grouped ? 3 : 1;
      continue;
    }
    const macro = macros.get(word);
    if (macro === null || seen.has(word)) expanded.push('?');
    else if (macro !== undefined) {
      expanded.push(...expand(macro.match(WORDS) ?? [], macros, new Set([...seen, word]), condition));
    } else expanded.push(word);
  }
  return expanded;
}

export function glslInteger(words: string[], macros: Macros, condition = false): number | null {
  const tokens = expand(words, macros, new Set(), condition);
  let i = 0;
  const primary = (): number => {
    const token = tokens[i++] ?? '';
    if (token === '(') {
      const value = expression(1);
      return tokens[i++] === ')' ? value : NaN;
    }
    if (token === '+') return primary();
    if (token === '-') return -primary();
    if (token === '!') {
      const value = primary();
      return Number.isNaN(value) ? NaN : Number(!value);
    }
    if (token === '~') {
      const value = primary();
      return Number.isNaN(value) ? NaN : ~value;
    }
    if (/^0[0-7]+[uU]?$/.test(token)) return parseInt(token, 8);
    if (/^(?:0[xX][\da-fA-F]+|0|[1-9]\d*)[uU]?$/.test(token)) return Number(token.replace(/[uU]$/, ''));
    return condition && IDENT.test(token) && defined(token, macros) === '0' ? 0 : NaN;
  };
  const expression = (minimum: number): number => {
    let value = primary();
    for (let op = OPS.get(tokens[i]); op && op[0] >= minimum; op = OPS.get(tokens[i])) {
      i++;
      const right = expression(op[0] + 1);
      value = Number.isFinite(value) && Number.isFinite(right) ? op[1](value, right) : NaN;
    }
    return value;
  };
  const value = expression(1);
  return i === tokens.length && Number.isSafeInteger(value) ? value : null;
}

function branchValue(directive: string, args: string, macros: Macros): number | null {
  if (directive === 'else') return 1;
  if (directive === 'if' || directive === 'elif') return glslInteger(args.match(WORDS) ?? [], macros, true);
  const value = defined(args, macros);
  if (value === '?') return null;
  return Number(directive === 'ifdef' ? value === '1' : value === '0');
}

/** Active GLSL tokens, with spans in the source passed to the driver. */
export function scanGlsl(source: string): GlslToken[] | null {
  const { code, offsets } = logicalSource(source);
  const blanked = code.replace(COMMENTS, (comment) => comment.replace(/[^\r\n]/g, ' '));
  let macros = new Map<string, string | null>([
    ['__VERSION__', '300'], ['GL_ES', '1'], ['GL_FRAGMENT_PRECISION_HIGH', '1'],
  ]);
  const stack: { parent: boolean; taken: boolean }[] = [];
  const tokens: GlslToken[] = [];
  let active = true;
  for (const line of blanked.matchAll(/[^\r\n]+/g)) {
    const directive = /^\s*#\s*(\w+)\s*(.*)$/.exec(line[0]);
    if (!directive) {
      if (!active) continue;
      for (const word of line[0].matchAll(WORDS)) {
        const start = line.index + word.index;
        tokens.push({ text: word[0], start: offsets[start], end: offsets[start + word[0].length - 1] + 1, macros });
      }
      continue;
    }
    const [, kind, body] = directive;
    if (kind === 'if' || kind === 'ifdef' || kind === 'ifndef') stack.push({ parent: active, taken: false });
    if (kind === 'endif') {
      active = stack.pop()?.parent ?? true;
    } else if (/^(?:if|ifdef|ifndef|elif|else)$/.test(kind)) {
      const branch = stack.at(-1);
      if (!branch) return null;
      const value = branch.parent && !branch.taken ? branchValue(kind, body.trim(), macros) : 0;
      if (value === null) return null;
      active = value !== 0;
      branch.taken ||= active;
    } else if (active && (kind === 'define' || kind === 'undef')) {
      const definition = /^([A-Za-z_]\w*)(.*)$/.exec(body);
      if (!definition) return null;
      const [, name, tail] = definition;
      macros = new Map(macros);
      if (kind === 'undef') macros.delete(name);
      else macros.set(name, tail.startsWith('(') ? null : tail.trim());
    }
  }
  return stack.length ? null : tokens;
}

const POSITION_NAMES = /\b(?:gl_FragCoord|u_fragOrigin)\b/;

/**
 * The active tokens of `source` as the compiler sees them, object-like macros expanded, joined by spaces: what a
 * check reading the fragment's position has to judge, since a macro can hide an operator or a whole read. `null`
 * where the expansion is not exact for the position: `scanGlsl` cannot follow the source, an object-like macro's
 * expansion names a function-like macro, or a function-like macro whose body or arguments name `gl_FragCoord` or
 * `u_fragOrigin`, or that sits beside one, is used. Other function-like macros are kept as written.
 */
export function expandedGlsl(source: string): string | null {
  const tokens = scanGlsl(source);
  if (!tokens) return null;
  const bodies = new Map<string, string>();
  for (const m of stripComments(source).matchAll(/^[ \t]*#[ \t]*define[ \t]+([A-Za-z_]\w*)\(([^\r\n]*)$/gm)) {
    bodies.set(m[1], (bodies.get(m[1]) ?? '') + m[2]);
  }
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const { text, macros } = tokens[i];
    const macro = macros.get(text);
    if (macro === undefined) {
      out.push(text);
      continue;
    }
    if (macro !== null) {
      const words = expand([text], macros, new Set(), false);
      if (words.includes('?')) return null;
      out.push(...words);
      continue;
    }
    // A function-like macro: a use only where a `(` follows.
    if (tokens[i + 1]?.text !== '(') {
      out.push(text);
      continue;
    }
    let depth = 0;
    let j = i + 1;
    for (; j < tokens.length; j++) {
      if (tokens[j].text === '(') depth++;
      else if (tokens[j].text === ')' && --depth === 0) break;
    }
    if (j >= tokens.length) return null;
    const args = tokens.slice(i + 2, j).map((t) => t.text).join(' ');
    const beside = [tokens[i - 1]?.text, tokens[j + 1]?.text].join(' ');
    if (POSITION_NAMES.test(bodies.get(text) ?? '') || POSITION_NAMES.test(args) || POSITION_NAMES.test(beside)) return null;
    for (let k = i; k <= j; k++) out.push(tokens[k].text);
    i = j;
  }
  return out.join(' ');
}
