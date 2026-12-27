/** CSS math functions, `calc()`, `min()`, `max()`, and `clamp()`, over the quantities a query's values hold. */

import { isDelim, type CssToken } from './cssTokens';
import { quantityOf, type LengthContext, type Quantity } from './quantity';

interface Cursor {
  readonly toks: readonly CssToken[];
  i: number;
  readonly ctx: LengthContext;
}

const CONSTANTS: ReadonlyMap<string, number> = new Map([
  ['pi', Math.PI], ['e', Math.E], ['infinity', Infinity], ['-infinity', -Infinity], ['nan', NaN],
]);

/** Move past whitespace, answering whether there was any. */
function skipSpace(p: Cursor): boolean {
  const from = p.i;
  while (p.toks[p.i]?.kind === 'space') p.i++;
  return p.i > from;
}

/** Consume the delimiter `ch`, past any whitespace before it. */
function take(p: Cursor, ch: string): boolean {
  const from = p.i;
  skipSpace(p);
  if (isDelim(p.toks[p.i], ch)) {
    p.i++;
    return true;
  }
  p.i = from;
  return false;
}

/** Consume a `+` or a `-` with whitespace on both sides, which CSS needs to tell it from a sign; its sign, or 0 for neither. */
function takeSign(p: Cursor): 1 | -1 | 0 {
  const from = p.i;
  if (skipSpace(p)) {
    const t = p.toks[p.i++];
    const sign = isDelim(t, '+') ? 1 : isDelim(t, '-') ? -1 : 0;
    if (sign !== 0 && skipSpace(p)) return sign;
  }
  p.i = from;
  return 0;
}

function sum(p: Cursor): Quantity | null {
  let left = product(p);
  while (left) {
    const sign = takeSign(p);
    if (sign === 0) return left;
    const right = product(p);
    if (right?.type !== left.type) return null;
    left = { type: left.type, v: left.v + sign * right.v };
  }
  return null;
}

function product(p: Cursor): Quantity | null {
  let left = operand(p);
  while (left) {
    const times = take(p, '*');
    if (!times && !take(p, '/')) return left;
    const right = operand(p);
    if (!right) return null;
    if (right.type === 'number') left = { type: left.type, v: times ? left.v * right.v : left.v / right.v };
    else if (times && left.type === 'number') left = { type: right.type, v: left.v * right.v };
    else return null;
  }
  return null;
}

function operand(p: Cursor): Quantity | null {
  skipSpace(p);
  const t = p.toks[p.i];
  if (t?.kind === 'function') return mathFunction(p);
  p.i++;
  if (t?.kind === 'number') return quantityOf(t.value, p.ctx);
  if (t?.kind === 'ident') {
    const v = CONSTANTS.get(t.value.toLowerCase());
    return v === undefined ? null : { type: 'number', v };
  }
  if (!isDelim(t, '(')) return null;
  const inner = sum(p);
  return take(p, ')') ? inner : null;
}

/** The function at the cursor, through its `)`. */
function mathFunction(p: Cursor): Quantity | null {
  const name = p.toks[p.i++].value.toLowerCase();
  const values: number[] = [];
  let type: Quantity['type'] | null = null;
  do {
    const arg = sum(p);
    if (!arg || (type !== null && arg.type !== type)) return null;
    type = arg.type;
    values.push(arg.v);
  } while (take(p, ','));
  if (!take(p, ')')) return null;
  const v = applied(name, values);
  return v === null ? null : { type, v };
}

/** Function `name` of `args`; null for one that is not known, or does not take that many. */
function applied(name: string, args: readonly number[]): number | null {
  switch (name) {
    case 'calc': return args.length === 1 ? args[0] : null;
    case 'min': return Math.min(...args);
    case 'max': return Math.max(...args);
    case 'clamp': return args.length === 3 ? Math.max(args[0], Math.min(args[1], args[2])) : null;
    default: return null;
  }
}

/**
 * The math function whose token is `toks[i]`, and the index just after its `)`. Null where it is not one of the
 * four, or CSS rejects it: mixed types added or compared, two dimensions multiplied, or one divided by.
 */
export function evaluateMath(toks: readonly CssToken[], i: number, ctx: LengthContext): { value: Quantity; end: number } | null {
  const p: Cursor = { toks, i, ctx };
  const value = mathFunction(p);
  // CSS reads a calculation that comes to NaN as 0.
  return value && { value: Number.isNaN(value.v) ? { type: value.type, v: 0 } : value, end: p.i };
}
