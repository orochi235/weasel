/** A store of four layers, and one of a lone layer, for the tests of writes and locks. Test-only: nothing in the package imports it. */
import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { type PrefGroup, type PrefLeaf, PREF_ELSE } from '@weasel-js/prefs-schema';
import type { PrefCacheLayer } from './layers';
import { recordValue } from './stamp';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';
import { number, type Records, WHERE } from './store.notices.fixture';

export const scoped = (extra: object = {}): PrefLeaf => number({ scopes: [{ selector: 'where' }], ...extra });
const split = (by: string) => ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ $by: by, $in, ...(rest.length ? { [PREF_ELSE]: rest[0] } : {}) });
export const where = split('where');
export const mode = split('mode');
export const at = (id: string) => ({ at: { where: id } });

export const NAMES = ['flags', 'project', 'user', 'shipped'] as const;
type Name = (typeof NAMES)[number];
const cacheOf = (records: Records = {}) => createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: Object.entries(records) });

/** A store of four layers, `flags` and `shipped` fixed, `project` able to lock, and `user` the one `writes` names. */
export const make = (schema: PrefGroup, records: Partial<Record<Name, Records>> = {}) => {
  const caches = Object.fromEntries(NAMES.map((name) => [name, cacheOf(records[name])])) as Record<Name, ReturnType<typeof cacheOf>>;
  const layers = NAMES.map((name): PrefCacheLayer => ({ name, cache: caches[name], readOnly: name === 'flags' || name === 'shipped', canLock: name === 'project' || name === 'shipped' }));
  const store = createPrefsStore(schema, { layers, writes: 'user' }, undefined, undefined, 0, undefined, WHERE) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  const entries = () => Object.fromEntries(NAMES.map((name) => [name, caches[name].entries()]));
  /** What each layer holds for the leaf at `path`, less its stamp. */
  const held = (path = 'n') => Object.fromEntries(NAMES.filter((name) => caches[name].has(path)).map((name) => [name, recordValue(caches[name].get(path))]));
  return { store, caches, heard, entries, held };
};
export const alone = (schema: PrefGroup, records: Records = {}, extra: Partial<PrefCacheLayer> = {}) => {
  const cache = cacheOf(records);
  return { cache, store: createPrefsStore(schema, { layers: [{ name: 'user', cache, ...extra }] }, undefined, undefined, 0, undefined, WHERE) as PrefsStore<PrefGroup> };
};
export const told = (path: string, value: unknown) => [{ path, value, origin: 'local' }];
