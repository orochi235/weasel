/**
 * Turn any value into plain data a panel can display. A node's `data` is the
 * app's own type, so nothing here assumes it is JSON-safe.
 *
 * A string, a finite number, a boolean, null and undefined arrive as themselves. A function, an odd number, a bigint,
 * a symbol, a date, a map, a set and a typed array arrive as an object whose `$type` names it ({@link SerializedTag}).
 * Any other object arrives with its own keys, and `$class` names its class or built-in kind: an `Error` adds its
 * `name` and `message`, a `RegExp` its `source` and `flags`, a buffer or `DataView` its `byteLength`. A plain object's own
 * keys that start with `$` arrive with one more `$` in front ({@link escapeKey}), so the only unescaped `$` keys
 * are the serializer's own: `$type`, `$class` (an instance's class) and `$more` (how many keys were cut).
 */
import { codePointFloor, getOwn, setOwn } from '@weasel-js/registry';

/** What {@link serialize} produces: JSON-safe apart from `undefined`, which structured clone carries. */
export type SerializedValue =
  | string | number | boolean | null | undefined
  | SerializedValue[]
  | { [key: string]: SerializedValue };

/** A value {@link serialize} writes as an object tagged with what it was. */
export type SerializedTag =
  | { $type: 'number'; value: 'NaN' | 'Infinity' | '-Infinity' }
  | { $type: 'bigint'; value: string }
  | { $type: 'symbol'; value: string }
  | { $type: 'function'; name: string }
  /** A reference to an object that contains it. */
  | { $type: 'cycle' }
  /** A getter that threw, with what it threw. */
  | { $type: 'threw'; value: string }
  /** Nesting past the depth limit. */
  | { $type: 'depth' }
  /** The entries of an array, map or set past the item limit. */
  | { $type: 'more'; count: number }
  | { $type: 'Date'; value: string }
  | { $type: 'Map' | 'Set'; size: number; entries: SerializedValue[] }
  /** A typed array, by its constructor's name. */
  | { $type: string; length: number };

/** How much of a value {@link serialize} writes out. */
export interface SerializeLimits {
  /** Nesting below this depth is written as a `depth` tag. */
  depth?: number;
  /** Array, map, set and object entries past this many are cut, with a note of how many. */
  items?: number;
  /** Strings longer than this many UTF-16 units are cut, ending in `…`, never inside a surrogate pair. */
  chars?: number;
}

/** A plain object's own key as {@link serialize} writes it: one more `$` in front of a key that starts with `$`. */
export const escapeKey = (key: string): string => (key.startsWith('$') ? `$${key}` : key);

/** The object key {@link escapeKey} wrote `key` from, or null for one of the serializer's own keys. */
export function unescapeKey(key: string): string | null {
  if (key.startsWith('$$')) return key.slice(1);
  return key.startsWith('$') ? null : key;
}

/** A serialized number as a number: itself, or the non-finite number a `number` tag names; NaN for anything else. */
export function serializedNumber(value: SerializedValue): number {
  if (typeof value === 'number') return value;
  const tag = typeof value === 'object' && value !== null && !Array.isArray(value) ? value : null;
  return tag?.$type === 'number' && typeof tag.value === 'string' ? Number(tag.value) : Number.NaN;
}

/** What a getter threw, as the value it stands for: an app's `data` may compute a field that is not ready yet. */
class Threw {
  constructor(readonly error: unknown) {}
}

function read(obj: object, key: string): unknown {
  try {
    return getOwn(obj as Record<string, unknown>, key);
  } catch (error) {
    return new Threw(error);
  }
}

/** What `error` was, as text: `String(error)`, or `unprintable` when even that throws. */
export function describeThrown(error: unknown): string {
  try {
    return String(error);
  } catch {
    return 'unprintable';
  }
}

const tagOf = (value: object): string => Object.prototype.toString.call(value).slice(8, -1);

function isTyped(value: object): value is ArrayBufferView {
  return ArrayBuffer.isView(value) && tagOf(value) !== 'DataView';
}

/** `obj`'s time if it is a real date, from any realm, whatever its `toStringTag`; otherwise null. */
function timeOf(obj: object): number | null {
  try {
    return Date.prototype.getTime.call(obj);
  } catch {
    return null;
  }
}

const tagged = (tag: SerializedTag): SerializedValue => tag as SerializedValue;

type Getter = (this: object) => unknown;
const sizeGetter = (proto: object): Getter => Object.getOwnPropertyDescriptor(proto, 'size')!.get as Getter;
const MAP_SIZE = sizeGetter(Map.prototype);
const SET_SIZE = sizeGetter(Set.prototype);

/** Whether `obj` holds the internal slot `get` reads: a real map or set, from any realm, whatever its `toStringTag`. */
function hasSlot(get: Getter, obj: object): boolean {
  try {
    get.call(obj);
    return true;
  } catch {
    return false;
  }
}

/** The name `$class` gives `obj`: its constructor's, or failing that its built-in tag; none for a plain object. */
function classOf(obj: object, tag: string): string | null {
  const proto = Object.getPrototypeOf(obj) as object | null;
  if (proto !== null && proto !== Object.prototype) {
    const name = (proto.constructor as { name?: unknown } | undefined)?.name;
    if (typeof name === 'string' && name && name !== 'Object') return name;
  }
  return tag === 'Object' ? null : tag;
}

/** What a built-in holds outside its own keys, which is what tells one apart from another. */
function builtinFields(obj: object, tag: string): [string, unknown][] {
  const at = (key: 'name' | 'message' | 'source' | 'flags' | 'byteLength' | 'href'): unknown => {
    try {
      return (obj as Partial<Record<typeof key, unknown>>)[key];
    } catch (error) {
      return new Threw(error);
    }
  };
  if (obj instanceof Error || tag === 'Error') return [['name', at('name')], ['message', at('message')]];
  switch (tag) {
    case 'URL': return [['href', at('href')]];
    case 'RegExp': return [['source', at('source')], ['flags', at('flags')]];
    case 'ArrayBuffer':
    case 'SharedArrayBuffer':
    case 'DataView': return [['byteLength', at('byteLength')]];
    default: return [];
  }
}

/** `value` as plain data: anything JSON cannot say tagged, cycles marked, and every size capped. */
export function serialize(value: unknown, limits: SerializeLimits = {}): SerializedValue {
  const depth = limits.depth ?? 6;
  const items = limits.items ?? 100;
  const chars = limits.chars ?? 1000;
  const open = new Set<object>();

  const more = (count: number): SerializedValue => tagged({ $type: 'more', count: count - items });
  const clip = (s: string): string => (s.length > chars ? `${s.slice(0, codePointFloor(s, chars))}…` : s);

  const walk = (v: unknown, level: number): SerializedValue => {
    switch (typeof v) {
      case 'string': return clip(v);
      case 'number':
        return Number.isFinite(v) ? v : tagged({ $type: 'number', value: String(v) as 'NaN' | 'Infinity' | '-Infinity' });
      case 'boolean': return v;
      case 'undefined': return undefined;
      case 'bigint': return tagged({ $type: 'bigint', value: v.toString() });
      case 'symbol': return tagged({ $type: 'symbol', value: v.toString() });
      case 'function': return tagged({ $type: 'function', name: v.name || 'anonymous' });
    }
    if (v === null) return null;
    if (v instanceof Threw) return tagged({ $type: 'threw', value: clip(describeThrown(v.error)) });
    const obj = v as object;
    if (open.has(obj)) return tagged({ $type: 'cycle' });
    if (level >= depth) return tagged({ $type: 'depth' });
    if (isTyped(obj)) return tagged({ $type: tagOf(obj), length: (obj as unknown as { length: number }).length });
    const time = timeOf(obj);
    if (time !== null) {
      return tagged({ $type: 'Date', value: Number.isNaN(time) ? 'Invalid Date' : new Date(time).toISOString() });
    }
    open.add(obj);
    try {
      if (Array.isArray(obj)) {
        const out = Array.from({ length: Math.min(obj.length, items) }, (_, i) => walk(read(obj, String(i)), level + 1));
        if (obj.length > items) out.push(more(obj.length));
        return out;
      }
      const kind = hasSlot(MAP_SIZE, obj) ? 'Map' : hasSlot(SET_SIZE, obj) ? 'Set' : null;
      if (kind) {
        const size = (kind === 'Map' ? MAP_SIZE : SET_SIZE).call(obj) as number;
        const iter: Iterator<unknown> = kind === 'Map'
          ? Map.prototype.entries.call(obj as Map<unknown, unknown>)
          : Set.prototype.values.call(obj as Set<unknown>);
        const entries: SerializedValue[] = [];
        for (let step = iter.next(); !step.done && entries.length < items; step = iter.next()) {
          if (kind === 'Map') {
            const [key, value] = step.value as [unknown, unknown];
            entries.push(level + 1 >= depth
              ? tagged({ $type: 'depth' })
              : [walk(key, level + 2), walk(value, level + 2)]);
          } else entries.push(walk(step.value, level + 1));
        }
        if (size > items) entries.push(more(size));
        return tagged({ $type: kind, size, entries });
      }
      const tag = tagOf(obj);
      const out: { [key: string]: SerializedValue } = {};
      const name = classOf(obj, tag);
      if (name) out.$class = name;
      for (const [key, field] of builtinFields(obj, tag)) setOwn(out, key, walk(field, level + 1));
      const keys = Object.keys(obj);
      for (const key of keys.slice(0, items)) setOwn(out, escapeKey(key), walk(read(obj, key), level + 1));
      if (keys.length > items) out.$more = keys.length - items;
      return out;
    } finally {
      open.delete(obj);
    }
  };

  return walk(value, 0);
}
