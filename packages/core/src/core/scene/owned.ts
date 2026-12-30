/** The scene's claim on the poses and data handed to it. */
import { getOwn, isDev } from '@weasel-js/registry';

const DEV = isDev();

/**
 * Marks `value` as the scene's from here on: a pose or a `data` payload an edit
 * stores. The scene and its history keep the value by reference, so nothing may
 * write into it afterward; a new value goes in through another edit.
 *
 * In development this deep-freezes the value's plain objects and arrays, so a
 * stray write throws where it happens instead of slipping past history and
 * notifications. Class instances and typed arrays are left as they are: a class
 * may mutate itself by design, and a typed array with elements cannot be frozen.
 * A production build does nothing here.
 */
export function own<T>(value: T): T {
  if (DEV) freezePlain(value);
  return value;
}

/**
 * A copy of an owned value for a snapshot: its plain objects, arrays and typed
 * arrays copied, so the snapshot is the caller's to edit and nothing written to
 * the scene's values afterward reaches it. Class instances are shared. A value
 * reached twice, a cycle included, is copied once, so the copy has the shape of
 * the original.
 */
export function detach<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value;
  return detachIn(value, new Map()) as T;
}

function detachIn(value: unknown, copies: Map<object, unknown>): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const known = copies.get(value);
  if (known !== undefined) return known;
  if (ArrayBuffer.isView(value)) {
    const copy = value instanceof DataView
      ? new DataView(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength))
      : (value as unknown as Uint8Array).slice();
    copies.set(value, copy);
    return copy;
  }
  if (Array.isArray(value)) {
    const out: unknown[] = new Array(value.length);
    copies.set(value, out);
    for (let i = 0; i < value.length; i++) out[i] = detachIn(value[i], copies);
    return out;
  }
  if (!isPlain(value)) return value;
  const out: Record<string, unknown> = Object.getPrototypeOf(value) === null ? Object.create(null) as Record<string, unknown> : {};
  copies.set(value, out);
  for (const k of Object.keys(value)) {
    const v = detachIn((value as Record<string, unknown>)[k], copies);
    // Defined, so an own `__proto__` stays a key rather than setting the prototype.
    if (k === '__proto__') Object.defineProperty(out, k, { value: v, enumerable: true, writable: true, configurable: true });
    else out[k] = v;
  }
  for (const key of Object.getOwnPropertySymbols(value)) {
    if (!Object.prototype.propertyIsEnumerable.call(value, key)) continue;
    const copy = detachIn(getOwn(value as Record<PropertyKey, unknown>, key), copies);
    Object.defineProperty(out, key, { value: copy, enumerable: true, writable: true, configurable: true });
  }
  return out;
}

function isPlain(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Values whose whole subtree this module has frozen. `Object.isFrozen` is not enough to stop at: a caller's
 *  `Object.freeze` is shallow. */
const frozenDeep = new WeakSet<object>();

function freezePlain(value: unknown): void {
  if (typeof value !== 'object' || value === null || frozenDeep.has(value)) return;
  const array = Array.isArray(value);
  if (!array && !isPlain(value)) return;
  frozenDeep.add(value);
  Object.freeze(value);
  if (array) {
    for (const item of value) freezePlain(item);
    return;
  }
  for (const key of Object.keys(value)) freezePlain((value as Record<string, unknown>)[key]);
  const record = value as Record<PropertyKey, unknown>;
  for (const key of Object.getOwnPropertySymbols(value)) {
    if (Object.prototype.propertyIsEnumerable.call(value, key)) freezePlain(getOwn(record, key));
  }
}

const sharedSnapshots = new WeakMap<object, { whole: () => unknown; node: (id: string) => unknown }>();

/** Pairs a scene's `toJSON` with the snapshot {@link sharedJSON} reads in its place, and the one node of it
 *  {@link sharedNodeJSON} reads. */
export function registerSharedJSON(toJSON: () => unknown, read: () => unknown, node: (id: string) => unknown): void {
  sharedSnapshots.set(toJSON, { whole: read, node });
}

/**
 * `scene.toJSON()` with the scene's own pose and `data` values in place of
 * copies, for kit code that diffs snapshots by identity each frame and never
 * writes to them. A scene whose `toJSON` is not the kit's falls back to it.
 */
export function sharedJSON<S extends { toJSON(): unknown }>(scene: S): ReturnType<S['toJSON']> {
  const read = sharedSnapshots.get(scene.toJSON);
  return (read ? read.whole() : scene.toJSON()) as ReturnType<S['toJSON']>;
}

/** One node of {@link sharedJSON}'s snapshot, `undefined` for an id the scene does not hold, or null for a scene
 *  whose `toJSON` is not the kit's, which cannot answer one node alone. */
export function sharedNodeJSON(scene: { toJSON(): unknown }, id: string): unknown {
  const read = sharedSnapshots.get(scene.toJSON);
  return read ? read.node(id) : null;
}
