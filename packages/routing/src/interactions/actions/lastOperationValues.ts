/** A last operation's values: one per leaf of its form, by path, and laid back into the params a rerun takes. */
import { prefLeaves, prefValueOrDefault, type PrefGroup } from '@weasel-js/prefs-schema';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

const MISSING = Symbol('missing parameter');

/** One value per leaf of `schema`, by its path: what `read` gives for the path, else the leaf's default. */
export function formValues(schema: PrefGroup, read: (path: string) => unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, leaf] of prefLeaves(schema)) {
    const given = read(path);
    setOwn(out, path, given === MISSING ? leaf.default : prefValueOrDefault(leaf, given));
  }
  return out;
}

/** The leaves of nested `params`, read by path. */
export const formValueAt = (params: Readonly<Record<string, unknown>>, path: string): unknown =>
  Object.hasOwn(params, path) ? getOwn(params, path) : MISSING;

export const leavesOf = (params: Readonly<Record<string, unknown>>) => (path: string): unknown => {
  let value: unknown = params;
  for (const key of path.split('.')) {
    if (value === null || typeof value !== 'object') return MISSING;
    value = formValueAt(value as Record<string, unknown>, key);
  }
  return value;
};

/** `params` with each of `values`, keyed by leaf path, set at its path, copying the groups on the way. */
export function withValues(params: Readonly<Record<string, unknown>> | undefined, values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out = { ...params };
  for (const [path, value] of Object.entries(values)) {
    const parts = path.split('.');
    let cursor = out;
    for (const part of parts.slice(0, -1)) {
      const branch = getOwn(cursor, part);
      const copy: Record<string, unknown> = isPlainObject(branch) ? { ...branch } : {};
      setOwn(cursor, part, copy);
      cursor = copy;
    }
    setOwn(cursor, parts.at(-1)!, value);
  }
  return out;
}

