import type { RecordChange } from './records';
import type { Remote } from './remote';
import { DELETED, type WriteQueue } from './writeQueue';

/** What a cache's own writes read from the cache they write for. */
export interface LocalWritesOptions {
  values: Map<string, unknown>;
  queue: WriteQueue;
  remote: Remote;
  /** True until the cache's first read lands. */
  unread(): boolean;
  /** True once the cache has closed or stopped writing for good: a write then changes memory only. */
  done(): boolean;
  emit(changes: RecordChange[]): void;
  /** Called when a write is queued before the first read lands, which it waits for. */
  held(): void;
}

/** A cache's own sets and deletes: each lands in memory at once and is queued for storage. */
export interface LocalWrites {
  set(name: string, value: unknown): void;
  remove(name: string): void;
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
    if (o.done()) {
      lost = true;
      return;
    }
    queue.add(name, value);
    if (o.unread()) o.held();
  };

  const remove = (name: string): void => {
    // An unread cache cannot tell what storage holds, so it queues the delete.
    if (!o.unread() && !values.has(name)) return;
    values.delete(name);
    enqueue(name, DELETED);
    o.emit([{ name, value: undefined, origin: 'local' }]);
    queue.schedule();
  };

  return {
    set: (name, value) => {
      if (value === undefined) return remove(name);
      values.set(name, value);
      enqueue(name, value);
      o.emit([{ name, value, origin: 'local' }]);
      queue.schedule();
    },
    remove,
    flush: async () => (await queue.flush()) && !lost,
    lost: () => lost,
  };
}
