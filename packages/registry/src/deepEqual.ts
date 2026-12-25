import { isPlainObject } from './isPlainObject';

/** Options for {@link deepEqual}. */
export interface DeepEqualOptions {
  /** Read a key holding `undefined` the same as one that is absent. Default `false`. */
  undefinedAsAbsent?: boolean;
}

/**
 * Structural equality over plain arrays and plain objects from any realm, comparing each own enumerable
 * key, symbols included. Every other
 * value — a function, a class instance (an `Array` subclass's included), a `Date`, a `Map` — equals only itself
 * (`Object.is`). Values that hold themselves compare by shape: two cycles that unfold alike are equal.
 */
export function deepEqual(a: unknown, b: unknown, opts?: DeepEqualOptions): boolean {
  if (Object.is(a, b)) return true;
  if (!opts?.undefinedAsAbsent) {
    const quick = quickCompare(a, b, QUICK_BUDGET);
    if (quick !== UNDECIDED) return quick !== UNEQUAL;
  }
  return fullCompare(a, b, opts ?? {});
}

/** How many containers {@link quickCompare} opens before it hands the comparison on. It bounds the recursion's
 *  depth, and the work a cycle costs before it reaches {@link fullCompare}, which can tell it apart. */
const QUICK_BUDGET = 256;
const UNEQUAL = -1;
const UNDECIDED = -2;

/**
 * `deepEqual` for the shapes nearly every caller passes — plain objects keyed by strings, dense plain arrays with
 * no other keys, nested within `budget` containers — by plain recursion, with none of {@link fullCompare}'s
 * bookkeeping. Returns the budget left when they are equal, {@link UNEQUAL} when they are not, and
 * {@link UNDECIDED} for a shape it leaves to `fullCompare`: a hole, a symbol key, a non-enumerable index, an
 * array's own non-index key, or more containers than `budget`, which is how a cycle arrives there.
 *
 * A pair of string-keyed values that differ settles the answer whatever else either holds, so the checks only an
 * equal answer needs (symbols, which cost an allocation each, and stray keys) wait until every value matched.
 */
function quickCompare(a: unknown, b: unknown, budget: number): number {
  if (Object.is(a, b)) return budget;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return UNEQUAL;
  if (budget === 0) return UNDECIDED;
  budget--;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!isPlainArray(a) || !isPlainArray(b) || a.length !== b.length) return UNEQUAL;
    const n = a.length;
    for (let i = 0; i < n && budget >= 0; i++) {
      if (!isOwnEnumerable(a, i) || !isOwnEnumerable(b, i)) return UNDECIDED;
      budget = quickCompare(a[i], b[i], budget);
    }
    // Every index is an own enumerable key; the one other own string key allowed is `length`.
    return budget < 0 || (onlyIndices(a) && onlyIndices(b)) ? budget : UNDECIDED;
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return UNEQUAL;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return UNEQUAL;
  for (let i = 0; i < keys.length && budget >= 0; i++) {
    const k = keys[i]!;
    // Absent from `b`, or there and different, decides it: `deepEqual` needs `k` own and enumerable in `b`.
    budget = Object.hasOwn(b, k) ? quickCompare(a[k], b[k], budget) : UNEQUAL;
  }
  if (budget < 0) return budget;
  // `b` holds every key of `a` and as many enumerable ones; with no other own key, they are the same keys.
  return Object.getOwnPropertyNames(b).length === keys.length && noSymbols(a) && noSymbols(b) ? budget : UNDECIDED;
}

/** Whether array `a`'s own keys are its indices and `length` alone. */
function onlyIndices(a: unknown[]): boolean {
  return Object.getOwnPropertyNames(a).length === a.length + 1 && noSymbols(a);
}

function noSymbols(o: object): boolean {
  return Object.getOwnPropertySymbols(o).length === 0;
}

/** `deepEqual` for any input: a work list with every pair of containers it has met. */
function fullCompare(a: unknown, b: unknown, opts: DeepEqualOptions): boolean {
  const pairs = new Map<object, Set<object>>();
  // A work list rather than recursion, so input nested however deep cannot overflow the stack.
  const todo: [unknown, unknown][] = [[a, b]];
  for (let next = todo.pop(); next; next = todo.pop()) {
    if (!step(next[0], next[1], opts, pairs, todo)) return false;
  }
  return true;
}

/** Compare `a` and `b` at their top level, queueing on `todo` each pair of values beneath them still to compare.
 *  `pairs` holds each pair of containers already met, so a cycle reads as equal on its way round. */
function step(
  a: unknown, b: unknown, opts: DeepEqualOptions, pairs: Map<object, Set<object>>, todo: [unknown, unknown][],
): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!isPlainArray(a) || !isPlainArray(b) || a.length !== b.length) return false;
    if (!enter(pairs, a, b)) return true;
    if (!sameKeys(a, b, extraKeysOf, opts, todo)) return false;
    // Only indices either side holds: a position neither holds reads as `undefined` on both, so a sparse array costs its entries, not its length.
    for (const k of new Set([...indicesOf(a), ...indicesOf(b)])) todo.push([own(a, k), own(b, k)]);
    return true;
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  if (!enter(pairs, a, b)) return true;
  return sameKeys(a, b, keysOf, opts, todo);
}

/** Whether `a` and `b` agree on which keys `keys` reads from either, queueing each key's two values on `todo`. */
function sameKeys(
  a: object, b: object, keys: (o: object) => Key[], opts: DeepEqualOptions, todo: [unknown, unknown][],
): boolean {
  const ka = keys(a);
  const shared = opts.undefinedAsAbsent ? [...new Set([...ka, ...keys(b)])] : ka;
  if (!opts.undefinedAsAbsent && (ka.length !== keys(b).length || !ka.every((k) => isOwnEnumerable(b, k)))) return false;
  for (let i = shared.length - 1; i >= 0; i--) todo.push([own(a, shared[i]!), own(b, shared[i]!)]);
  return true;
}

/** An array whose prototype is some realm's `Array.prototype`, itself an array, rather than a subclass's. */
function isPlainArray(v: unknown): v is unknown[] {
  return Array.isArray(v) && Array.isArray(Object.getPrototypeOf(v));
}

/** Record that `a` and `b` are being compared; false when they already were. */
function enter(pairs: Map<object, Set<object>>, a: object, b: object): boolean {
  const seen = pairs.get(a) ?? new Set<object>();
  if (seen.has(b)) return false;
  pairs.set(a, seen.add(b));
  return true;
}

type Key = string | symbol;

/** `o`'s own enumerable keys, its symbols included. */
function keysOf(o: object): Key[] {
  return [...Object.keys(o), ...Object.getOwnPropertySymbols(o).filter((k) => isOwnEnumerable(o, k))];
}

/** An array's own enumerable keys other than its indices. */
function extraKeysOf(o: object): Key[] {
  return keysOf(o).filter((k) => typeof k === 'symbol' || !isIndex(k));
}

/** An array's own enumerable indices. */
function indicesOf(o: object): string[] {
  return Object.keys(o).filter(isIndex);
}

function isIndex(k: string): boolean {
  const n = Number(k);
  return Number.isInteger(n) && n >= 0 && n < 2 ** 32 - 1 && String(n) === k;
}

function isOwnEnumerable(o: object, k: Key | number): boolean {
  return Object.prototype.propertyIsEnumerable.call(o, k);
}

/** `o`'s own `k`: a key named like an `Object.prototype` member is read as a plain own key. */
function own(o: object, k: Key): unknown {
  return Object.hasOwn(o, k) && isOwnEnumerable(o, k) ? (o as Record<Key, unknown>)[k] : undefined;
}
