// A condition over other leaves' values, held as data so a schema carrying
// one still exports as a literal and survives a draft.

import { getOwn, isPlainObject } from '@weasel-js/registry';

/** What a condition can compare a leaf's value against. `null` stands for
 *  nothing held: a missing value as well as a stored `null`. A number is a finite one, as JSON holds it. */
export type PrefConditionValue = string | number | boolean | null;

/**
 * One leaf's value, tested. `path` is the full path the value is read and
 * written at (`'windows.paging'`), a field of an `object` or `union` leaf
 * included (`'stroke.width'`, `'fill.type'`). With `from: 'item'` the path is
 * read from the entry the test's node is drawn in instead: the entry of the
 * nearest list or map the node is the `item` of, or sits inside the item of.
 * `{ from: 'item', path: 'mode' }` on a field of a list's item reads `mode`
 * of the same entry, and an empty path is the entry itself. With `from: 'group'` the path is
 * read from the group the test's node is declared in, so a group can be mounted anywhere:
 * `{ from: 'group', path: 'on' }` on `view.feature.axis` reads `view.feature.on`. A group's own tests read from
 * the group itself, so the same test as `view.feature`'s `enableIf` reads that switch too. The value compared is the one
 * the leaf's control shows, where an `encoding` stores another. With
 * several operators it holds while all of them do, so
 * `{ path: 'count', atLeast: 1, below: 10 }` is a range.
 *
 * With no operator it holds while the value is set, which by kind is:
 * a `boolean` that is on; a `number` other than 0; a `string`, a
 * `field`, or an `enum`'s option that is not the empty string; a `list`
 * with an entry; a `map` with a key; an `object` or a `union` holding a
 * field. Nothing held is never set, and the value of any other kind is set
 * by whichever of those its shape, or its kind's `scalar`, is, else while
 * it is truthy.
 */
export interface PrefTest {
  /** A dotted path. Escape dots as `\.` and backslashes as `\\` within a map key. */
  path: string;
  /** Where `path` is read from: the entry the node is drawn in, or the group it is declared in (a group: itself). Unset: the schema
   *  root. */
  from?: PrefConditionFrom;
  is?: PrefConditionValue;
  isNot?: PrefConditionValue;
  /** Holds while the value is any of these. */
  in?: readonly PrefConditionValue[];
  /** The ordering operators hold only for a number, and take a finite one. */
  above?: number;
  below?: number;
  atLeast?: number;
  atMost?: number;
  all?: never;
  any?: never;
  not?: never;
}

/** Where a test's path is read from, when not from the schema root. */
export type PrefConditionFrom = 'item' | 'group';

/** A condition a schema node holds in `showIf` or `enableIf`. An empty `all`
 *  holds and an empty `any` does not. Each form holds its own keys alone, as {@link isPrefCondition} requires. */
export type PrefCondition =
  | PrefTest
  | ({ all: readonly PrefCondition[]; any?: never; not?: never } & Partial<Record<Exclude<keyof PrefTest, 'all' | 'any' | 'not'>, never>>)
  | ({ any: readonly PrefCondition[]; all?: never; not?: never } & Partial<Record<Exclude<keyof PrefTest, 'all' | 'any' | 'not'>, never>>)
  | ({ not: PrefCondition; all?: never; any?: never } & Partial<Record<Exclude<keyof PrefTest, 'all' | 'any' | 'not'>, never>>);

/** Reads the value a test compares: at `path` from the schema root, the entry being drawn, or the declaring group, according to `from`. */
export type PrefConditionReader = (path: string, from?: PrefConditionFrom) => unknown;

/** The `PrefTest` keys that compare a number by order. */
export const ORDERINGS = ['above', 'below', 'atLeast', 'atMost'] as const;
/** The `PrefTest` keys that compare the value; a test holding none asks whether it is set. */
const OPERATORS = ['is', 'isNot', 'in', ...ORDERINGS] as const;
const TEST_KEYS: ReadonlySet<string> = new Set(['path', 'from', ...OPERATORS]);

const isValue = (v: unknown): v is PrefConditionValue =>
  v === null || typeof v === 'string' || Number.isFinite(v) || typeof v === 'boolean';

/** Which shape a condition takes: all of its parts, any of them, the negation of one, or a single test. */
export type Form = 'all' | 'any' | 'not' | 'test';

/** Which form `value` is, judged on its own keys and not on what it holds. A key holding `undefined` is as good as
 *  absent, as JSON writes it. */
export function formOf(value: unknown): Form | undefined {
  if (!isPlainObject(value)) return undefined;
  const keys = Object.keys(value).filter((key) => getOwn(value, key) !== undefined);
  if (keys.length === 1 && (keys[0] === 'all' || keys[0] === 'any')) return Array.isArray(value[keys[0]]) ? keys[0] : undefined;
  if (keys.length === 1 && keys[0] === 'not') return 'not';
  if (typeof value.path !== 'string' || !keys.every((key) => TEST_KEYS.has(key))) return undefined;
  if (value.from !== undefined && value.from !== 'item' && value.from !== 'group') return undefined;
  if (value.is !== undefined && !isValue(value.is)) return undefined;
  if (value.isNot !== undefined && !isValue(value.isNot)) return undefined;
  if (value.in !== undefined && !(Array.isArray(value.in) && Array.from(value.in).every(isValue))) return undefined;
  return ORDERINGS.every((op) => value[op] === undefined || Number.isFinite(value[op])) ? 'test' : undefined;
}

/** The conditions directly inside a combinator, a hole in its array as `undefined`; none for a test. */
export function partsOf(condition: unknown, form: Form): readonly unknown[] {
  const held = condition as Record<string, unknown>;
  return form === 'test' ? [] : form === 'not' ? [held.not] : Array.from(held[form] as unknown[]);
}

/** Whether `value` is a well-formed condition, all the way down. One that holds itself, at any depth, is not. */
export function isPrefCondition(value: unknown): value is PrefCondition {
  return wellFormed(value, [], new Set());
}

/** {@link isPrefCondition} for `value` inside each condition of `above`, `sound` being the parts already found so. */
function wellFormed(value: unknown, above: unknown[], sound: Set<unknown>): boolean {
  if (sound.has(value)) return true;
  const form = formOf(value);
  if (form === undefined || above.includes(value)) return false;
  above.push(value);
  const parts = partsOf(value, form).every((part) => wellFormed(part, above, sound));
  above.pop();
  if (parts) sound.add(value);
  return parts;
}

type Again<R> = (part: PrefCondition) => R;

/**
 * `answer` for `condition`, asked once for each part object however many places hold it: a part shared at every level
 * is reached by twice as many routes at each. `answer` asks for a part's own answer through its second argument.
 */
function eachPartOnce<R>(
  condition: PrefCondition, answer: (part: PrefCondition, again: Again<R>) => R, malformed: R,
): R {
  const parts = (part: PrefCondition): readonly PrefCondition[] | undefined =>
    part.all ?? part.any ?? (part.not === undefined ? undefined : [part.not]);
  const root = parts(condition);
  if (root === undefined) return answer(condition, () => malformed);

  const open = new Set<PrefCondition>();
  const checked = new Set<PrefCondition>();
  const answered = new Map<PrefCondition, R>();
  const enter = (part: PrefCondition): void => {
    if (open.has(part)) throw CYCLIC_CONDITION;
    open.add(part);
  };
  // Short-circuited branches still have to be acyclic, without reading their values.
  const check = (part: PrefCondition): void => {
    if (checked.has(part)) return;
    enter(part);
    parts(part)?.forEach(check);
    open.delete(part);
    checked.add(part);
  };
  const again: Again<R> = (part) => {
    if (answered.has(part)) return answered.get(part) as R;
    enter(part);
    const found = answer(part, again);
    if (!checked.has(part)) parts(part)?.forEach(check);
    open.delete(part);
    checked.add(part);
    answered.set(part, found);
    return found;
  };
  try {
    return again(condition);
  } catch (error) {
    if (error !== CYCLIC_CONDITION) throw error;
    if (!warnedCycles.has(condition)) {
      warnedCycles.add(condition);
      console.warn('weasel prefs: a condition contains itself');
    }
    return malformed;
  }
}

const CYCLIC_CONDITION = Symbol();
const warnedCycles = new WeakSet<PrefCondition>();

/** `condition` with every test put through `change`. A part with no test changed comes back as the object it was
 *  given, and one held in several places comes back as one object. */
export function mapPrefTests(condition: PrefCondition, change: (test: PrefTest) => PrefTest): PrefCondition {
  return eachPartOnce<PrefCondition>(condition, (part, again) => {
    const each = (parts: readonly PrefCondition[]): readonly PrefCondition[] => {
      const next = parts.map(again);
      return next.every((c, i) => c === parts[i]) ? parts : next;
    };
    if (part.all !== undefined) {
      const all = each(part.all);
      return all === part.all ? part : { all };
    }
    if (part.any !== undefined) {
      const any = each(part.any);
      return any === part.any ? part : { any };
    }
    if (part.not !== undefined) {
      const not = again(part.not);
      return not === part.not ? part : { not };
    }
    return change(part);
  }, condition);
}

const same = (held: unknown, value: PrefConditionValue): boolean => (value === null ? held == null : held === value);

function isSet(held: unknown): boolean {
  if (Array.isArray(held)) return held.length > 0;
  if (isPlainObject(held)) return Object.keys(held).length > 0;
  return Boolean(held);
}

function testHolds(test: PrefTest, held: unknown): boolean {
  if (OPERATORS.every((op) => test[op] === undefined)) return isSet(held);
  if (test.is !== undefined && !same(held, test.is)) return false;
  if (test.isNot !== undefined && same(held, test.isNot)) return false;
  if (test.in !== undefined && !test.in.some((value) => same(held, value))) return false;
  if (!ORDERINGS.some((op) => test[op] !== undefined)) return true;
  if (typeof held !== 'number') return false;
  return (
    (test.above === undefined || held > test.above) &&
    (test.below === undefined || held < test.below) &&
    (test.atLeast === undefined || held >= test.atLeast) &&
    (test.atMost === undefined || held <= test.atMost)
  );
}

/** Whether `condition` holds, given the value `read` finds at each path it names. */
export function prefConditionHolds(condition: PrefCondition, read: PrefConditionReader): boolean {
  return eachPartOnce<boolean>(condition, (part, again) => {
    if (part.all !== undefined) return part.all.every(again);
    if (part.any !== undefined) return part.any.some(again);
    if (part.not !== undefined) return !again(part.not);
    return testHolds(part, read(part.path, part.from));
  }, false);
}

/** Wrap a kit reader that falls back to the root when a group path has not been resolved. */
export function prefRootConditionReader(read: PrefConditionReader): PrefConditionReader {
  return (path, from) => {
    if (from === 'group') warnUnresolved(path);
    return read(path, from);
  };
}

const warned = new Set<string>();
const WARNED_CAP = 256;

/** A test read from its group reaching a reader means the schema was not put through `resolvePrefGroupConditions`:
 *  its path would be read from the root. */
function warnUnresolved(path: string): void {
  if (warned.has(path)) return;
  if (warned.size >= WARNED_CAP) warned.clear();
  warned.add(path);
  console.warn(`weasel prefs: a condition reads "${path}" from its group, but nothing resolved it to a path from the root; resolve the schema with resolvePrefGroupConditions`);
}

/** Whether a node is drawn: its `showIf` holds, or it has none. A node
 *  answers for itself only; one inside a group that is not shown is not
 *  drawn either. */
export function prefIsShown(node: { showIf?: PrefCondition }, read: PrefConditionReader): boolean {
  return node.showIf === undefined || prefConditionHolds(node.showIf, read);
}

/** Whether a node's controls take input: its `enableIf` holds, or it has
 *  none. As {@link prefIsShown}, a node answers for itself only. */
export function prefIsEnabled(node: { enableIf?: PrefCondition }, read: PrefConditionReader): boolean {
  return node.enableIf === undefined || prefConditionHolds(node.enableIf, read);
}

/** Every path `condition` reads from the schema root, or with `from`, from the entry or the group, once each, in the order met. */
export function prefConditionPaths(condition: PrefCondition, from?: PrefConditionFrom): string[] {
  const out = new Set<string>();
  eachPartOnce<void>(condition, (part, again) => {
    if (part.all !== undefined) part.all.forEach(again);
    else if (part.any !== undefined) part.any.forEach(again);
    else if (part.not !== undefined) again(part.not);
    else if (part.from === from) out.add(part.path);
  }, undefined);
  return [...out];
}

/** Whether any test of `condition` reads from the entry, so that it has no answer until an entry is drawn. */
export function prefConditionReadsItem(condition: PrefCondition): boolean {
  return eachPartOnce<boolean>(condition, (part, again) => {
    if (part.not !== undefined) return again(part.not);
    return (part.all ?? part.any)?.some(again) ?? part.from === 'item';
  }, false);
}

/**
 * `condition` with every path it reads put through `move`, for following a
 * key that was renamed or a leaf that moved. `move` is told where a path is
 * read from, and what it hands back is read from there too. A condition none
 * of whose paths change comes back as the object it was given, and so does
 * each part of one.
 */
export function mapPrefConditionPaths(condition: PrefCondition, move: (path: string, from?: PrefConditionFrom) => string): PrefCondition {
  return mapPrefTests(condition, (test) => {
    const path = move(test.path, test.from);
    return path === test.path ? test : { ...test, path };
  });
}

/**
 * `condition` with every test read from its group read from the schema root instead, `group` being the path of the
 * group its node is declared in (empty at the root). Comes back as the object it was given where no test reads from
 * its group, and so does each part of it.
 */
export function prefConditionInGroup(condition: PrefCondition, group: string): PrefCondition {
  return mapPrefTests(condition, (test) => {
    if (test.from !== 'group') return test;
    const { from: _from, ...rest } = test;
    const path = group === '' ? test.path : test.path === '' ? group : `${group}.${test.path}`;
    return { ...rest, path };
  });
}
