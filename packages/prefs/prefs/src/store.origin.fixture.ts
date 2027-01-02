/** Small schemas whose options follow parents, for the tests of `origin`, `reset`, and `cascade`. Test-only. */
import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { type PrefGroup, type PrefLeaf, type PrefLineage, type PrefParentOf, PREF_ELSE } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';

const byLastSlash: PrefParentOf = (id) => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined);
const WHERE: PrefLineage = { where: byLastSlash };
export const at = (where: string) => ({ at: { where } });
export const SHARED = at(PREF_ELSE);

export const numberOf = (extra: object = {}): PrefLeaf =>
  ({ kind: 'number', name: 'N', description: '', default: 40, scopes: [{ selector: 'where' }], ...extra }) as PrefLeaf;
export const gates = (children: Record<string, PrefLeaf | PrefGroup>): PrefGroup => ({ name: 'Gates', admits: ['where'], children });

export function make(schema: PrefGroup, initial: [string, unknown][] = [], lineage: PrefLineage | undefined = WHERE) {
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
  const store = createPrefsStore(schema, cache, undefined, undefined, 0, undefined, lineage) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { cache, store, heard };
}

/** 20 at `weasel` and 8 at `weasel/ui`, over a default of 40. */
export const usual = (extra: object = {}) => make(gates({ max: numberOf(extra) }), [['max', { $by: 'where', $in: { weasel: 20, 'weasel/ui': 8 } }]]);

export const LOOK: PrefGroup = {
  name: 'Look',
  children: {
    mode: {
      kind: 'enum', name: 'Mode', description: '', default: 'dark',
      options: ['dark', 'light', 'types'].map((value) => ({ value, label: value })),
    } as PrefLeaf,
  },
};
/** A pref split by a closed selector of the schema's and then by one the app names. */
export const nested = (extra: object = {}): PrefGroup =>
  gates({ look: LOOK, max: numberOf({ scopes: [{ selector: 'look.mode', overrides: ['types'] }, { selector: 'where' }], ...extra }) });
