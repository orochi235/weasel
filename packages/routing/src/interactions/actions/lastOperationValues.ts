/** A last operation's values: one per leaf of its form, by path, and laid back into the params a rerun takes. */
import { prefLeaves, prefValueAt, type PrefGroup } from '@weasel-js/prefs-schema';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

/** One value per leaf of `schema`, by its path: what `read` gives for the path, else the leaf's default. */
export function formValues(schema: PrefGroup, read: (path: string) => unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, leaf] of prefLeaves(schema)) {
    const given = read(path);
    setOwn(out, path, given !== undefined ? given : leaf.default);
  }
  return out;
}

/** The leaves of nested `params`, read by path. */
export const leavesOf = (params: Readonly<Record<string, unknown>>) => (path: string) => prefValueAt(params, path);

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

