import type { RecordChange } from './records';
import type { Remote } from './remote';
import { DELETED, type WriteQueue } from './writeQueue';

/** How a write that changes part of a record is made again, on the record a late first read finds. */
export interface RecordEdit {
  /** What the edit changes. Of edits in a row to one record with the same key, only the last is made again. */
  key: string;
  /** The record the edit makes; `undefined` for none. `records` is every record the read found, by name, as storage
   *  held it, but with the edits made before this one in. */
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
}

/** A cache's own sets and deletes: each lands in memory at once and is queued for storage. */
export interface LocalWrites {
  set(name: string, value: unknown): void;
  remove(name: string): void;
  /** `set`, or `remove` for `undefined`, by a write that `edit` can make again on the record a late first read finds. */
  edit(name: string, value: unknown, edit: RecordEdit): void;
  /** Make the edits a first read held up on the `records` it found, queued in place of what they were queued as.
   *  Returns the changes, none of them told yet. */
  land(records: () => ReadonlyMap<string, unknown>): RecordChange[];
  /** Send queued writes now; false also once a write was made after the cache was done. */
  flush(): Promise<boolean>;
  /** Whether a write was made after the cache was done, which is never sent. */
  lost(): boolean;
}

export function createLocalWrites(o: LocalWritesOptions): LocalWrites {
  const { values, queue, remote } = o;
  // A write made once the cache is done is never sent: holding it would grow with every edit.
  let lost = false;
  const enqueue = (name: string, value: unknown): void => {
    remote.supersede(name);
    if (o.done()) lost = true;
    else queue.add(name, value);
  };

  // What was edited while unread: a record's edits, or `null` for one also written whole, which needs nothing of storage.
  const held = new Map<string, RecordEdit[] | null>();
  const remember = (name: string, edit: RecordEdit | null): void => {
    if (!o.unread() || o.done()) return;
    const edits = held.get(name);
    if (!edit) held.set(name, null);
    else if (edits === undefined) held.set(name, [edit]);
    else if (edits !== null) {
      if (edits.at(-1)?.key === edit.key) edits.pop();
      edits.push(edit);
    }
  };

  const remove = (name: string): void => {
    // An unread cache cannot tell what storage holds, so it queues the delete.
    if (!o.unread() && !values.has(name)) return;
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

  const land = (found: () => ReadonlyMap<string, unknown>): RecordChange[] => {
    const changes: RecordChange[] = [];
    if (held.size === 0) return changes;
    const records = new Map(found());
    for (const [name, edits] of held) {
      if (!edits) continue;
      for (const edit of edits) records.set(name, edit.onto(records));
      const value = records.get(name);
      if (o.same(values.get(name), value)) continue;
      if (value === undefined) values.delete(name);
      else values.set(name, value);
      enqueue(name, value === undefined ? DELETED : value);
      changes.push({ name, value, origin: 'remote' });
    }
    held.clear();
    return changes;
  };

  return {
    set: (name, value) => {
      remember(name, null);
      set(name, value);
    },
    remove: (name) => {
      remember(name, null);
      remove(name);
    },
    edit: (name, value, edit) => {
      remember(name, edit);
      set(name, value);
    },
    land,
    flush: async () => (await queue.flush()) && !lost,
    lost: () => lost,
  };
}
