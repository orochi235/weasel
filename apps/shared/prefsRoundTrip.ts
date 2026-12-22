import { prefLeaves, type PrefEnum, type PrefGroup, type PrefLeaf, type PrefNumber, type PrefsStore } from '@weasel-js/prefs';
import { deepEqual, getOwn, hasOwnKey, setOwn } from '@weasel-js/registry';
import { createMemoryAdapter, type SyncStorageAdapter } from '@weasel-js/storage';

/** A value `leaf` holds that is not its default, for the kinds the apps' prefs use. Throws on any other kind, so a
 *  leaf of a new kind fails the round trip until it has one. */
export function otherPrefValue(leaf: PrefLeaf): unknown {
  const none = (): never => {
    throw new Error(`no other value for the ${leaf.kind} pref ${leaf.name}`);
  };
  switch (leaf.kind) {
    case 'boolean':
      return !leaf.default;
    case 'enum':
      return ((leaf as PrefEnum).options.find((o) => o.value !== leaf.default) ?? none()).value;
    case 'number': {
      const { min, max, default: d } = leaf as PrefNumber & { default: number };
      if (max !== undefined && max !== d) return max;
      if (min !== undefined && min !== d) return min;
      if (max === undefined) return d + 1;
      return min === undefined ? d - 1 : none();
    }
    case 'string':
      return `${String(leaf.default)}-other`;
    case 'color':
      return leaf.default === '#123456' ? '#654321' : '#123456';
    case 'paint':
      return { kind: 'solid', color: '#123456ff' };
    default:
      return none();
  }
}

/**
 * Sets every leaf of `schema` to a value not its default in a store `open` makes, waits for it to reach storage,
 * and reads each back from a second store opened over the same records. Returns what was set and what was read,
 * by path, for a test to compare. Supply samples for leaves whose schema cannot provide an alternate value.
 */
export async function prefsRoundTrip<S extends PrefGroup>(
  schema: S,
  open: (storage: SyncStorageAdapter) => PrefsStore<S>,
  samples: Readonly<Record<string, unknown>> = {},
): Promise<{ sent: Record<string, unknown>; read: Record<string, unknown> }> {
  const leaves = prefLeaves(schema);
  for (const path of Object.keys(samples)) {
    const leaf = leaves.get(path);
    if (!leaf) throw new Error(`no pref leaf for sample ${path}`);
    if (deepEqual(getOwn(samples, path), leaf.default)) throw new Error(`sample for ${path} equals its default`);
  }
  const backing = new Map<string, unknown>();
  const sent: Record<string, unknown> = {};
  const store = open(createMemoryAdapter(backing));
  try {
    for (const [path, leaf] of leaves) {
      const value = hasOwnKey(samples, path) ? getOwn(samples, path) : otherPrefValue(leaf);
      setOwn(sent, path, value);
      store.set(path as never, value as never);
    }
    if (!(await store.flush())) throw new Error('the prefs did not reach storage');
  } finally {
    await store.close();
  }
  const again = open(createMemoryAdapter(backing));
  try {
    const read = Object.fromEntries(Object.keys(sent).map((path) => [path, again.get(path as never)]));
    return { sent, read };
  } finally {
    await again.close();
  }
}
