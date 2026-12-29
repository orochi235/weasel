import { isPlainObject } from '@weasel-js/core';
import { getOwn, setOwn } from '@weasel-js/registry';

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

/** The path of the original `v` stands for, or undefined where it carries no origin. */
export function markOf(v: object): readonly string[] | undefined {
  const mark = markValue(v);
  const path = isPlainObject(mark) ? getOwn(mark, 'omitted') : mark;
  return isPath(path) ? path : undefined;
}

/** Whether `v` stands for a list entry none of which was sent. */
export const isOmissionMark = (v: unknown): boolean =>
  isPlainObject(v) && Object.keys(v).length === 1 && isPlainObject(markValue(v)) && markOf(v) !== undefined;

/** Whether `value` holds a mark or an escaped key anywhere. */
export function holdsReservedKey(value: unknown, seen = new Set<object>()): boolean {
  if (!isBranch(value) || seen.has(value)) return false;
  seen.add(value);
  return Object.keys(value).some((key) => RESERVED.test(key)) || Object.values(value).some((member) => holdsReservedKey(member, seen));
}

/** `value` with its own reserved keys escaped; itself where it has none. */
export function escaped(value: unknown, copies: Map<object, object>): unknown {
  if (!holdsReservedKey(value)) return value;
  const copy = (v: unknown): unknown => {
    if (!isBranch(v)) return v;
    const held = copies.get(v);
    if (held) return held;
    const out = Array.isArray(v) ? new Array<unknown>(v.length) : {};
    copies.set(v, out);
    for (const [key, member] of Object.entries(v)) setOwn(out as Record<string, unknown>, escapeKey(key), copy(member));
    return out;
  };
  return copy(value);
}
