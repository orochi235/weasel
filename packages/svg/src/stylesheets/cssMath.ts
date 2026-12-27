/** CSS's math functions, such as `calc()`, over whatever numbers and dimensions a caller reads. */

import { getOwn } from '@weasel-js/registry';
import { isDelim, type CssToken } from './cssTokens';
import type { Quantity } from './quantity';

/** Reads a number token; null for a unit the caller does not take, which makes the calculation invalid. An `unknown`
 *  quantity is valid, and so leaves the calculation a type and no value. */
export type ReadNumber = (text: string) => (Quantity & { readonly unknown?: boolean }) | null;

interface Cursor {
  readonly toks: readonly CssToken[];
  i: number;
  readonly read: ReadNumber;
  /** Whether some operand's value is not known. */
  unknown: boolean;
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
    if (!times && right.type === left.type) left = { type: 'number', v: left.v / right.v };
    else if (right.type === 'number') left = { type: left.type, v: times ? left.v * right.v : left.v / right.v };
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
  if (t?.kind === 'number') {
    const q = p.read(t.value);
    p.unknown ||= q?.unknown === true;
    return q;
  }
  if (t?.kind === 'ident') {
    const v = CONSTANTS.get(t.value.toLowerCase());
    return v === undefined ? null : { type: 'number', v };
  }
  if (!isDelim(t, '(')) return null;
  const inner = sum(p);
  return take(p, ')') ? inner : null;
}

/** Consume the word at the cursor where it is one of `words`; that one's value. */
function takeWord<T>(p: Cursor, words: Readonly<Record<string, T>>): T | undefined {
  skipSpace(p);
  const t = p.toks[p.i];
  const found = t?.kind === 'ident' ? getOwn(words, t.value.toLowerCase()) : undefined;
  if (found !== undefined) p.i++;
  return found;
}

/** What a function does: how many arguments it takes, what of where not any one type, and what it gives where not that type. */
interface MathFunction {
  readonly args: readonly [least: number, most: number];
  readonly takes?: 'number' | 'number or angle';
  readonly gives?: 'number' | 'angle';
  readonly of: (...v: number[]) => number;
}

const RADIANS = Math.PI / 180;
const ANY = Infinity;
const FUNCTIONS: Readonly<Record<string, MathFunction>> = {
  calc: { args: [1, 1], of: (a) => a },
  min: { args: [1, ANY], of: Math.min },
  max: { args: [1, ANY], of: Math.max },
  clamp: { args: [3, 3], of: (least, v, most) => Math.max(least, Math.min(v, most)) },
  mod: { args: [2, 2], of: (a, b) => a - b * Math.floor(a / b) },
  rem: { args: [2, 2], of: (a, b) => a % b },
  abs: { args: [1, 1], of: Math.abs },
  hypot: { args: [1, ANY], of: Math.hypot },
  sign: { args: [1, 1], gives: 'number', of: Math.sign },
  sin: { args: [1, 1], takes: 'number or angle', gives: 'number', of: Math.sin },
  cos: { args: [1, 1], takes: 'number or angle', gives: 'number', of: Math.cos },
  tan: { args: [1, 1], takes: 'number or angle', gives: 'number', of: Math.tan },
  asin: { args: [1, 1], takes: 'number', gives: 'angle', of: (v) => Math.asin(v) / RADIANS },
  acos: { args: [1, 1], takes: 'number', gives: 'angle', of: (v) => Math.acos(v) / RADIANS },
  atan: { args: [1, 1], takes: 'number', gives: 'angle', of: (v) => Math.atan(v) / RADIANS },
  atan2: { args: [2, 2], gives: 'angle', of: (y, x) => Math.atan2(y, x) / RADIANS },
  pow: { args: [2, 2], takes: 'number', of: Math.pow },
  sqrt: { args: [1, 1], takes: 'number', of: Math.sqrt },
  exp: { args: [1, 1], takes: 'number', of: Math.exp },
  log: { args: [1, 2], takes: 'number', of: (v, base) => (base === undefined ? Math.log(v) : Math.log(v) / Math.log(base)) },
};

const nearest = (v: number): number => Math.floor(v + 0.5);
const ROUNDING: Readonly<Record<string, (v: number) => number>> = { nearest, up: Math.ceil, down: Math.floor, 'to-zero': Math.trunc };
/** `round()`, by one of `ROUNDING`. */
const rounding = (to: (v: number) => number): MathFunction => ({ args: [1, 2], of: (a, b = 1) => to(a / Math.abs(b)) * Math.abs(b) });

/** The function at the cursor, through its `)`. */
function mathFunction(p: Cursor): Quantity | null {
  const name = p.toks[p.i++].value.toLowerCase();
  const strategy = name === 'round' ? takeWord(p, ROUNDING) : undefined;
  if (strategy && !take(p, ',')) return null;
  const fn = name === 'round' ? rounding(strategy ?? nearest) : getOwn(FUNCTIONS, name);
  if (!fn) return null;
  const values: number[] = [];
  let type: Quantity['type'] | null = null;
  do {
    // Either end of a clamp may be left open.
    if (name === 'clamp' && values.length !== 1 && takeWord(p, { none: true })) {
      values.push(values.length === 0 ? -Infinity : Infinity);
      continue;
    }
    const arg = sum(p);
    if (!arg || (type !== null && arg.type !== type)) return null;
    type = arg.type;
    values.push(arg.v);
  } while (take(p, ','));
  if (type === null || !take(p, ')') || values.length < fn.args[0] || values.length > fn.args[1]) return null;
  // A step may be left out for a number alone.
  if (name === 'round' && values.length === 1 && type !== 'number') return null;
  if (fn.takes && type !== 'number' && !(fn.takes === 'number or angle' && type === 'angle')) return null;
  const inRadians = fn.takes === 'number or angle' && type === 'angle';
  return { type: fn.gives ?? type, v: fn.of(...(inRadians ? values.map((v) => v * RADIANS) : values)) };
}

/**
 * The math function whose token is `toks[i]`, and the index just after its `)`: its value where that is `known`, and its
 * type alone where some operand's is not. Null where it is not one, or CSS rejects it: mixed types added or compared, two
 * dimensions multiplied, or one divided by another of a different type.
 */
export function evaluateMath(toks: readonly CssToken[], i: number, read: ReadNumber): { value: Quantity; known: boolean; end: number } | null {
  const p: Cursor = { toks, i, read, unknown: false };
  const value = mathFunction(p);
  // CSS reads a calculation that comes to NaN as 0.
  return value && { value: Number.isNaN(value.v) ? { type: value.type, v: 0 } : value, known: !p.unknown, end: p.i };
}
