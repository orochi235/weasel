/**
 * The boolean grammar `@media` and `@supports` share: `not`, `and`, `or` and
 * parenthesized nesting, with `and` and `or` never mixed at one level. The
 * leaves differ, so each caller supplies its own, which is handed its text as
 * written, comments included: one is whitespace in a value but not in a selector.
 *
 * Values are three-valued (Kleene): `null` is "unknown", which Media Queries 4
 * gives to anything it cannot parse as a feature, and which stays unknown
 * under `not`. A syntax error throws {@link ConditionSyntaxError}.
 */

import { closeOf, cssTokens, isDelim, tokenAt } from './cssTokens';

export type Tri = boolean | null;

export class ConditionSyntaxError extends Error {}

export interface ConditionLeaves {
  /** A parenthesized leaf whose contents are not themselves a condition. */
  paren(inner: string): Tri;
  /** A function-notation leaf, `name(args)`; `name` is lowercased. */
  fn(name: string, args: string): Tri;
}

export const triNot = (a: Tri): Tri => (a == null ? null : !a);
export const triAnd = (a: Tri, b: Tri): Tri => (a === false || b === false ? false : a == null || b == null ? null : true);
const triOr = (a: Tri, b: Tri): Tri => (a === true || b === true ? true : a == null || b == null ? null : false);

interface Cursor {
  readonly s: string;
  i: number;
}

/** Move past whitespace and comments. */
function skipBlank(p: Cursor): void {
  for (let t = tokenAt(p.s, p.i); t?.kind === 'space' || t?.kind === 'comment'; t = tokenAt(p.s, p.i)) p.i = t.end;
}

/** Consume `word` when it stands alone as a keyword. */
function keyword(p: Cursor, word: string): boolean {
  const t = tokenAt(p.s, p.i);
  if (t?.kind !== 'ident' || t.value.toLowerCase() !== word) return false;
  p.i = t.end;
  return true;
}

/**
 * Evaluate a whole condition. `allowOr: false` is the
 * `<media-condition-without-or>` that follows `<media-type> and`.
 */
export function evaluateCondition(s: string, leaves: ConditionLeaves, allowOr = true): Tri {
  const p: Cursor = { s, i: 0 };
  const r = condition(p, leaves, allowOr);
  skipBlank(p);
  if (p.i < s.length) throw new ConditionSyntaxError(`unexpected "${s.slice(p.i)}"`);
  return r;
}

function condition(p: Cursor, leaves: ConditionLeaves, allowOr: boolean): Tri {
  skipBlank(p);
  if (keyword(p, 'not')) return triNot(inParens(p, leaves));
  let r = inParens(p, leaves);
  let op: 'and' | 'or' | null = null;
  for (;;) {
    const save = p.i;
    skipBlank(p);
    if (p.i >= p.s.length) { p.i = save; return r; }
    const next = keyword(p, 'and') ? 'and' : keyword(p, 'or') ? 'or' : null;
    if (!next || (op && next !== op) || (next === 'or' && !allowOr)) {
      throw new ConditionSyntaxError(`unexpected "${p.s.slice(p.i)}"`);
    }
    op = next;
    const rhs = inParens(p, leaves);
    r = op === 'and' ? triAnd(r, rhs) : triOr(r, rhs);
  }
}

function looksLikeCondition(inner: string): boolean {
  for (const t of cssTokens(inner)) {
    if (t.kind === 'space') continue;
    return isDelim(t, '(') || t.kind === 'function' || t.kind === 'url' || (t.kind === 'ident' && t.value.toLowerCase() === 'not');
  }
  return false;
}

function inParens(p: Cursor, leaves: ConditionLeaves): Tri {
  skipBlank(p);
  const start = p.i;
  let name: string | null = null;
  const t = tokenAt(p.s, p.i);
  if (t?.kind === 'function' || t?.kind === 'url') {
    name = t.kind === 'url' ? 'url' : t.value.toLowerCase();
    p.i = t.kind === 'url' ? p.s.indexOf('(', p.i) : t.end - 1;
  } else if (!isDelim(t, '(')) throw new ConditionSyntaxError(`expected "(" at "${p.s.slice(p.i)}"`);
  const end = closeOf(p.s, p.i);
  if (end === null) throw new ConditionSyntaxError(`unbalanced "${p.s.slice(start)}"`);
  const inner = p.s.slice(p.i + 1, end - 1);
  p.i = end;
  if (name != null) return leaves.fn(name, inner);
  if (looksLikeCondition(inner)) {
    try {
      return evaluateCondition(inner, leaves);
    } catch (e) {
      if (!(e instanceof ConditionSyntaxError)) throw e;
    }
  }
  return leaves.paren(inner);
}
