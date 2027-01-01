// Taking a layer's records from the versions they were written at to this
// build's, without writing them: what `migrate` then writes, and what a layer
// that is only read holds in memory.

import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { autoRecord, emptyRecord, isAutoRecord, isEmptyRecord, readRecord, stampRecord } from './stamp';

/** Takes stored values from one version to the next: rename, transform or
 *  delete entries in `records`, keyed by leaf path. It sees the values, not
 *  the stamps they are stored under, and only those at its own version.
 *  `auto` holds the paths of the leaves marked auto at its version, and
 *  `empty` those of the clearable leaves pinned empty; a migration renaming a
 *  leaf renames it there too. A path left in `records` is written as its value
 *  there, and one left in both sets as auto. `locks` holds the paths, of leaves and groups, that the
 *  layer locks, where its list of them is at that version: renamed there, a leaf stays locked. A migration is always
 *  passed all three sets; they are optional so that it can be run on values alone. */
export type PrefsMigration = (records: Map<string, unknown>, auto?: Set<string>, empty?: Set<string>, locks?: Set<string>) => void;

export const isVersion = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** The marks a record may be that hold no value, so a migration sees only their paths, and how each is written. */
const MARKS = { auto: autoRecord, empty: emptyRecord } as const;
type Mark = keyof typeof MARKS;
const MARK_NAMES = Object.keys(MARKS) as Mark[];
const markOf = (record: unknown): Mark | undefined => (isAutoRecord(record) ? 'auto' : isEmptyRecord(record) ? 'empty' : undefined);
const byMark = <T>(make: (mark: Mark) => T): Record<Mark, T> => ({ auto: make('auto'), empty: make('empty') });

interface FoundRecord {
  at: number;
  value: unknown;
  stamped: boolean;
}

/** A layer's records, sorted by what a migration is handed them as. */
export interface FoundRecords {
  held: ({ name: string } & FoundRecord)[];
  /** The version of each mark, by its path. */
  marked: Record<Mark, Map<string, number>>;
  locks?: FoundRecord;
  /** The highest version any of them, or their version record, is at. */
  newest: number;
}

/** Sorts `entries`, stored where the version record says `stored`, for a build at version `target`. */
export function findRecords(entries: Iterable<[string, unknown]>, stored: number, target: number): FoundRecords {
  const found: FoundRecords = { held: [], marked: byMark(() => new Map()), newest: stored };
  for (const [name, record] of entries) {
    if (name === VERSION_RECORD) continue;
    const mark = name === LOCKS_RECORD ? undefined : markOf(record);
    const read = mark ? { at: (record as { $at: number }).$at, value: undefined, stamped: true } : readRecord(record, Math.min(stored, target));
    found.newest = Math.max(found.newest, read.at);
    if (mark) found.marked[mark].set(name, read.at);
    else if (name === LOCKS_RECORD) found.locks = read;
    else found.held.push({ name, ...read });
  }
  return found;
}

/** What bringing records to this build's version changes, in order, `undefined` being a delete; or the version of the
 *  migration that threw. */
export type MigratedRecords = { changes: [name: string, record: unknown][] } | { threw: number; error: unknown };

const pathsIn = (value: unknown): string[] => (Array.isArray(value) ? value.filter((path): path is string => typeof path === 'string') : []);

/** The lock record on its way through the migrations. */
function locksUnderWay(found: FoundRecord | undefined, target: number) {
  const isDue = found !== undefined && found.at < target;
  let at = found?.at;
  let paths = new Set(isDue ? pathsIn(found.value) : []);
  return {
    /** The version it is behind at; `target` where no migration is due for it. */
    from: isDue ? found.at : target,
    dueAt: (version: number): Set<string> => new Set(at !== undefined && at <= version ? paths : []),
    /** Takes what the migration from `version` left of the set it was handed. One it adds to a record at a later version is
     *  dropped, as a value it leaves at the path of a current record is. */
    take: (left: Set<string>, version: number): void => {
      if (at === undefined ? left.size === 0 : at > version) return;
      paths = left;
      at = version + 1;
    },
    change: (stampAll: boolean): [string, unknown][] => {
      if (isDue || (!found && paths.size > 0)) return [[LOCKS_RECORD, paths.size > 0 ? stampRecord([...paths], target) : undefined]];
      return stampAll && found && !found.stamped && Array.isArray(found.value) ? [[LOCKS_RECORD, stampRecord(found.value, target)]] : [];
    },
  };
}

/** What `migrations` make of the records `found`, none newer than they reach. With `stampAll`, one that needs no migration
 *  and carries no stamp is changed to carry one. */
export function migrateFound({ held, marked, locks: lockRecord }: FoundRecords, migrations: readonly PrefsMigration[], stampAll: boolean): MigratedRecords {
  const target = migrations.length;
  // Where each record now stands, and the records that are behind.
  const at = new Map(held.filter((r) => r.at < target).map((r) => [r.name, r.at]));
  const current = new Set(held.filter((r) => r.at >= target).map((r) => r.name));
  const records = new Map(held.filter((r) => at.has(r.name)).map((r): [string, unknown] => [r.name, structuredClone(r.value)]));
  const markAt = byMark((mark) => new Map([...marked[mark]].filter(([, a]) => a < target)));
  const locks = locksUnderWay(lockRecord, target);
  for (let v = [...at.values(), ...markAt.auto.values(), ...markAt.empty.values()].reduce((least, a) => Math.min(least, a), locks.from); v < target; v++) {
    const due = new Map([...records].filter(([name]) => at.get(name)! <= v));
    const before = [...due.keys()];
    const dueMarks = byMark((mark) => new Set([...markAt[mark]].filter(([, a]) => a <= v).map(([name]) => name)));
    const marksBefore = byMark((mark) => [...dueMarks[mark]]);
    const dueLocks = locks.dueAt(v);
    try {
      migrations[v]!(due, dueMarks.auto, dueMarks.empty, dueLocks);
    } catch (error) {
      return { threw: v, error };
    }
    for (const name of before) if (!due.has(name)) records.delete(name);
    for (const [name, value] of due) {
      records.set(name, value);
      at.set(name, v + 1);
    }
    for (const mark of MARK_NAMES) {
      for (const name of marksBefore[mark]) if (!dueMarks[mark].has(name)) markAt[mark].delete(name);
      for (const name of dueMarks[mark]) markAt[mark].set(name, v + 1);
    }
    locks.take(dueLocks, v);
  }
  const changes: [string, unknown][] = [];
  for (const r of held) {
    if (current.has(r.name)) {
      if (stampAll && !r.stamped) changes.push([r.name, stampRecord(r.value, target)]);
    } else if (!records.has(r.name)) changes.push([r.name, undefined]);
  }
  for (const mark of MARK_NAMES) {
    for (const [name, was] of marked[mark]) if (was < target && !markAt[mark].has(name)) changes.push([name, undefined]);
  }
  for (const mark of MARK_NAMES) {
    for (const name of markAt[mark].keys()) {
      if (records.has(name) || current.has(name) || (mark === 'empty' && markAt.auto.has(name))) continue;
      changes.push([name, MARKS[mark](target)]);
    }
  }
  // A record already at this version is newer than anything a migration carried onto its path.
  for (const [name, value] of records) if (!current.has(name)) changes.push([name, value === undefined ? undefined : stampRecord(value, target)]);
  changes.push(...locks.change(stampAll));
  return { changes };
}

/** Why records are left as stored: their version is unreadable or newer than this build's, or a migration threw, with its error. */
export type MigrationFault = [why: string, error?: unknown];

/** What keeps a build at version `target` from reading records at `version`, if anything does. */
export function faultOf(version: unknown, target: number): MigrationFault | undefined {
  if (!isVersion(version)) return [`has an unreadable ${VERSION_RECORD} (${JSON.stringify(version)})`];
  return version > target ? [`was written at version ${version}, newer than this build's ${target}`] : undefined;
}

/** `entries`, stored where the version record says `version`, as `migrations` leave them, and what that changes, `undefined`
 *  being a delete. With a `fault` they are as stored. */
export function bringUp(
  entries: readonly [string, unknown][], version: unknown, migrations: readonly PrefsMigration[],
): { records: Map<string, unknown>; changes: [name: string, record: unknown][]; fault?: MigrationFault } {
  const records = new Map(entries);
  const found = isVersion(version) ? findRecords(entries, version, migrations.length) : undefined;
  const fault = faultOf(found ? found.newest : version, migrations.length);
  if (!found || fault) return { records, changes: [], fault };
  const result = migrateFound(found, migrations, false);
  if ('threw' in result) {
    return { records, changes: [], fault: [`could not be taken from version ${result.threw} to ${result.threw + 1}: the migration threw`, result.error] };
  }
  for (const [name, record] of result.changes) {
    if (record === undefined) records.delete(name);
    else records.set(name, record);
  }
  return { records, changes: result.changes };
}

/** `records` as `migrations` leave them; `null` where they are left alone, being newer than this build or ones it could
 *  not migrate. One with no version record is at version 0. */
export function migratedRecords(records: ReadonlyMap<string, unknown>, migrations: readonly PrefsMigration[]): ReadonlyMap<string, unknown> | null {
  if (migrations.length === 0) return records;
  const { records: next, fault } = bringUp([...records], records.has(VERSION_RECORD) ? records.get(VERSION_RECORD) : 0, migrations);
  return fault ? null : next;
}

/** `entries` as `migrations` leave them, for a layer that is only read. `warn` is told why where they are left as stored. */
export function migrated(
  entries: readonly [string, unknown][], version: unknown, migrations: readonly PrefsMigration[], warn: (...fault: MigrationFault) => void,
): Map<string, unknown> {
  const { records, fault } = bringUp(entries, version === undefined ? 0 : version, migrations);
  if (fault) warn(...fault);
  return records;
}
