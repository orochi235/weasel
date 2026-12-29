import { isPlainObject } from '@weasel-js/core';
import { getOwn, setOwn } from '@weasel-js/registry';
import { isMap, isSet } from '../protocol/messages';

/**
 * The key a list row carries when it left something in the frame, holding the path of its original in the arg: what
 * puts the row's callback back wherever an edit moves it. A wholly omitted row wraps that path in an omission mark.
 */
export const UNSENT = '$unsent';

/** An arg's own key spelled like {@link UNSENT} is sent with one more `$`, so it never reads as a mark. */
const RESERVED = /^\$+unsent$/;

export const escapeKey = (key: string): string => (RESERVED.test(key) ? `$${key}` : key);
export const unescapeKey = (key: string): string => (RESERVED.test(key) && key !== UNSENT ? key.slice(1) : key);

/** Whether `v` is a list or a plain record, which a walk of sent data goes into. */
export const isBranch = (v: unknown): v is Record<string, unknown> | unknown[] => Array.isArray(v) || isPlainObject(v);

const markValue = (v: object): unknown => getOwn(v as Record<string, unknown>, UNSENT);
const isPath = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((step) => typeof step === 'string');

export const omissionMark = (path: readonly string[]) => ({ [UNSENT]: { omitted: path } });

const REPLACEMENT = 'replacement';

export const isReplacement = (value: object): boolean => markValue(value) === REPLACEMENT;

export function markReplacement(value: object): void {
  setOwn(value as Record<string, unknown>, UNSENT, REPLACEMENT);
}

/** The path of the original `v` stands for, or undefined where it carries no origin. */
export function markOf(v: object): readonly string[] | undefined {
  const mark = markValue(v);
  const path = isPlainObject(mark) ? getOwn(mark, 'omitted') : mark;
  return isPath(path) ? path : undefined;
}

/** Whether `v` stands for a list entry none of which was sent. */
export const isOmissionMark = (v: unknown): boolean =>
  isPlainObject(v) && Object.keys(v).length === 1 && isPlainObject(markValue(v)) && markOf(v) !== undefined;

export type Walkable = Record<string, unknown> | unknown[] | Map<unknown, unknown> | Set<unknown>;

export const isWalkable = (value: unknown): value is Walkable =>
  isBranch(value) || (value !== null && typeof value === 'object' && (isMap(value) || isSet(value)));

/** Whether `value` holds a mark or an escaped key anywhere. */
export function holdsReservedKey(value: unknown, seen = new Set<object>()): boolean {
  if (!isWalkable(value) || seen.has(value)) return false;
  seen.add(value);
  const holds = (member: unknown) => holdsReservedKey(member, seen);
  if (isMap(value)) return Array.from(value).some(([key, member]) => holds(key) || holds(member));
  if (isSet(value)) return Array.from(value).some(holds);
  return Object.keys(value).some((key) => RESERVED.test(key)) || Object.values(value).some(holds);
}

export function copyWalkable(value: Walkable, keyOf: (key: string) => string, copy: (value: unknown) => unknown, remember: (out: object) => void): object {
  if (isMap(value)) {
    const out = new Map<unknown, unknown>();
    remember(out);
    for (const [key, member] of value) out.set(copy(key), copy(member));
    return out;
  }
  if (isSet(value)) {
    const out = new Set<unknown>();
    remember(out);
    for (const member of value) out.add(copy(member));
    return out;
  }
  const out = (Array.isArray(value) ? new Array<unknown>(value.length) : {}) as Record<string, unknown>;
  remember(out);
  for (const [key, member] of Object.entries(value)) setOwn(out, keyOf(key), copy(member));
  return out;
}

/** `value` with its reserved keys escaped, sharing one memo across the projection. */
export function escaped(value: unknown, copies: Map<object, object>): unknown {
  if (!isWalkable(value)) return value;
  return copies.get(value) ?? copyWalkable(value, escapeKey, (member) => escaped(member, copies), (out) => copies.set(value, out));
}
