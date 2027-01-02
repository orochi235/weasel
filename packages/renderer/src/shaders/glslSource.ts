/**
 * The GLSL ES preprocessor, as far as the kit follows it: which code is active, and the tokens it expands to,
 * each traced to where it is spelled and to its call site.
 */

import { evaluate, type Operand } from './glslInteger';

export { glslInteger } from './glslInteger';

interface Span {
  start: number;
  end: number;
}

/** A token as written, with its span in the source passed to the driver; `-1` for a predefined macro's value. */
interface Spelled extends Span {
  text: string;
}

/** A `#define`: its parameters (`null` for an object-like macro) and its body, `null` where the kit cannot expand it
 *  exactly: a body using `#` or `##`, or a predefined macro whose value depends on where it is used. */
export interface GlslMacro {
  params: readonly string[] | null;
  definition?: string;
  body: readonly Spelled[] | null;
  positionDependent?: true;
}

export type GlslMacros = ReadonlyMap<string, GlslMacro>;

/** One token of the expanded active code. */
export interface GlslToken {
  text: string;
  /** Where it is spelled: in active code, in a macro's body, or in a macro call's argument. */
  start: number;
  end: number;
  /** The outermost macro call it came from, in active code; `null` for a token written there. */
  call: Span | null;
  macros: GlslMacros;
  positionDependent?: true;
}

export interface GlslScan {
  /** What `__VERSION__` is: the `#version` line's number, or 100 where there is none, which makes it GLSL ES 1.00. */
  version: number;
  tokens: GlslToken[];
  calls: readonly Span[];
  macros: GlslMacros;
  hasLineDirective: boolean;
}

const IDENT = /^[A-Za-z_]\w*$/;
const WORDS = /[A-Za-z_]\w*|\d[\w.]*|&&|\|\||<<|>>|[=!<>]=|\S/g;
const COMMENTS = /\/\*[^]*?(?:\*\/|$)|\/\/[^\r\n]*/g;
/** Past this many tokens produced, an expansion is taken as unknowable rather than followed. */
const BUDGET = 1 << 20;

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

/** A token mid-expansion: what it hides from expansion, the macros where it is written, and the directive-free stretch
 *  of lines it sits in (a call spanning a directive is not followed). */
interface Tok extends Spelled {
  hide: ReadonlySet<string>;
  macros: GlslMacros;
  call: Span | null;
  seg: number;
  /** A macro the kit cannot expand, standing for whatever it expands to. */
  unknown?: true;
  positionDependent?: true;
}

const NONE: ReadonlySet<string> = new Set();

function collectArgs(queue: Tok[], seg: number): { args: Tok[][]; close: Tok } | null {
  if (queue.pop()?.seg !== seg) return null;
  const args: Tok[][] = [];
  let current: Tok[] = [];
  let depth = 1;
  for (let tok = queue.pop(); tok; tok = queue.pop()) {
    if (tok.seg !== seg) return null;
    if (tok.text === '(') depth++;
    else if (tok.text === ')' && --depth === 0) {
      args.push(current);
      return { args, close: tok };
    } else if (tok.text === ',' && depth === 1) {
      args.push(current);
      current = [];
      continue;
    }
    current.push(tok);
  }
  return null;
}

/**
 * Expand `input` as the preprocessor does: an object-like macro's body, or a function-like macro's body with each
 * argument expanded first, rescanned with the rest of the input, and a macro never expanded inside its own expansion.
 * `null` where the input is malformed (an unclosed call, a wrong argument count) or the expansion runs away.
 */
function expandTokens(input: readonly Tok[], budget: { left: number }, calls?: Span[]): Tok[] | null {
  const out: Tok[] = [];
  const queue = [...input].reverse();
  for (let tok = queue.pop(); tok; tok = queue.pop()) {
    const macro = tok.unknown || tok.positionDependent || tok.hide.has(tok.text) ? undefined : tok.macros.get(tok.text);
    if (!macro || (macro.params && queue.at(-1)?.text !== '(')) {
      out.push(tok);
      continue;
    }
    const collected = macro.params ? collectArgs(queue, tok.seg) : null;
    if (macro.params && !collected) return null;
    const end = collected?.close.end ?? tok.end;
    if (macro.positionDependent) {
      out.push({ ...tok, positionDependent: true });
      continue;
    }
    const call = tok.call ?? { start: tok.start, end };
    call.end = Math.max(call.end, end);
    if (!tok.call) calls?.push(call);
    if (!macro.body) {
      out.push({ ...tok, call, unknown: true });
      continue;
    }
    const params = macro.params ?? [];
    let args = collected?.args ?? [];
    if (!params.length && args.length === 1 && !args[0].length) args = [];
    if (args.length !== params.length) return null;
    const expandedArgs: Tok[][] = [];
    for (const arg of args) {
      const expanded = expandTokens(arg, budget);
      if (!expanded) return null;
      expandedArgs.push(expanded);
    }
    const hide = new Set(collected ? [...tok.hide].filter((name) => collected.close.hide.has(name)) : tok.hide);
    hide.add(tok.text);
    const at = { macros: tok.macros, call, seg: tok.seg };
    const result: Tok[] = [];
    for (const b of macro.body) {
      const p = params.indexOf(b.text);
      if (p < 0) result.push({ ...b, ...at, hide });
      else for (const a of expandedArgs[p]) result.push({ ...a, ...at, hide: a.hide.size ? new Set([...a.hide, ...hide]) : hide });
    }
    budget.left -= result.length;
    if (budget.left < 0) return null;
    for (let i = result.length; i--;) queue.push(result[i]);
  }
  return out;
}

function defined(name: string, macros: GlslMacros): '1' | '0' | '?' {
  if (macros.has(name)) return '1';
  return /^(?:GL_|__)/.test(name) ? '?' : '0';
}

/** Whether an `#if` or `#elif` holds: `defined` read first, then macros expanded. `null` where it is malformed, where
 *  an unknown value decides it, or where the integer models disagree. */
function conditionHolds(words: Tok[], macros: GlslMacros, budget: { left: number }): boolean | null {
  const pre: Tok[] = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i].text !== 'defined') {
      pre.push(words[i]);
      continue;
    }
    const grouped = words[i + 1]?.text === '(';
    const name = words[i + (grouped ? 2 : 1)]?.text ?? '';
    if (!IDENT.test(name) || (grouped && words[i + 3]?.text !== ')')) return null;
    const value = defined(name, macros);
    pre.push({ ...words[i], text: value, ...(value === '?' ? { unknown: true } : {}) });
    i += grouped ? 3 : 1;
  }
  const expanded = expandTokens(pre, budget);
  if (!expanded) return null;
  const operands = expanded.map((t): Operand => {
    if (t.unknown || t.positionDependent || t.text === 'defined') return { text: t.text, unknown: true };
    if (!IDENT.test(t.text)) return t;
    return defined(t.text, macros) === '0' ? { text: '0' } : { text: t.text, unknown: true };
  });
  const values = evaluate(operands);
  if (!values) return null;
  const holds = values.map((v) => v !== 0n);
  return holds.every((h) => h === holds[0]) ? holds[0] : null;
}

const known = (value: string): GlslMacro => ({ params: null, body: [{ text: value, start: -1, end: -1 }] });
const PREDEFINED: GlslMacros = new Map<string, GlslMacro>([
  ['__VERSION__', known('100')], ['GL_ES', known('1')], ['GL_FRAGMENT_PRECISION_HIGH', known('1')],
  ['__LINE__', { params: null, body: null, positionDependent: true }],
  ['__FILE__', { params: null, body: null, positionDependent: true }],
]);

/** Parse a `#define`'s tail after its name: `null` for one the driver rejects. */
function macroOf(tail: Spelled[], parenAt: boolean): GlslMacro | null {
  let params: string[] | null = null;
  let body = tail;
  if (parenAt) {
    const close = tail.findIndex((t) => t.text === ')');
    if (close < 0) return null;
    const names = tail.slice(1, close).map((t) => t.text);
    params = names.length ? names.filter((_, k) => k % 2 === 0) : [];
    if (names.some((n, k) => (k % 2 ? n !== ',' : !IDENT.test(n))) || names.length % 2 === 0 && names.length) return null;
    if (new Set(params).size !== params.length) return null;
    body = tail.slice(close + 1);
  }
  return { params, body: body.some((t) => t.text === '#') ? null : body };
}

function directiveComments(code: string): string {
  let from = 0;
  let prefix = '';
  return code.replace(COMMENTS, (comment, offset: number) => {
    const text = code.slice(from, offset);
    const newline = Math.max(text.lastIndexOf('\r'), text.lastIndexOf('\n'));
    prefix = newline < 0 ? prefix + text : text.slice(newline + 1);
    from = offset + comment.length;
    if (/^\s*#/.test(prefix)) return ' '.repeat(comment.length);
    if (/[\r\n]/.test(comment)) prefix = '';
    return comment.replace(/[^\r\n]/g, ' ');
  });
}

/**
 * The active code of `source`, macros expanded, each token carrying where it is spelled: what the compiler sees.
 * `null` where the kit cannot follow it exactly: a malformed directive or call, a condition it cannot decide, or a
 * macro it cannot expand used in active code.
 */
export function scanGlsl(source: string): GlslScan | null {
  const { code, offsets } = logicalSource(source);
  const blanked = directiveComments(code);
  const spell = (text: string, at: number): Spelled[] => [...text.matchAll(WORDS)].map((w) => {
    const s = at + w.index;
    return { text: w[0], start: offsets[s], end: offsets[s + w[0].length - 1] + 1 };
  });
  let macros: Map<string, GlslMacro> = new Map(PREDEFINED);
  let version = 100;
  const stack: { parent: boolean; taken: boolean; otherwise?: true }[] = [];
  const active: Tok[] = [];
  const calls: Span[] = [];
  let hasLineDirective = false;
  const budget = { left: BUDGET };
  let on = true;
  let seg = 0;
  const toks = (spelled: Spelled[]): Tok[] => spelled.map((s) => ({ ...s, hide: NONE, macros, call: null, seg }));
  for (const line of blanked.matchAll(/[^\r\n]+/g)) {
    const directive = /^\s*#\s*(\w*)\s*(.*)$/.exec(line[0]);
    const kind = directive?.[1];
    if (!directive) {
      if (on) active.push(...toks(spell(line[0], line.index)));
      continue;
    }
    seg++;
    const [, , body] = directive;
    const bodyAt = line.index + line[0].length - body.length;
    if (kind === 'if' || kind === 'ifdef' || kind === 'ifndef') stack.push({ parent: on, taken: false });
    if (kind === 'endif') {
      const branch = stack.pop();
      if (!branch) return null;
      on = branch.parent;
    } else if (/^(?:if|ifdef|ifndef|elif|else)$/.test(kind ?? '')) {
      const branch = stack.at(-1);
      if (!branch || branch.otherwise) return null;
      if (kind === 'else') branch.otherwise = true;
      let holds: boolean | null = false;
      if (branch.parent && !branch.taken) {
        if (kind === 'else') holds = true;
        else if (kind === 'if' || kind === 'elif') holds = conditionHolds(toks(spell(body, bodyAt)), macros, budget);
        else {
          const value = defined(body.trim(), macros);
          holds = value === '?' ? null : (kind === 'ifdef') === (value === '1');
        }
      }
      if (holds === null) return null;
      on = holds;
      branch.taken ||= on;
    } else if (on && kind === 'line') {
      hasLineDirective = true;
    } else if (on && kind === 'version') {
      version = Number.parseInt(body, 10);
      if (Number.isNaN(version)) return null;
      macros = new Map(macros).set('__VERSION__', known(String(version)));
    } else if (on && (kind === 'define' || kind === 'undef')) {
      const definition = /^([A-Za-z_]\w*)(.*)$/.exec(body);
      if (!definition) return null;
      const [, name, tail] = definition;
      macros = new Map(macros);
      if (kind === 'undef') {
        macros.delete(name);
        continue;
      }
      const macro = macroOf(spell(tail, bodyAt + name.length), tail.startsWith('('));
      if (!macro) return null;
      macros.set(name, { ...macro, definition: body });
    }
  }
  if (stack.length) return null;
  const expanded = expandTokens(active, budget, calls);
  if (!expanded || expanded.some((t) => t.unknown)) return null;
  const tokens = expanded.map(({ text, start, end, call, macros, positionDependent }) => ({ text, start, end, call, macros, positionDependent }));
  return { version, tokens, calls, macros, hasLineDirective };
}

/**
 * The active tokens of `source` as the compiler sees them, macros expanded, joined by spaces: what a check reading
 * the fragment's position has to judge, since a macro can hide an operator or a whole read. `null` where `scanGlsl`
 * cannot follow the source.
 */
export function expandedGlsl(source: string): string | null {
  return scanGlsl(source)?.tokens.map((t) => t.text).join(' ') ?? null;
}
