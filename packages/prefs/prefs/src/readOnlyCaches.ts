// The caches of layers that are only read: their records migrated in memory,
// with nothing written back.

import { createEmitter } from '@weasel-js/registry';
import { cloneEqualNow, createRecordCache, noneAdapter, type OwnedRecordCache, type RecordChange } from '@weasel-js/storage';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import type { PrefLayerSource } from './layers';
import { isVersion, migrated, type PrefsMigration } from './migrated';
import { stampRecord } from './stamp';

/** A cache holding the values given for the layer called `name`. Throws where one can't be copied. */
export function fixedCache(name: string, { values, locks, version }: Extract<PrefLayerSource, { values: unknown }>, migrations: readonly PrefsMigration[]): OwnedRecordCache {
  const at = version ?? migrations.length;
  if (!isVersion(at)) throw new Error(`[prefs] the layer "${name}" gives ${JSON.stringify(version)} as its \`version\`, which is no schema version`);
  const warn = (text: string, ...more: unknown[]): void => console.warn(`[prefs] the layer "${name}" ${text}`, ...more);
  const records: [string, unknown][] = [];
  for (const [path, value] of Object.entries(values)) {
    if (path === VERSION_RECORD || path === LOCKS_RECORD) {
      warn(`gives "${path}" among its values; ignoring it, as \`${path === VERSION_RECORD ? 'version' : 'locks'}\` says that`);
    } else if (value !== undefined) records.push([path, stampRecord(structuredClone(value), at)]);
  }
  if (locks && locks.length > 0) records.push([LOCKS_RECORD, stampRecord([...locks], at)]);
  const initial = migrated(records, at, migrations, (why, ...more) => warn(`${why}; reading it as it is`, ...more));
  return createRecordCache({ storage: noneAdapter, prefix: '', writable: false, initial });
}

/** `raw` as `migrations` leave its records, for a layer that never writes to it. It raises a notice for each of
 *  `raw`'s, of the migrated records that changed, which may be none. Closing it stops it hearing `raw`, which stays open. */
export interface MigratedView extends OwnedRecordCache {
  follow(cache: OwnedRecordCache): void;
}

export function migratedView(raw: OwnedRecordCache, migrations: readonly PrefsMigration[]): MigratedView {
  const held = createRecordCache({ storage: noneAdapter, prefix: raw.prefix, writable: false });
  const changed = createEmitter<[RecordChange[], writer?: unknown]>();
  /** What changed in `held` since the last notice. */
  const untold = new Map<string, unknown>();
  const warned = new Set<string>();
  const warn = (why: string, ...more: unknown[]): void => {
    if (warned.has(why)) return;
    warned.add(why);
    console.warn(`[prefs] "${raw.prefix}" ${why}; reading it as it is`, ...more);
  };
  let seen: number | undefined;
  /** Migrates what `raw` holds now, which may have changed ahead of its notice. */
  const upToDate = (): OwnedRecordCache => {
    if (raw.revision === seen) return held;
    const next = migrated(raw.entries(), raw.get(VERSION_RECORD), migrations, warn);
    seen = raw.revision;
    const names = new Set([...held.entries().map(([name]) => name), ...next.keys()]);
    const moved = [...names].filter((name) => !cloneEqualNow(held.get(name), next.get(name))).map((name): [string, unknown] => [name, next.get(name)]);
    held.seed(moved);
    for (const [name, record] of moved) untold.set(name, record);
    return held;
  };
  upToDate();
  untold.clear();
  const tell = (origin: RecordChange['origin'], writer?: unknown): void => {
    upToDate();
    const changes = [...untold].map(([name, value]): RecordChange => ({ name, value, origin }));
    untold.clear();
    changed.emit(changes, writer);
  };
  const listen = () => raw.subscribe(([first], writer) => tell(first?.origin ?? 'remote', writer));
  let stop = listen();
  let offset = 0;
  let switching = false;
  const notices = {
    get raised() { return offset + (raw.notices?.raised ?? 0) + Number(switching); },
    get told() { return offset + (raw.notices?.told ?? 0); },
    get relays() { return raw.notices; },
  };
  return {
    ...held,
    get revision() {
      return upToDate().revision;
    },
    writable: false,
    has: (name) => upToDate().has(name),
    get: (name) => upToDate().get(name),
    entries: (namePrefix) => upToDate().entries(namePrefix),
    subscribe: changed.subscribe,
    notices,
    read: () => raw.read(),
    whenRead: (options) => raw.whenRead(options),
    follow: (cache) => {
      const last = notices.raised;
      stop();
      raw = cache;
      seen = undefined;
      offset = last - (raw.notices?.raised ?? 0);
      stop = listen();
      switching = true;
      try {
        tell('remote');
      } finally {
        switching = false;
        offset++;
      }
    },
    close: async () => {
      stop();
      return true;
    },
    detached: () => {
      const copy = raw.detached();
      const records = new Map(upToDate().entries());
      copy.seed([...copy.entries().filter(([name]) => !records.has(name)).map(([name]): [string, unknown] => [name, undefined]), ...records]);
      return copy;
    },
  };
}
