/**
 * Turn any value into plain data a panel can display. A node's `data` is the
 * app's own type, so nothing here assumes it is JSON-safe.
 *
 * A string, a finite number, a boolean, null and undefined arrive as themselves. A function, an odd number, a bigint,
 * a symbol, a date, a map, a set and a typed array arrive as an object whose `$type` names it ({@link SerializedTag}).
 * Any other object arrives with its own keys, and `$class` names its class or built-in kind: an `Error` adds its
 * `name` and `message`, a `RegExp` its `source` and `flags`, a buffer or `DataView` its `byteLength`, a boxed primitive
 * its `value`, a `URLSearchParams`, `Headers`, or `FormData` its `entries`, and a `URL`, `Blob`, `File`, `DOMRect`,
 * `DOMPoint`, `DOMQuad`, or `DOMMatrix` the fields its accessors read. A plain object's own
 * keys that start with `$` arrive with one more `$` in front ({@link escapeKey}), so the only unescaped `$` keys
 * are the serializer's own: `$type`, `$class` (an instance's class), `$symbols` (its enumerable symbol keys, as
 * `[symbol, value]` pairs) and `$more` (how many keys were cut, symbols included).
 */
import { codePointFloor, getOwn, setOwn } from '@weasel-js/registry';
import {
  builtinState, collectionOf, Entries, isOrdinary, tagOf, Threw, timeOf, typedArrayOf, type BuiltinState,
} from './builtins';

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
  /** An array, map, set, or object met once the whole call had written as many values as it may. */
  | { $type: 'cut' }
  /** The entries of an array, map, set or other collection past the item limit. `count` is absent when only reading
   *  them all would tell. */
  | { $type: 'more'; count?: number }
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
  /** Strings longer than this many UTF-16 units are cut, ending in `…`, never inside a surrogate pair. Object keys,
   *  class and function names, symbol descriptions, and a bigint's digits count as strings. Keys that read the same
   *  once cut are told apart by a number: `long…`, `long… (2)`. A key short enough to stay whole keeps its own name. */
  chars?: number;
  /** Values the whole call writes before each further array, map, set, or object is written as a `cut` tag, 10,000 by
   *  default: what bounds an object the value refers to many times over, which is written out each time. */
  values?: number;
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

function read(obj: object, key: PropertyKey): unknown {
  try {
    return getOwn(obj as Record<PropertyKey, unknown>, key);
  } catch (error) {
    return new Threw(error);
  }
}

/** `value` as text, whatever it is: `String(value)`, or `unprintable` when even that throws. */
export function describeUnknown(value: unknown): string {
  try {
    return String(value);
  } catch {
    return 'unprintable';
  }
}

const symbolKeysOf = (obj: object): symbol[] =>
  Object.getOwnPropertySymbols(obj).filter((key) => Object.prototype.propertyIsEnumerable.call(obj, key));

const tagged = (tag: SerializedTag): SerializedValue => tag as SerializedValue;

/** A function's or class's name, or null for none: a class's static `name` can be anything, a throwing getter included. */
function nameOf(fn: unknown): string | null {
  try {
    const name = (fn as { name?: unknown } | undefined)?.name;
    return typeof name === 'string' && name ? name : null;
  } catch {
    return null;
  }
}

/** The name `$class` gives `obj`: its constructor's, or failing that its built-in tag; none for a plain object. */
function classOf(obj: object, tag: string): string | null {
  const proto = Object.getPrototypeOf(obj) as object | null;
  if (proto !== null && proto !== Object.prototype) {
    const name = nameOf(proto.constructor);
    if (name && name !== 'Object') return name;
  }
  return tag === 'Object' ? null : tag;
}

/** One {@link serialize} call: the limits it holds to, and the objects it is inside. */
class Writer {
  private readonly depth: number;
  private readonly items: number;
  private readonly chars: number;
  private readonly values: number;
  private written = 0;
  private readonly open = new Set<object>();

  constructor(limits: SerializeLimits) {
    this.depth = limits.depth ?? 6;
    this.items = limits.items ?? 100;
    this.chars = limits.chars ?? 1000;
    this.values = limits.values ?? 10_000;
  }

  walk(v: unknown, level: number): SerializedValue {
    const spent = this.written++ >= this.values;
    switch (typeof v) {
      case 'string': return this.clip(v);
      case 'number':
        return Number.isFinite(v) ? v : tagged({ $type: 'number', value: String(v) as 'NaN' | 'Infinity' | '-Infinity' });
      case 'boolean': return v;
      case 'undefined': return undefined;
      case 'bigint': return tagged({ $type: 'bigint', value: this.clip(v.toString()) });
      case 'symbol': return tagged({ $type: 'symbol', value: `Symbol(${this.clip(v.description ?? '')})` });
      case 'function': return tagged({ $type: 'function', name: this.clip(nameOf(v) ?? 'anonymous') });
    }
    if (v === null) return null;
    if (v instanceof Threw) return tagged({ $type: 'threw', value: this.clip(describeUnknown(v.error)) });
    const obj = v as object;
    if (this.open.has(obj)) return tagged({ $type: 'cycle' });
    if (level >= this.depth) return tagged({ $type: 'depth' });
    const typed = typedArrayOf(obj);
    if (typed) return tagged({ $type: typed.kind, length: typed.length });
    if (obj instanceof Entries) return spent ? tagged({ $type: 'cut' }) : this.list(obj, level);
    const ordinary = isOrdinary(obj);
    const time = ordinary ? undefined : timeOf(obj);
    if (time !== undefined) {
      return tagged({ $type: 'Date', value: Number.isNaN(time) ? 'Invalid Date' : new Date(time).toISOString() });
    }
    if (spent) return tagged({ $type: 'cut' });
    this.open.add(obj);
    try {
      if (Array.isArray(obj)) return this.array(obj, level);
      const collection = ordinary ? null : collectionOf(obj);
      if (collection) {
        const { kind, entries } = collection;
        return tagged({ $type: kind, size: entries.size, entries: this.list(entries, level) });
      }
      return this.object(obj, level, ordinary);
    } finally {
      this.open.delete(obj);
    }
  }

  private clip(s: string): string {
    return s.length > this.chars ? `${s.slice(0, codePointFloor(s, this.chars))}…` : s;
  }

  /** The name each of an object's own `keys` takes beside those `out` has: its own, escaped, when it fits the limit
   *  and is free. Any other is clipped and numbered past every name taken, and past every key that fits. */
  private namer(out: { [key: string]: SerializedValue }, keys: readonly string[]): (key: string) => string {
    let whole: Set<string> | undefined;
    return (key) => {
      const clipped = this.clip(key);
      const own = escapeKey(clipped);
      if (clipped === key && !Object.hasOwn(out, own)) return own;
      whole ??= new Set(keys.filter((k) => k.length <= this.chars).map(escapeKey));
      let free = own;
      for (let n = 2; Object.hasOwn(out, free) || whole.has(free); n++) free = escapeKey(`${clipped} (${n})`);
      return free;
    };
  }

  private array(obj: readonly unknown[], level: number): SerializedValue[] {
    const out = Array.from({ length: Math.min(obj.length, this.items) }, (_, i) => this.walk(read(obj, String(i)), level + 1));
    if (obj.length > this.items) out.push(tagged({ $type: 'more', count: obj.length - this.items }));
    return out;
  }

  private list({ iterator, paired, size }: Entries, level: number): SerializedValue[] {
    const out: SerializedValue[] = [];
    while (out.length < this.items) {
      const step = iterator.next();
      if (step.done) return out;
      if (!paired) {
        out.push(this.walk(step.value, level + 1));
        continue;
      }
      this.written++;
      if (level + 1 >= this.depth) out.push(tagged({ $type: 'depth' }));
      else {
        const [key, value] = step.value as [unknown, unknown];
        out.push([this.walk(key, level + 2), this.walk(value, level + 2)]);
      }
    }
    // Only a collection of unknown size has to be read past the limit to tell whether it holds more.
    if (size === undefined) {
      if (!iterator.next().done) out.push(tagged({ $type: 'more' }));
    } else if (size > this.items) out.push(tagged({ $type: 'more', count: size - this.items }));
    return out;
  }

  private object(obj: object, level: number, ordinary: boolean): SerializedValue {
    const tag = tagOf(obj);
    const out: { [key: string]: SerializedValue } = {};
    const name = classOf(obj, tag);
    if (name) out.$class = this.clip(name);
    const { props = [], held }: BuiltinState = ordinary ? {} : builtinState(obj, tag);
    for (const [key, value] of held ? [...props, held] : props) setOwn(out, key, this.walk(value, level + 1));
    // A boxed string's characters are own keys, listed first.
    const keys = Object.keys(obj).slice(typeof held?.[1] === 'string' ? held[1].length : 0);
    const shown = keys.slice(0, this.items);
    const nameOfKey = this.namer(out, shown);
    for (const key of shown) {
      const repeats = props.some(([prop]) => prop === key);
      setOwn(out, repeats ? key : nameOfKey(key), this.walk(read(obj, key), level + 1));
    }
    const symbols = symbolKeysOf(obj);
    const kept = symbols.slice(0, Math.max(0, this.items - keys.length));
    if (kept.length > 0) {
      const pairs = kept.map((key) => [key, read(obj, key)]);
      out.$symbols = this.list(new Entries(pairs.values(), true, pairs.length), level);
    }
    const count = keys.length + symbols.length;
    if (count > this.items) out.$more = count - this.items;
    return out;
  }
}

/** `value` as plain data: anything JSON cannot say tagged, cycles marked, and every size capped. */
export function serialize(value: unknown, limits: SerializeLimits = {}): SerializedValue {
  return new Writer(limits).walk(value, 0);
}
