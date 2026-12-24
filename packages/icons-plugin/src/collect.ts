import type { ParseResult } from 'oxc-parser';
import { parseModule } from './parse.ts';
import { walk } from './walk.ts';

// Whitespace and comments may stand between the annotation and its literal.
const ANNOTATED =
  /\/\*\s*@icon\s*\*\/(?:\s|\/\*(?:[^*]|\*(?!\/))*\*\/|\/\/[^\n\r\u2028\u2029]*[\n\r\u2028\u2029])*(['"`])((?:\\(?:\r\n|[^])|(?!\1)[^\\\n])*)\1/g;
const ESCAPE = /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|(\r\n|[^]))/g;
const SINGLE: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '', '\r': '', '\r\n': '', '\u2028': '', '\u2029': '' };

/** The string a literal's source text between its quotes spells. */
const unescape = (raw: string) =>
  raw.replace(ESCAPE, (all, cp?: string, u?: string, x?: string, c?: string) => {
    if (c !== undefined) return Object.hasOwn(SINGLE, c) ? SINGLE[c]! : c;
    const code = Number.parseInt((cp ?? u ?? x)!, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
const ANNOTATION = /^\s*@icon\s*$/;

/** The `@icon` comment to insert at `at` in `code`, spaced off a `/` before it, which would make it a line comment. */
export const annotationAt = (code: string, at: number) => (code[at - 1] === '/' ? ' /* @icon */ ' : '/* @icon */ ');

/** Every string literal in a parsed module, a template with no substitution included, by start offset. */
export function stringLiterals(parsed: ParseResult): Map<number, string> {
  const literals = new Map<number, string>();
  walk(parsed.program, {
    Literal(node) {
      if (typeof node.value === 'string') literals.set(node.start, node.value);
    },
    TemplateLiteral(node) {
      const cooked = node.expressions.length === 0 ? node.quasis[0]?.value.cooked : undefined;
      if (typeof cooked === 'string') literals.set(node.start, cooked);
    },
  });
  return literals;
}

/** The start offset of each string literal an `@icon` block comment leads, other comments between them or not, with its value. */
export function annotatedLiterals(parsed: ParseResult, code: string, literals = stringLiterals(parsed)): Map<number, string> {
  const out = new Map<number, string>();
  const commentEnds = new Map(parsed.comments.map((c) => [c.start, c.end]));
  for (const c of parsed.comments) {
    if (c.type !== 'Block' || !ANNOTATION.test(c.value)) continue;
    let at = c.end;
    while (at < code.length) {
      const end = commentEnds.get(at) ?? (/\s/.test(code[at]!) ? at + 1 : at);
      if (end === at) break;
      at = end;
    }
    const ref = literals.get(at);
    if (ref !== undefined) out.set(at, ref);
  }
  return out;
}

/**
 * Every qualified ref the module names as a string literal led by an `@icon` block comment.
 * A module that does not parse falls back to a plain scan, which can over-count but never drops one.
 */
export function collectIconRefs(code: string, id = 'module.js'): string[] {
  if (!code.includes('@icon')) return [];
  const parsed = parseModule(code, id);
  if ('error' in parsed) {
    return [...code.matchAll(ANNOTATED)].filter((m) => m[1] !== '`' || !m[2]!.includes('${')).map((m) => unescape(m[2]!));
  }
  return [...annotatedLiterals(parsed, code).values()];
}
