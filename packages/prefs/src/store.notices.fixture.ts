import { createMemoryAdapter, createRecordCache, type OwnedRecordCache, type StorageChange } from '@weasel-js/storage';
import type { PrefGroup, PrefLeaf, PrefLineage } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefsStore } from './store';

export const WHERE: PrefLineage = { where: (id) => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined) };
export const number = (extra: object = {}): PrefLeaf => ({ kind: 'number', name: 'N', description: '', default: 0, ...extra }) as PrefLeaf;
export const MODES = ['dark', 'light'];
export const MODE = {
  kind: 'enum', name: 'Mode', description: '', default: 'dark', options: MODES.map((value) => ({ value, label: value })),
} as PrefLeaf;
export const group = (children: Record<string, PrefLeaf>): PrefGroup => ({ name: 'G', admits: ['where'], children });

export type Records = Record<string, unknown>;
/** One layer's cache, and a write to it by `write`: another writer's where the layer is `remote`. */
export interface TestLayer {
  cache: OwnedRecordCache;
  readOnly: boolean;
  write(name: string, value: unknown): void;
}

/** A layer holding `records`; one not `writable` is only read, and leaves nothing listening. */
export function layerOf(records: Records = {}, remote = false, writable = true): TestLayer {
  let send: (changes: StorageChange[]) => void = () => {};
  const storage = { ...createMemoryAdapter(), subscribe: (_: string, on: typeof send) => { send = on; return () => { send = () => {}; }; } };
  const cache = createRecordCache({ storage, writable, prefix: '', initial: Object.entries(records) });
  return {
    cache,
    readOnly: !writable,
    write: (name, value) => {
      if (!writable) throw new Error('cannot write a read-only fixture layer');
      if (remote) send([[name, value]]);
      else cache.set(name, value);
    },
  };
}

/** A store over `layers`, nearest first, any of which may lock. */
export function storeOver(schema: PrefGroup, layers: readonly TestLayer[]): PrefsStore<PrefGroup> {
  const named = layers.map(({ cache, readOnly }, i) => ({ name: `l${i}`, cache, readOnly, canLock: true }));
  const writes = named.find(({ readOnly }) => !readOnly)?.name;
  return createPrefsStore(schema, { layers: named, ...(writes === undefined ? {} : { writes }) }, undefined, undefined, 0, undefined, WHERE);
}
