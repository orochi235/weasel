import { getOwn } from '@weasel-js/registry';

/** Whether `b` is what a structured clone of `a` could read back as: an object by its own enumerable keys, in order,
 *  an array by its elements and its other own enumerable keys, in order, a `Map` or `Set` by its entries in order, a
 *  `Date` by its time, a buffer by its bytes, a typed array or `DataView` by its buffer and where in it the view sits, a
 *  `RegExp` by its source and flags, a boxed primitive by its value, an `Error` by its name, message, and cause, a
 *  `DOMException` by its name and message, a `Blob` or `File` by its type, name, and bytes, a `FileList` by its files,
 *  an `ImageData` by its size, color space, and bytes, and a `DOMPoint`, `DOMRect`, `DOMQuad`, or `DOMMatrix`, or a
 *  read-only one, by its numbers. An array's hole reads as `undefined`. Each is taken as a clone writes it: by its kind
 *  and not a string tag a class set, so an instance of a class with a tag of its own compares as a plain object, and an
 *  error by the name a clone keeps, any name but a built-in one being `Error`.
 *  Identity is part of the value, as a clone keeps it: each object in `a` matches one object in `b` throughout, so two
 *  references to one object match only two references to one object, and a cycle in both matches itself. Anything
 *  else, such as a `CryptoKey`, whose state cannot be read, equals only itself, as does a value a clone refuses, such
 *  as a detached buffer or a view over one. Never throws: a value that throws when read answers false. */
export async function cloneEqual(a: unknown, b: unknown): Promise<boolean> {
  if (Object.is(a, b)) return true;
  const blobs: [Blob, Blob][] = [];
  if (!walkSafely(a, b, blobs)) return false;
  for (const [x, y] of blobs) {
    if (!(await blobBytesEqual(x, y))) return false;
  }
  return true;
}

/** {@link cloneEqual} without waiting: false where it would have to read a `Blob`'s bytes to tell. */
export function cloneEqualNow(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  const blobs: [Blob, Blob][] = [];
  return walkSafely(a, b, blobs) && blobs.length === 0;
}

/** The walk, false where reading a value throws: a caller compares mid-batch and must not be stopped by one value. */
function walkSafely(a: unknown, b: unknown, blobs: [Blob, Blob][]): boolean {
  try {
    return walk(a, b, { ab: new Map(), ba: new Map() }, blobs);
  } catch {
    return false;
  }
}

/** Which object of `b` each object of `a` has been matched with, and back. */
interface Seen {
  ab: Map<object, object>;
  ba: Map<object, object>;
}

const VIEWS = [
  'Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array',
  'Float16Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array', 'DataView',
];
const PLATFORM = [
  'DOMException', 'FileList', 'ImageData', 'DOMPoint', 'DOMPointReadOnly', 'DOMRect', 'DOMRectReadOnly', 'DOMQuad',
  'DOMMatrix', 'DOMMatrixReadOnly',
];
/** The tags whose kind the walk knows without asking a clone. */
const KNOWN = new Set(
  ['Object', 'Array', 'Date', 'Number', 'String', 'Boolean', 'BigInt', 'RegExp', 'Map', 'Set', 'ArrayBuffer', 'Error',
    'File', 'Blob', ...VIEWS, ...PLATFORM].map((name) => `[object ${name}]`),
);

const tagOf = (value: object): string => Object.prototype.toString.call(value);

/**
 * The tag the platform's own clone of `value` reads back with, asked where a held value's tag is not one the walk
 * knows or differs from the other side's: a string tag is any class's to set and a clone ignores it, so a class with a
 * tag reads back as a plain object and one extending `Error` as an error. Undefined where a clone refuses the value.
 */
function cloneTag(value: object): string | undefined {
  try {
    return tagOf(structuredClone(value));
  } catch {
    return undefined;
  }
}

function walk(a: unknown, b: unknown, seen: Seen, blobs: [Blob, Blob][]): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return Object.is(a, b);
  // A pair already matched is taken as equal; any difference inside it is found where it was first met.
  const matched = seen.ab.get(a);
  if (matched !== undefined || seen.ba.has(b)) return matched === b;
  seen.ab.set(a, b);
  seen.ba.set(b, a);
  // By tag, not prototype: a clone may come back from another realm.
  let tag = tagOf(a);
  const other = tagOf(b);
  if (a !== b && (tag !== other || !KNOWN.has(tag))) {
    // `b` is what a clone read back, so a tag the walk knows is the kind it was written as.
    const kind = cloneTag(a);
    if (kind === undefined || kind !== (KNOWN.has(other) ? other : cloneTag(b))) return false;
    tag = kind;
  }
  // A clone refuses a detached buffer and any view over one: such a value equals only itself.
  if (detachedIn(a, tag) || detachedIn(b, tag)) return a === b;
  const eq = (x: unknown, y: unknown): boolean => walk(x, y, seen, blobs);
  if (Array.isArray(a)) return Array.isArray(b) && listEqual(a, b, eq) && keysEqual(namedKeys(a), b, a, eq);
  switch (tag) {
    case '[object Date]':
    case '[object Number]':
    case '[object String]':
    case '[object Boolean]':
    case '[object BigInt]':
      return a === b || Object.is((a as object).valueOf(), (b as object).valueOf());
    case '[object RegExp]':
      return a === b || String(a) === String(b);
    case '[object Map]':
      return listEqual([...(a as Map<unknown, unknown>)], [...(b as Map<unknown, unknown>)], eq);
    case '[object Set]':
      return listEqual([...(a as Set<unknown>)], [...(b as Set<unknown>)], eq);
    case '[object ArrayBuffer]':
      return a === b || bytesEqual(new Uint8Array(a as ArrayBuffer), new Uint8Array(b as ArrayBuffer));
    case '[object Error]':
      return errorParts(a as Error).every((part, i) => part === errorParts(b as Error)[i])
        && 'cause' in a === 'cause' in b && eq((a as Error).cause, (b as Error).cause);
    case '[object File]':
    case '[object Blob]':
      return a === b || (blobMetaEqual(a as Blob, b as Blob) && blobs.push([a as Blob, b as Blob]) > 0);
    case '[object Object]':
      // A clone reads any object's own enumerable keys back onto a plain one, whatever its prototype was.
      return keysEqual(Object.keys(a), b, a, eq);
  }
  // A clone keeps a view's whole buffer and where in it the view sits.
  if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
    return a.byteOffset === b.byteOffset && a.byteLength === b.byteLength && eq(a.buffer, b.buffer);
  }
  const parts = platformParts(tag, a);
  return parts ? listEqual(parts, platformParts(tag, b)!, eq) : a === b;
}

/** The error names a structured clone keeps; it writes any other as `Error`. */
const CLONED_ERROR_NAMES = new Set([
  'Error', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError',
]);

/** An error's name and message as a clone writes them: a name it does not keep as `Error`, and the message only from
 *  an own data property, else the `''` a clone's prototype answers. */
function errorParts(error: Error): [string, string] {
  const name = String(error.name);
  const own = Object.getOwnPropertyDescriptor(error, 'message');
  return [CLONED_ERROR_NAMES.has(name) ? name : 'Error', own && 'value' in own ? String(own.value) : ''];
}

/** Whether `value`, of kind `tag`, is or sits on a detached buffer. */
function detachedIn(value: object, tag: string): boolean {
  if (tag === '[object ArrayBuffer]') return isDetached(value as ArrayBuffer);
  if (ArrayBuffer.isView(value)) return isDetached(value.buffer as ArrayBuffer);
  if (tag === '[object ImageData]') {
    const data = (value as Partial<ImageData>).data;
    return data !== undefined && ArrayBuffer.isView(data) && isDetached(data.buffer as ArrayBuffer);
  }
  return false;
}

function isDetached(buffer: ArrayBuffer): boolean {
  const flag = (buffer as { detached?: unknown }).detached;
  if (typeof flag === 'boolean') return flag;
  try {
    // A view over a detached buffer cannot be made.
    new Uint8Array(buffer, 0, 0);
    return false;
  } catch {
    return true;
  }
}

/** What a clone keeps of a platform object tagged `tag`, in a fixed order; undefined for one that cannot be read. */
function platformParts(tag: string, value: object): unknown[] | undefined {
  switch (tag) {
    case '[object DOMException]': {
      const { name, message } = value as DOMException;
      return [name, message];
    }
    case '[object FileList]':
      return Array.from(value as FileList);
    case '[object ImageData]': {
      const { width, height, colorSpace, data } = value as ImageData;
      // Its bytes alone, copied: a browser's clone does not keep the buffer they sit in.
      const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice();
      return [width, height, colorSpace, Object.prototype.toString.call(data), bytes];
    }
    case '[object DOMPoint]':
    case '[object DOMPointReadOnly]': {
      const { x, y, z, w } = value as DOMPointReadOnly;
      return [x, y, z, w];
    }
    case '[object DOMRect]':
    case '[object DOMRectReadOnly]': {
      const { x, y, width, height } = value as DOMRectReadOnly;
      return [x, y, width, height];
    }
    case '[object DOMQuad]': {
      const { p1, p2, p3, p4 } = value as DOMQuad;
      return [p1, p2, p3, p4];
    }
    case '[object DOMMatrix]':
    case '[object DOMMatrixReadOnly]': {
      const m = value as DOMMatrixReadOnly;
      return [
        m.is2D,
        ...[m.m11, m.m12, m.m13, m.m14, m.m21, m.m22, m.m23, m.m24],
        ...[m.m31, m.m32, m.m33, m.m34, m.m41, m.m42, m.m43, m.m44],
      ];
    }
  }
  return undefined;
}

/** Whether `b`'s own enumerable keys, less an array's indices, are `keys` in order, each holding what `a` does. */
function keysEqual(keys: string[], b: object, a: object, eq: (x: unknown, y: unknown) => boolean): boolean {
  const other = Array.isArray(b) ? namedKeys(b) : Object.keys(b);
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  if (a === b) return keys.every((k) => {
    const value = getOwn(x, k);
    return eq(value, value);
  });
  return keys.length === other.length && keys.every((k, i) => k === other[i] && eq(getOwn(x, k), getOwn(y, k)));
}

/** An array's own enumerable keys that are not indices, which a clone keeps beside its elements. */
function namedKeys(list: unknown[]): string[] {
  return Object.keys(list).filter((k) => {
    const i = Number(k);
    return !(Number.isInteger(i) && i >= 0 && i < list.length && String(i) === k);
  });
}

function listEqual(a: unknown[], b: unknown[], eq: (x: unknown, y: unknown) => boolean): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const value = a[i];
    if (!eq(value, a === b ? value : b[i])) return false;
  }
  return true;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function blobMetaEqual(a: Blob, b: Blob): boolean {
  if (a.size !== b.size || a.type !== b.type) return false;
  const fa = a as Partial<File>;
  const fb = b as Partial<File>;
  return fa.name === fb.name && fa.lastModified === fb.lastModified;
}

async function blobBytesEqual(a: Blob, b: Blob): Promise<boolean> {
  try {
    const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
    return bytesEqual(new Uint8Array(x), new Uint8Array(y));
  } catch {
    return false;
  }
}
