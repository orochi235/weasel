import { isPlainObject } from '@weasel-js/core';
import { getOwn, isPlainPrototype, setOwn } from '@weasel-js/registry';
import { configKey, isCloneBuiltin, isDataView, isMap, isRegExp, isSet } from '../protocol/messages';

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

type Projection =
  | { kind: 'whole'; value: unknown }
  | { kind: 'omitted'; original: unknown }
  | { kind: 'split'; value: object; original: object; children: Map<string, Projection> };

const arrayIndex = (key: string): boolean => /^(0|[1-9]\d*)$/.test(key) && Number(key) < 0xffffffff;

function project(value: unknown, walking = new Set<object>()): Projection {
  if (isPortSafe(value)) return { kind: 'whole', value };
  if (!splittable(value) || walking.has(value)) return { kind: 'omitted', original: value };
  walking.add(value);
  const out = Array.isArray(value) ? new Array<unknown>(value.length) : {};
  const children = new Map<string, Projection>();
  try {
    for (const [key, member] of Object.entries(value)) {
      const child = project(member, walking);
      children.set(key, child);
      if (child.kind !== 'omitted') setOwn(out as Record<string, unknown>, key, child.value);
      else if (Array.isArray(out) && arrayIndex(key)) setOwn(out as unknown as Record<string, unknown>, key, null);
    }
  } finally {
    walking.delete(value);
  }
  return { kind: 'split', value: out, original: value, children };
}

/** The part a port delivers intact, with null placeholders for unsent array entries. */
export function portSafePart(value: unknown): { value: unknown } | null {
  try {
    const plan = project(value);
    return plan.kind === 'omitted' ? null : { value: plan.value };
  } catch {
    return null;
  }
}

function restore(sent: unknown, plan: Projection, rebuilt: Map<unknown, object>): unknown {
  if (plan.kind === 'omitted') return sent === null ? rebuilt.get(plan.original) ?? plan.original : sent;
  if (plan.kind === 'whole') return sent;
  const list = Array.isArray(sent) && Array.isArray(plan.value);
  if (!list && (Array.isArray(plan.value) || !isPlainObject(sent))) return sent;
  const out = (list ? new Array<unknown>(sent.length) : {}) as Record<string, unknown>;
  rebuilt.set(plan.original, out);
  try {
    const pairs = list ? matchRows(sent, plan.value as unknown[]) : undefined;
    const keys = new Set([...plan.children.keys(), ...Object.keys(sent as object)]);
    for (const key of keys) {
      const index = list && arrayIndex(key);
      const originalKey = index ? pairs?.get(Number(key)) : key;
      const child = originalKey === undefined ? undefined : plan.children.get(originalKey);
      if (Object.hasOwn(sent as object, key)) {
        const member = getOwn(sent as Record<string, unknown>, key);
        setOwn(out, key, child && (index || child.kind !== 'omitted') ? restore(member, child, rebuilt) : member);
      } else if (!index && child?.kind === 'omitted') {
        setOwn(out, key, rebuilt.get(child.original) ?? child.original);
      }
    }
  } finally {
    rebuilt.delete(plan.original);
  }
  return out;
}

/** Restore the fields that the original projection left behind. */
export function withUnsent(sent: unknown, original: unknown): unknown {
  return restore(sent, project(original), new Map());
}

function matchRows(sent: unknown[], original: unknown[]): Map<number, string> {
  const keys = Object.keys(original).filter(arrayIndex);
  const parts = new Map(keys.map((key) => [key, configKey(getOwn(original as unknown as Record<string, unknown>, key))]));
  const pairs = new Map<number, string>();
  const used = new Set<string>();
  const edited: number[] = [];
  const ambiguous: number[] = [];
  sent.forEach((member, i) => {
    const key = configKey(member);
    const matches = keys.filter((j) => !used.has(j) && parts.get(j) === key);
    if (!matches.length) edited.push(i);
    const match = sent.length === original.length && matches.includes(String(i)) ? String(i) : matches.length === 1 ? matches[0] : undefined;
    if (match !== undefined) {
      used.add(match);
      pairs.set(i, match);
    } else if (matches.length > 1) ambiguous.push(i);
  });
  if (sent.length === original.length) {
    for (const i of edited) if (parts.has(String(i)) && !used.has(String(i))) pairs.set(i, String(i));
  } else {
    matchGaps(sent.length > original.length, keys, edited, ambiguous, pairs);
  }
  return pairs;
}

function matchGaps(
  added: boolean,
  keys: string[],
  edited: number[],
  ambiguous: number[],
  pairs: Map<number, string>,
): void {
  let previousSent = -1;
  let previousOriginal = -1;
  const anchors = [...pairs].sort(([a], [b]) => a - b);
  if (anchors.some(([, key], i) => i > 0 && Number(key) < Number(anchors[i - 1]?.[1]))) return;
  for (const [endSent, endOriginal] of [...anchors, [Infinity, 'Infinity'] as const]) {
    const start = edited.filter((i) => i > previousSent && i < endSent);
    const from = keys.filter((key) => Number(key) > previousOriginal && Number(key) < Number(endOriginal));
    const uncertain = ambiguous.some((i) => i > previousSent && i < endSent);
    const trailingAddition = added && previousSent >= 0 && endSent === Infinity && start.length > from.length;
    if (!uncertain && (start.length === from.length || trailingAddition)) {
      from.forEach((key, i) => pairs.set(start[i]!, key));
    }
    previousSent = endSent;
    previousOriginal = Number(endOriginal);
  }
}
