import { getOwn } from '@weasel-js/registry';

/** Whether `b` is what a structured clone of `a` could read back as: an object by its own enumerable keys, in order,
 *  an array by its elements and its other own enumerable keys, in order, a `Map` or `Set` by its entries in order, a
 *  `Date` by its time, a buffer by its bytes, a typed array or `DataView` by its buffer and where in it the view sits, a
 *  `RegExp` by its source and flags, a boxed primitive by its value, an `Error` by its name, message, and cause, a
 *  `DOMException` by its name and message, a `Blob` or `File` by its type, name, and bytes, a `FileList` by its files,
 *  an `ImageData` by its size, color space, and bytes, and a `DOMPoint`, `DOMRect`, `DOMQuad`, or `DOMMatrix`, or a
 *  read-only one, by its numbers. An array's hole reads as `undefined`.
 *  Identity is part of the value, as a clone keeps it: each object in `a` matches one object in `b` throughout, so two
 *  references to one object match only two references to one object, and a cycle in both matches itself. Anything
 *  else, such as a `CryptoKey`, whose state cannot be read, equals only itself. */
export async function cloneEqual(a: unknown, b: unknown): Promise<boolean> {
  if (Object.is(a, b)) return true;
  const blobs: [Blob, Blob][] = [];
  if (!walk(a, b, { ab: new Map(), ba: new Map() }, blobs)) return false;
  for (const [x, y] of blobs) {
    if (!(await blobBytesEqual(x, y))) return false;
  }
  return true;
}

/** {@link cloneEqual} without waiting: false where it would have to read a `Blob`'s bytes to tell. */
export function cloneEqualNow(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  const blobs: [Blob, Blob][] = [];
  return walk(a, b, { ab: new Map(), ba: new Map() }, blobs) && blobs.length === 0;
}

/** Which object of `b` each object of `a` has been matched with, and back. */
interface Seen {
  ab: Map<object, object>;
  ba: Map<object, object>;
}

function walk(a: unknown, b: unknown, seen: Seen, blobs: [Blob, Blob][]): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return Object.is(a, b);
  // A pair already matched is taken as equal; any difference inside it is found where it was first met.
  const matched = seen.ab.get(a);
  if (matched !== undefined || seen.ba.has(b)) return matched === b;
  seen.ab.set(a, b);
  seen.ba.set(b, a);
  // By tag, not prototype: a clone may come back from another realm.
  const tag = Object.prototype.toString.call(a);
  if (a !== b && tag !== Object.prototype.toString.call(b)) return false;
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
    case '[object Error]': {
      const x = a as Error;
      const y = b as Error;
      return x.name === y.name && x.message === y.message && 'cause' in x === 'cause' in y && eq(x.cause, y.cause);
    }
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
