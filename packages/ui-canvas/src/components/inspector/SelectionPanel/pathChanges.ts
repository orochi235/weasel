// The paths a write changed in a node's roots, and putting a value back at one of them.

import { isPlainObject } from '@weasel-js/registry';

/** What a path holds where its container has no such key. */
export const ABSENT: unique symbol = Symbol('absent');

/** A path into a node's roots: the root (`pose`, `data`, a declared field), then the keys under it. */
export type RootPath = readonly string[];

/** A node's roots by name. */
export type Roots = Readonly<Record<string, unknown>>;

type Container = Record<string, unknown> | unknown[];

const isContainer = (value: unknown): value is Container => Array.isArray(value) || isPlainObject(value);

const own = (container: Container, key: string): unknown =>
  Object.hasOwn(container, key) ? (container as Record<string, unknown>)[key] : ABSENT;

/** What `roots` holds at `path`, or {@link ABSENT} where a key on the way is missing or not inside a container. */
export function valueAt(roots: Roots, path: RootPath): unknown {
  let at: unknown = Object.hasOwn(roots, path[0]!) ? roots[path[0]!] : ABSENT;
  for (let i = 1; i < path.length; i++) {
    if (!isContainer(at)) return ABSENT;
    at = own(at, path[i]!);
  }
  return at;
}

/** Whether `path`'s container is still one in `roots`, so a value can be put back into it. A root always is. */
export function hasContainer(roots: Roots, path: RootPath): boolean {
  return path.length === 1 || isContainer(valueAt(roots, path.slice(0, -1)));
}

/** Every path whose value differs between `was` and `now`, as deep as both sides hold containers of one shape:
 *  plain objects, or arrays of one length. Below that a path is changed as a whole. */
export function changedPaths(was: Roots, now: Roots): RootPath[] {
  const out: RootPath[] = [];
  const walk = (a: unknown, b: unknown, path: RootPath): void => {
    if (Object.is(a, b)) return;
    const alike = isContainer(a) && isContainer(b) && Array.isArray(a) === Array.isArray(b)
      && (!Array.isArray(a) || a.length === (b as unknown[]).length);
    if (!alike) {
      out.push(path);
      return;
    }
    for (const key of new Set([...Object.keys(a), ...Object.keys(b as Container)])) {
      walk(own(a, key), own(b as Container, key), [...path, key]);
    }
  };
  for (const root of new Set([...Object.keys(was), ...Object.keys(now)])) {
    walk(valueAt(was, [root]), valueAt(now, [root]), [root]);
  }
  return out;
}

/** `root` with `value` at `keys`, each container on the way copied (one missing is made); {@link ABSENT} removes
 *  the key. */
export function putAt(root: unknown, keys: readonly string[], value: unknown): unknown {
  if (keys.length === 0) return value;
  const [key, ...rest] = keys as [string, ...string[]];
  const from: Container = isContainer(root) ? root : {};
  const copy = (Array.isArray(from) ? from.slice() : { ...from }) as Record<string, unknown>;
  const next = putAt(own(from, key), rest, value);
  if (next === ABSENT) delete copy[key];
  else Object.defineProperty(copy, key, { value: next, writable: true, enumerable: true, configurable: true });
  return copy;
}

/** Whether `outer` is `inner` or a path above it. */
export const covers = (outer: RootPath, inner: RootPath): boolean =>
  outer.length <= inner.length && outer.every((key, i) => key === inner[i]);
