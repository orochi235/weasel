import { getOwn, setOwn } from '@weasel-js/registry';

// ES2022's lib, which this repo compiles against, has no `Float16Array`; its API is `Float32Array`'s.
const Float16 = (globalThis as unknown as { Float16Array?: typeof Float32Array }).Float16Array;

const numberArrays = {
  i8: Int8Array,
  u8: Uint8Array,
  u8c: Uint8ClampedArray,
  i16: Int16Array,
  u16: Uint16Array,
  i32: Int32Array,
  u32: Uint32Array,
  f32: Float32Array,
  f64: Float64Array,
  ...(Float16 ? { f16: Float16 } : {}),
} as const;

const bigintArrays = { i64: BigInt64Array, u64: BigUint64Array } as const;

/** A typed array's constructor by its JSON tag. `f16` is present on platforms with `Float16Array`. */
export const TYPED_ARRAY_CONSTRUCTORS = { ...numberArrays, ...bigintArrays } as const;

/** The name a typed array's type is written under. */
export type TypedArrayTag = keyof typeof TYPED_ARRAY_CONSTRUCTORS;

/** A typed array of numbers: what a `Path` keeps its commands and coords in. */
export type NumberTypedArray = InstanceType<NonNullable<(typeof numberArrays)[keyof typeof numberArrays]>>;

/** A number JSON cannot write, by the name it is written under instead: `JSON.stringify` writes a non-finite
 *  number as `null` and `-0` as `0`. */
export type NumberName = 'NaN' | 'Infinity' | '-Infinity' | '-0';

/** The name `n` is written under where JSON cannot write it, else `undefined`. */
export const numberName = (n: number): NumberName | undefined =>
  Object.is(n, -0) ? '-0' : Number.isFinite(n) ? undefined : (String(n) as NumberName);

/** The number a {@link NumberName} names, or `undefined` for anything else. */
export const namedNumber = (v: unknown): number | undefined =>
  v === 'NaN' || v === 'Infinity' || v === '-Infinity' || v === '-0' ? Number(v) : undefined;

/** A typed array as JSON holds it, with named non-finite numbers or decimal strings for bigint entries. */
export type TaggedTypedArray =
  | { __ta: keyof typeof numberArrays; data: (number | NumberName)[] }
  | { __ta: keyof typeof bigintArrays; data: string[] };

const written = (n: number): number | NumberName => numberName(n) ?? n;

const TAGS = new Map<string, TypedArrayTag>(
  Object.entries(TYPED_ARRAY_CONSTRUCTORS).map(([tag, ctor]) => [ctor.name, tag as TypedArrayTag]),
);

// By its string tag rather than `instanceof`, which is false for an array made in another realm.
const classOf = (value: unknown): string => Object.prototype.toString.call(value).slice(8, -1);
const isBigIntTag = (tag: string) => tag === 'i64' || tag === 'u64';

/** `value` as a tag and its entries where it is a typed array, else `undefined`. */
export function tagTypedArray(value: unknown): TaggedTypedArray | undefined {
  if (!ArrayBuffer.isView(value)) return undefined;
  const tag = TAGS.get(classOf(value));
  if (tag === undefined) return undefined;
  return isBigIntTag(tag)
    ? { __ta: tag, data: Array.from(value as BigInt64Array | BigUint64Array, String) }
    : { __ta: tag, data: Array.from(value as NumberTypedArray, written) };
}

/** The typed array a `TaggedTypedArray` describes, or `undefined` for anything else. */
export function untagTypedArray(value: unknown): NumberTypedArray | BigInt64Array | BigUint64Array | undefined {
  if (value === null || typeof value !== 'object') return undefined;
  const { __ta: tag, data } = value as Partial<TaggedTypedArray>;
  if (typeof tag !== 'string' || !Array.isArray(data)) return undefined;
  if (tag === 'i64') return bigintArrays.i64.from(data, entryBigInt);
  if (tag === 'u64') return bigintArrays.u64.from(data, entryBigInt);
  return getOwn(numberArrays, tag)?.from(data.map(entryNumber));
}

/** The writer emits at most 20 digits for a 64-bit entry. Invalid entries read as zero. */
const entryBigInt = (value: unknown): bigint =>
  typeof value === 'string' && /^-?\d{1,20}$/.test(value) ? BigInt(value) : 0n;

/** A tagged array's entry as a number: an object, which no writer puts there, is `NaN` rather than coerced, since
 *  coercing one runs whatever `valueOf` and `toString` it holds and throws when neither is a function. */
const entryNumber = (v: unknown): number =>
  namedNumber(v) ?? (v !== null && typeof v === 'object' ? Number.NaN : Number(v));

const isPlain = (value: unknown): value is Record<string, unknown> => classOf(value) === 'Object';

const RAW = '__raw';

/** A value of the writer's caller that its reader would take for something the writer wrote, as written:
 *  the reader takes the wrapper off and reads nothing into what it holds. */
export interface RawWrapper {
  __raw: unknown;
}

/** Whether `value` is a `{ "__raw": … }` wrapper: a plain object with that one own key. */
export function isRawWrapper(value: unknown): value is RawWrapper {
  return isPlain(value) && onlyRawKey(value);
}

const onlyRawKey = (value: object, keys = Object.keys(value)): boolean => keys.length === 1 && keys[0] === RAW;

/** A copy of an array or a plain object, `each` applied to what it holds with its key; anything else as it is. */
function within(value: unknown, each: (v: unknown, key: string) => unknown): unknown {
  if (Array.isArray(value)) return value.map((v, i) => each(v, String(i)));
  if (!isPlain(value)) return value;
  return ownCopy(value, each);
}

/** A plain object of `value`'s own enumerable keys, `each` applied to what each holds. */
function ownCopy(value: object, each: (v: unknown, key: string) => unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    const v = each((value as Record<string, unknown>)[key], key);
    // Assigned, an own `__proto__` as `JSON.parse` makes would set the copy's prototype instead.
    if (key === '__proto__') Object.defineProperty(out, key, { value: v, enumerable: true, writable: true, configurable: true });
    else out[key] = v;
  }
  return out;
}

/**
 * A copy of `value` that `JSON.stringify` writes whole: every typed array in it, at any
 * depth of arrays and objects, becomes a `TaggedTypedArray`. A `Path` goes through it
 * to be saved, and `reviveTypedArrays` reads it back. A plain object `reviveTypedArrays`
 * would take for one of those, or for a `{ "__raw": … }` wrapper, is written inside such a
 * wrapper, which the reader takes off and reads nothing into. Any other object is copied as
 * `JSON.stringify` writes it, as `typedArrayReplacer` sees it: what its `toJSON` answers, or else
 * a plain object of its own keys, so a class instance is tagged and wrapped as a plain one is.
 */
export function tagTypedArrays(value: unknown): unknown {
  return tagAt(jsonOf(value, ''), '', { ancestors: new Set() });
}

/** What `JSON.stringify` hands a replacer for `value` under `key`: its `toJSON`'s answer, called once, else itself. */
function jsonOf(value: unknown, key: string): unknown {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function' && typeof value !== 'bigint')) return value;
  const toJSON = (value as { toJSON?: unknown }).toJSON;
  return typeof toJSON === 'function' ? toJSON.call(value, key) : value;
}

interface TagContext {
  ancestors: Set<object>;
  outputs?: WeakSet<object>;
  alsoWrap?: (key: string, value: object) => boolean;
}

function tagAt(value: unknown, key: string, context: TagContext): unknown {
  const tagged = tagTypedArray(value);
  if (tagged) {
    context.outputs?.add(tagged);
    context.outputs?.add(tagged.data);
    return tagged;
  }
  if (value === null || typeof value !== 'object') return value;
  // As `JSON.stringify` writes it: raw JSON as its text, a boxed primitive as its value.
  if (isRawJSON?.(value)) return value;
  switch (boxedKind(value)) {
    case 'String': return String(value);
    case 'Number': return Number(value);
    case 'Boolean': return Boolean.prototype.valueOf.call(value);
    case 'BigInt': throw new TypeError('Cannot serialize a BigInt');
  }
  if (context.ancestors.has(value)) throw new TypeError('Cannot serialize a circular structure');
  context.ancestors.add(value);
  const child = (raw: unknown, name: string) => tagAt(jsonOf(raw, name), name, context);
  const copy = Array.isArray(value)
    ? Array.from({ length: value.length }, (_, i) => serializable(child(value[i], String(i))) ?? null)
    : copyJSONRecord(value, child);
  context.ancestors.delete(value);
  context.outputs?.add(copy);
  if ((!Array.isArray(copy) && (onlyRawKey(copy) || untagTypedArray(copy) !== undefined)) || context.alsoWrap?.(key, copy)) {
    const wrapper = { [RAW]: copy };
    context.outputs?.add(wrapper);
    return wrapper;
  }
  return copy;
}

// ES2022's lib has no `JSON.isRawJSON`; Node 24 and current browsers do.
const isRawJSON = (JSON as { isRawJSON?: (value: unknown) => boolean }).isRawJSON;

const BOXES = [
  ['String', String, String.prototype.valueOf],
  ['Number', Number, Number.prototype.valueOf],
  ['Boolean', Boolean, Boolean.prototype.valueOf],
  ['BigInt', BigInt, BigInt.prototype.valueOf],
] as const;

/**
 * The primitive type `value` boxes, by the internal slot `JSON.stringify` reads and not its string tag, which any class
 * can set: each `valueOf` throws on an object without its slot. Only an object whose tag or prototype chain names a box
 * is tried, so a plain object costs no throw.
 */
function boxedKind(value: object): (typeof BOXES)[number][0] | undefined {
  const tag = classOf(value);
  for (const [kind, box, valueOf] of BOXES) {
    if (tag !== kind && !(value instanceof box)) continue;
    try {
      (valueOf as (this: unknown) => unknown).call(value);
      return kind;
    } catch {
      // Not a box of this kind, whatever its tag says.
    }
  }
  return undefined;
}

function serializable(value: unknown): unknown {
  return typeof value === 'function' || typeof value === 'symbol' ? undefined : value;
}

function copyJSONRecord(value: object, child: (raw: unknown, name: string) => unknown): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    const next = serializable(child(getOwn(value as Record<string, unknown>, key), key));
    if (next !== undefined) setOwn(copy, key, next);
  }
  return copy;
}

/** A copy of `value` with every `TaggedTypedArray` in it a typed array again, and every
 *  `{ "__raw": … }` wrapper taken off: what `JSON.parse` answered for something
 *  `tagTypedArrays` or `typedArrayReplacer` wrote. */
export function reviveTypedArrays(value: unknown): unknown {
  if (isRawWrapper(value)) return within(value.__raw, (v) => reviveTypedArrays(v));
  return untagTypedArray(value) ?? within(value, (v) => reviveTypedArrays(v));
}

/**
 * A `JSON.stringify` replacer that tags typed arrays, and writes inside a `{ "__raw": … }` wrapper any
 * plain object `reviveTypedArrays` would take for a tagged array or a wrapper, and any object `alsoWrap`
 * names: what a reader with more shapes of its own (an older save's) would misread.
 */
export function typedArrayReplacerWrapping(
  alsoWrap?: (key: string, value: object) => boolean,
): (this: unknown, key: string, value: unknown) => unknown {
  const outputs = new WeakSet<object>();
  return function replace(this: unknown, key: string, value: unknown): unknown {
    if (outputs.has(this as object)) return value;
    return tagAt(value, key, { ancestors: new Set(), outputs, alsoWrap });
  };
}

/** `tagTypedArrays` as a `JSON.stringify` replacer. */
export const typedArrayReplacer: (this: unknown, key: string, value: unknown) => unknown = typedArrayReplacerWrapping();
