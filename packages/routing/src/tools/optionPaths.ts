/** Reading and writing option trees, a value in a group at its dotted path. */
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

/** Whether `tree` holds an own entry at the dotted `path`, and what. */
export function entryAt(tree: Readonly<Record<string, unknown>>, path: string): { value: unknown } | undefined {
  const parts = path.split('.');
  let at: unknown = tree;
  for (const part of parts.slice(0, -1)) at = at !== null && typeof at === 'object' ? getOwn(at as Record<string, unknown>, part) : undefined;
  const last = parts.at(-1)!;
  return at !== null && typeof at === 'object' && Object.hasOwn(at, last) ? { value: (at as Record<string, unknown>)[last] } : undefined;
}

/** Set `value` at the dotted `path` in `tree` itself, making the groups on the way. */
export function putAt(tree: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.');
  let at = tree;
  for (const part of parts.slice(0, -1)) {
    const next = getOwn(at, part);
    const branch: Record<string, unknown> = isPlainObject(next) ? next : {};
    if (branch !== next) setOwn(at, part, branch);
    at = branch;
  }
  setOwn(at, parts.at(-1)!, value);
}

/** `tree` with `value` at the dotted `path`, each group on the way copied. */
export function withValueAt(tree: Readonly<Record<string, unknown>> | undefined, path: string, value: unknown): Record<string, unknown> {
  const dot = path.indexOf('.');
  const out = { ...tree };
  if (dot < 0) {
    setOwn(out, path, value);
    return out;
  }
  const head = path.slice(0, dot);
  const below = getOwn(out, head);
  setOwn(out, head, withValueAt(isPlainObject(below) ? below : undefined, path.slice(dot + 1), value));
  return out;
}

/** `path` under the group at `group`, itself where `group` is the root (`''`). */
export const joinedPath = (group: string, path: string): string => (group ? `${group}.${path}` : path);
