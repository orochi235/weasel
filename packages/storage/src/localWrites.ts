import type { RecordChange, RecordFlushOptions } from './records';
import type { Remote } from './remote';
import { reportError } from './reportError';
import { DELETED, type WriteQueue } from './writeQueue';

/** How a write that changes part of a record is made again, on the record a late first read finds. */
export interface RecordEdit {
  /** What the edit changes. Of edits in a row to one record with the same key, only the last is made again.
   *  Share a key only when the later edit makes the earlier one irrelevant. */
  key: string;
  /** The record the edit makes; `undefined` for none. `records` is every record the read found, by name, as storage
   *  held it, but with every write made before this one in, whole or part, to this record or another. One that throws
   *  is reported and skipped, leaving the record as the writes before it made it. */
  onto(records: ReadonlyMap<string, unknown>): unknown;
}

/** What a cache's own writes read from the cache they write for. */
export interface LocalWritesOptions {
  values: Map<string, unknown>;
  queue: WriteQueue;
  remote: Remote;
  /** True until the cache's first read lands. */
  unread(): boolean;
  /** True once the cache has closed or stopped writing for good: a write then changes memory only. */
  done(): boolean;
  /** Whether `a` and `b` are the same as storage keeps them. */
  same(a: unknown, b: unknown): boolean;
  emit(changes: RecordChange[]): void;
  /** Called when a write is queued before the first read lands, which it waits for. */
  held(): void;
}

/** A cache's own sets and deletes: each lands in memory at once and is queued for storage. */
export interface LocalWrites {
  set(name: string, value: unknown): void;
  remove(name: string): void;
  /** `set`, or `remove` for `undefined`, by a write that `edit` can make again on the record a late first read finds. One
   *  given the very record held changes nothing, but is still made again on what that read finds. */
  edit(name: string, value: unknown, edit: RecordEdit): void;
  /** Make the writes a first read held up again, in order, on the `records` it found (`undefined` for one deleted since
   *  it was listed), each record then queued in place of what it was queued as. Returns the changes, none of them told yet. */
  land(records: Iterable<[string, unknown]>): RecordChange[];
  /** Let go of the writes held for a first read, for a cache none will land in. */
  forget(): void;
  /** Send queued writes now; false also once a write was made after the cache was done. */
  flush(options?: RecordFlushOptions): Promise<boolean>;
  /** Whether a write was made after the cache was done, which is never sent. */
  lost(): boolean;
}

export function createLocalWrites(o: LocalWritesOptions): LocalWrites {
  const { values, queue, remote } = o;
  // A write made once the cache is done is never sent: holding it would grow with every edit.
  let lost = false;
  const enqueue = (name: string, value: unknown): void => {
    remote.supersede(name);
    if (o.done()) {
      lost = true;
      return;
    }
    queue.add(name, value);
    if (o.unread()) o.held();
  };

  const log = createWriteLog();
  const remembering = (): boolean => o.unread() && !o.done();

  const remove = (name: string): void => {
    // An unread cache cannot tell what storage holds, so it queues the delete.
    if (!o.unread() && !values.has(name)) {
      // A cache that is done hears no other writer, so storage may hold a record it does not.
      if (o.done()) lost = true;
      return;
    }
    values.delete(name);
    enqueue(name, DELETED);
    o.emit([{ name, value: undefined, origin: 'local' }]);
    queue.schedule();
  };

  const set = (name: string, value: unknown): void => {
    if (value === undefined) return remove(name);
    values.set(name, value);
    enqueue(name, value);
    o.emit([{ name, value, origin: 'local' }]);
    queue.schedule();
  };

  const land = (found: Iterable<[string, unknown]>): RecordChange[] => {
    const changes: RecordChange[] = [];
    const writes = log.take();
    if (writes.length === 0) return changes;
    for (const [name, value] of replay(found, writes)) {
      if (o.same(values.get(name), value)) continue;
      if (value === undefined) values.delete(name);
      else values.set(name, value);
      enqueue(name, value === undefined ? DELETED : value);
      changes.push({ name, value, origin: 'remote' });
    }
    return changes;
  };

  return {
    set: (name, value) => {
      if (remembering()) log.whole(name, value);
      set(name, value);
    },
    remove: (name) => {
      if (remembering()) log.whole(name, undefined);
      remove(name);
    },
    edit: (name, value, edit) => {
      const isHeld = Object.is(values.get(name), value);
      if (remembering()) {
        log.edit(name, edit);
        if (isHeld) {
          enqueue(name, value === undefined ? DELETED : value);
          queue.schedule();
          return;
        }
      } else if (isHeld && value !== undefined) return;
      set(name, value);
    },
    land,
    forget: () => void log.take(),
    flush: async (options) => (await queue.flush(options)) && !lost,
    lost: () => lost,
  };
}

/** Writes made while unread, in order: a run of records written whole (`undefined` for a delete), or one edit. */
type HeldWrite = { whole: Map<string, unknown> } | { name: string; edit: RecordEdit };

/** The writes made while unread, dropping one only where no later edit could have seen it. */
function createWriteLog() {
  let log: HeldWrite[] = [];
  return {
    whole: (name: string, value: unknown): void => {
      let last = log.at(-1);
      while (last && 'edit' in last && last.name === name) {
        log.pop();
        last = log.at(-1);
      }
      if (last && 'whole' in last) last.whole.set(name, value);
      else log.push({ whole: new Map([[name, value]]) });
    },
    edit: (name: string, edit: RecordEdit): void => {
      const last = log.at(-1);
      if (last && 'edit' in last && last.name === name && last.edit.key === edit.key) log.pop();
      log.push({ name, edit });
    },
    take: (): HeldWrite[] => {
      const writes = log;
      log = [];
      return writes;
    },
  };
}

/** `undefined` is no record, so an edit reading `records` finds no name for one. */
function put(records: Map<string, unknown>, name: string, value: unknown): void {
  if (value === undefined) records.delete(name);
  else records.set(name, value);
}

/** What each record `writes` names ends as, made in order over the records `found`. */
function replay(found: Iterable<[string, unknown]>, writes: HeldWrite[]): Map<string, unknown> {
  const records = new Map<string, unknown>();
  for (const [name, value] of found) put(records, name, value);
  const written = new Set<string>();
  for (const write of writes) {
    if ('whole' in write) {
      for (const [name, value] of write.whole) {
        put(records, name, value);
        written.add(name);
      }
    } else {
      written.add(write.name);
      try {
        put(records, write.name, write.edit.onto(records));
      } catch (error) {
        // The record is still written, so what the edit made of an unread record, already queued, is not sent.
        reportError(error);
      }
    }
  }
  return new Map([...written].map((name) => [name, records.get(name)]));
}
