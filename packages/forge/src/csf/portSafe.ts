import { isPlainObject } from '@weasel-js/core';
import { getOwn, isPlainPrototype, setOwn } from '@weasel-js/registry';
import { isCloneBuiltin, isDataView, isMap, isRegExp, isSet } from '../protocol/messages';
import { omittedResolver } from './redirectOmitted';
import { copyWalkable, escaped, escapeKey, holdsReservedKey, isBranch, isOmissionMark, isReplacement, isWalkable, markOf, markReplacement, omissionMark, unescapeKey, UNSENT } from './unsentMark';

function hasBuiltinPrototype(value: object, proto: object): boolean {
  const parent = Object.getPrototypeOf(proto);
  const root = ArrayBuffer.isView(value) && !isDataView(value) && parent !== null
    ? Object.getPrototypeOf(parent)
    : parent;
  return root !== null && isPlainPrototype(root);
}

/** Whether `proto` is some realm's `Array.prototype`, which is itself an array where a subclass's prototype is not. */
const isArrayPrototype = (proto: object | null): boolean => proto !== null && Array.isArray(proto);

/** Own keys a clone keeps: enumerable string keys, plus an array's `length`. */
const hasOnlyClonedKeys = (v: object): boolean =>
  Reflect.ownKeys(v).every(
    (key) =>
      typeof key === 'string' &&
      (Object.prototype.propertyIsEnumerable.call(v, key) || (Array.isArray(v) && key === 'length')),
  );

/** Whether a value cloned whole carries no own key of its own, which a clone would drop: a typed array's own keys are
 *  its indices, and a RegExp's `lastIndex` a clone resets. */
const hasNoExpandos = (v: object): boolean => {
  const indexed = ArrayBuffer.isView(v) && !isDataView(v) ? (v as unknown as ArrayLike<unknown>).length : 0;
  return Reflect.ownKeys(v).every(
    (key) =>
      typeof key === 'string' &&
      ((isRegExp(v) && key === 'lastIndex' && v.lastIndex === 0) || (/^(0|[1-9]\d*)$/.test(key) && Number(key) < indexed)),
  );
};

/** Whether `structuredClone` takes `value`, which a Proxy refuses however plain it reads through its traps. */
const clones = (value: unknown): boolean => {
  try {
    structuredClone(value);
    return true;
  } catch {
    return false;
  }
};

/**
 * Whether a MessagePort delivers `value` as the same thing it was. `structuredClone` succeeding is
 * not enough: it copies a class instance's fields onto a plain object and drops its methods.
 */
export function isPortSafe(value: unknown): boolean {
  const seen = new Set<object>();
  const safe = (v: unknown): boolean => {
    if (v === null) return true;
    if (typeof v !== 'object') return typeof v !== 'function' && typeof v !== 'symbol';
    if (seen.has(v)) return true;
    seen.add(v);
    const proto = Object.getPrototypeOf(v);
    if (isArrayPrototype(proto) || isPlainPrototype(proto)) return hasOnlyClonedKeys(v) && Object.values(v).every(safe);
    if (!hasBuiltinPrototype(v, proto) || !isCloneBuiltin(v) || !hasNoExpandos(v)) return false;
    if (isMap(v)) return [...v].every(([key, member]) => safe(key) && safe(member));
    if (isSet(v)) return [...v].every(safe);
    return true;
  };
  try {
    return safe(value) && clones(value);
  } catch {
    return false;
  }
}

/** A plain object or array whose members can be split: React elements are plain objects, but whole, and so is one
 *  whose members each cross yet which does not, a Proxy. */
const splittable = (v: unknown): v is Record<string, unknown> | unknown[] =>
  (Array.isArray(v) ? isArrayPrototype(Object.getPrototypeOf(v)) : isPlainObject(v) && !('$$typeof' in v)) &&
  hasOnlyClonedKeys(v as object) &&
  !(Object.values(v as object).every(isPortSafe) && !clones(v));

interface Split {
  kind: 'split';
  value: object;
  original: object;
  /** By the key each was sent under. */
  children: Map<string, Projection>;
}

type Projection = { kind: 'whole'; value: unknown } | { kind: 'omitted'; original: unknown } | Split;

const arrayIndex = (key: string): boolean => /^(0|[1-9]\d*)$/.test(key) && Number(key) < 0xffffffff;

/**
 * What of `value` a port carries, and what it leaves behind. An object met twice is projected once, so what it shares
 * stays shared. With `marks`, a list row that leaves something behind names its original ({@link UNSENT}).
 */
function project(value: unknown, marks: boolean): Projection {
  const walking = new Set<object>();
  const done = new Map<object, Split>();
  const copies = new Map<object, object>();
  const escape = marks && holdsReservedKey(value);
  const visit = (v: unknown, path: readonly string[]): Projection => {
    if (isPortSafe(v)) return { kind: 'whole', value: escape ? escaped(v, copies) : v };
    if (!splittable(v) || walking.has(v)) return { kind: 'omitted', original: v };
    const held = done.get(v);
    if (held) return held;
    walking.add(v);
    const out = (Array.isArray(v) ? new Array<unknown>(v.length) : {}) as Record<string, unknown>;
    const children = new Map<string, Projection>();
    try {
      for (const [own, member] of Object.entries(v)) {
        const key = marks ? escapeKey(own) : own;
        const at = [...path, key];
        const child = visit(member, at);
        children.set(key, child);
        const row = Array.isArray(v) && arrayIndex(own);
        if (marks && row && child.kind === 'split' && !Object.hasOwn(child.value, UNSENT)) setOwn(child.value as Record<string, unknown>, UNSENT, at);
        if (child.kind !== 'omitted') setOwn(out, key, child.value);
        else if (row) setOwn(out, key, marks ? omissionMark(at) : null);
      }
    } finally {
      walking.delete(v);
    }
    const plan: Split = { kind: 'split', value: out, original: v, children };
    done.set(v, plan);
    return plan;
  };
  return visit(value, []);
}

function partOf(value: unknown, marks: boolean): { value: unknown } | null {
  try {
    const plan = project(value, marks);
    return plan.kind === 'omitted' ? null : { value: plan.value };
  } catch {
    return null;
  }
}

/** The part a port delivers intact, with null placeholders for unsent array entries. */
export const portSafePart = (value: unknown): { value: unknown } | null => partOf(value, false);

/** {@link portSafePart} of a story's arg as its config holds it, which {@link withUnsent} makes the arg again: each
 *  list row that left something behind is marked with where its original is. */
export const sentPart = (value: unknown): { value: unknown } | null => partOf(value, true);

/** A port-safe write from the story owns its entire value. */
export function sentReplacement(value: unknown, original: unknown): unknown {
  if (!isBranch(value) || isPortSafe(original)) return sentPart(value)?.value;
  const copy = escaped(value, new Map<object, object>()) as object;
  markReplacement(copy);
  return copy;
}

/** The projection at `path` under `plan`. */
function planAt(plan: Projection, path: readonly string[]): Projection | undefined {
  let at: Projection | undefined = plan;
  for (const key of path) at = at?.kind === 'split' ? at.children.get(key) : undefined;
  return at;
}

/**
 * `sent`, a config value once {@link sentPart} of `original`, with what stayed in the frame put back: a marked row's
 * from the original it names, and any other object's by the key it sits under. A row with no mark is new and gets
 * nothing. An object `sent` holds in two places comes back as one.
 */
export function withUnsent(sent: unknown, original: unknown): unknown {
  if (isBranch(sent) && isReplacement(sent)) return unmarked(sent);
  return restoring(project(original, true), sent);
}

/** `sent`, a config value, as data alone: its marks taken off, and null for an entry that is only a mark. */
export const unmarked = (sent: unknown): unknown => restoring(undefined, sent);

function restoring(root: Projection | undefined, value: unknown): unknown {
  const reserved = holdsReservedKey(value);
  /** What each sent object came back as, by the projection it was restored under. */
  const done = new Map<object, Map<Split | undefined, object>>();
  const first = new Map<unknown, object>();
  type Overrides = ReadonlyMap<unknown, object>;
  const fills: (() => void)[] = [];
  const resolvers = new Map<Overrides | undefined, (original: unknown) => unknown>();
  const fill = (original: unknown, overrides: Overrides | undefined, put: (value: unknown) => void) => {
    fills.push(() => {
      const resolve = resolvers.get(overrides) ?? omittedResolver((value) => overrides?.get(value) ?? first.get(value));
      resolvers.set(overrides, resolve);
      put(resolve(original));
    });
  };
  const restore = (
    sent: unknown, keyed: Projection | undefined, overrides?: Overrides, put?: (value: unknown) => void,
  ): unknown => {
    if (!isWalkable(sent)) return sent;
    if (!isBranch(sent)) {
      if (!reserved) return sent;
      return done.get(sent)?.get(undefined) ?? copyWalkable(
        sent, unescapeKey, (member) => restore(member, undefined, overrides),
        (out) => done.set(sent, new Map([[undefined, out]])),
      );
    }
    const mark = markOf(sent);
    const plan = mark && root ? planAt(root, mark) : keyed;
    if (isOmissionMark(sent) || (plan?.kind === 'omitted' && mark && Object.keys(sent).length === 1)) {
      if (plan?.kind !== 'omitted' || !put) return null;
      fill(plan.original, overrides, put);
      return undefined;
    }
    const split = plan?.kind === 'split' && Array.isArray(plan.value) === Array.isArray(sent) ? plan : undefined;
    if (!split && !reserved) return sent;
    const held = done.get(sent)?.get(split);
    if (held) return held;
    const out = (Array.isArray(sent) ? new Array<unknown>(sent.length) : {}) as Record<string, unknown>;
    done.set(sent, (done.get(sent) ?? new Map<Split | undefined, object>()).set(split, out));
    if (split) {
      if (!first.has(split.original)) first.set(split.original, out);
      else overrides = new Map(overrides).set(split.original, out);
    }
    const replacement = isReplacement(sent);
    for (const key of new Set([...(split?.children.keys() ?? []), ...Object.keys(sent)])) {
      if ((mark || replacement) && key === UNSENT) continue;
      const row = Array.isArray(sent) && arrayIndex(key);
      const child = row ? undefined : split?.children.get(key);
      const name = unescapeKey(key);
      const putChild = (member: unknown) => setOwn(out, name, member);
      if (Object.hasOwn(sent, key)) {
        const member = getOwn(sent as Record<string, unknown>, key);
        putChild(restore(member, child?.kind === 'omitted' ? undefined : child, overrides, putChild));
      } else if (child?.kind === 'omitted') {
        putChild(undefined);
        fill(child.original, overrides, putChild);
      }
    }
    return out;
  };
  let restored = restore(value, root, undefined, (next) => { restored = next; });
  for (const apply of fills) apply();
  return restored;
}
