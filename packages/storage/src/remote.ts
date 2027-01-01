import { after } from '@weasel-js/registry';
import { isStorageAbsent } from './absent';
import { createBackoff, type Backoff } from './backoff';
import { createRecent, WRITTEN_MS } from './recent';
import type { RecordChange } from './records';
import type { StorageChange } from './types';

/** What taking another writer's changes reads from the cache it takes them into. */
export interface RemoteOptions {
  prefix: string;
  /** The cache's records by name, which taken changes write. */
  values: Map<string, unknown>;
  /** Whether a write of ours to `name` is queued or on its way. */
  owns(name: string): boolean;
  /** Whether a write of ours to `name` is queued, not yet sent. */
  queued(name: string): boolean;
  /** Whether the cache still takes changes: not closed or stopped. */
  live(): boolean;
  /** Storage's record under `key`. */
  read(key: string): Promise<unknown>;
  /** Whether `read`, read back from storage, is what writing `held` stored. */
  same(held: unknown, read: unknown): boolean | Promise<boolean>;
  /** `same` without waiting, false where it cannot tell. */
  sameNow(held: unknown, read: unknown): boolean;
  /** The wait before a failed read is tried again, doubling up to `retryMaxMs`; `false` never tries it, nor is
   *  one from absent storage tried, and the cache catches up at its next write to the record or the next change heard. */
  retryMs: number | false;
  retryMaxMs: number;
  /** Whether a change heard once a write of ours has landed was made after it: `StorageAdapter.tellsInOrder`. */
  inOrder?: boolean;
  applied(changes: RecordChange[]): void;
  overruled(changes: [string, unknown][]): void;
}

/** Another writer's changes, taken into a cache: `apply` takes a batch, and `settled` says the last write of ours to
 *  a record on its way has landed or failed. */
export interface Remote {
  apply(changes: StorageChange[], applied?: RecordChange[]): void;
  settled(name: string): void;
  /** Read `keys` back from storage and take what it holds, as for a change that cannot be ordered against a write. */
  readBack(keys: string[]): void;
  /** Say the cache changed `name` itself, so a read-back of it on its way does not undo that. */
  supersede(name: string): void;
  /** How many names it holds state for: a read-back, a contest, or a retry. */
  tracked(): number;
  /** Cancel every read-back waiting to try again, for a cache that has closed or stopped writing. */
  stop(): void;
}

export function createRemote(o: RemoteOptions): Remote {
  // Names another writer changed while only a write of ours was on its way. Which landed last is unknown until
  // ours has, so storage is read then: a substrate may report a write before it resolves to its writer.
  const contested = new Set<string>();
  // Each read-back on its way, marked once another writer's change to its name is taken, so it does not undo that.
  const reading = new Map<string, { overtaken: boolean }>();
  const retries = createRetries(o.retryMs, o.retryMaxMs);
  // Names a write of ours has reached storage for in the last `retryMaxMs`, and at most `WRITTEN_MS`. A change heard
  // for one may have been made before ours landed and reached us after, so storage, which holds whichever landed last,
  // is read rather than the change taken. A notice delayed longer is taken as it comes (ruled 2026-12-06).
  const written = createRecent(Math.min(o.retryMaxMs, WRITTEN_MS));

  const supersede = (name: string): void => {
    const read = reading.get(name);
    if (read) read.overtaken = true;
  };

  const clearFailure = (name: string): void => {
    contested.delete(name);
    retries.forget(name);
  };

  const take = (name: string, value: unknown, applied: RecordChange[]): void => {
    supersede(name);
    clearFailure(name);
    if (value === undefined) {
      if (!o.values.has(name)) return;
      o.values.delete(name);
    } else {
      if (o.values.has(name) && o.sameNow(o.values.get(name), value)) return;
      o.values.set(name, value);
    }
    applied.push({ name, value, origin: 'remote' });
  };

  const apply = (changes: StorageChange[], applied: RecordChange[] = []): void => {
    const overruled: [string, unknown][] = [];
    for (const [key, value] of changes) {
      if (!key.startsWith(o.prefix)) continue;
      const name = key.slice(o.prefix.length);
      if (o.owns(name)) {
        overruled.push([name, value]);
        if (!o.queued(name)) contested.add(name);
        continue;
      }
      if (!o.inOrder && written.has(name)) void reconcile(name);
      else take(name, value, applied);
    }
    if (overruled.length > 0) o.overruled(overruled);
    const current = stillHeld(applied, o.values);
    if (current.length > 0) o.applied(current);
  };

  const readKeys = (keys: string[]): void => {
    for (const key of keys) {
      // A write of ours lands after whatever is there; one already on its way reads the record back once it has.
      const name = key.slice(o.prefix.length);
      if (!o.owns(name)) void reconcile(name);
      else if (!o.queued(name)) contested.add(name);
    }
  };

  async function reconcile(name: string): Promise<void> {
    if (!o.live()) return;
    supersede(name);
    const mine = { overtaken: false };
    reading.set(name, mine);
    try {
      await readBack(name, mine);
    } finally {
      if (reading.get(name) === mine) reading.delete(name);
    }
  }

  async function readBack(name: string, mine: { overtaken: boolean }): Promise<void> {
    let value: unknown;
    try {
      value = await o.read(o.prefix + name);
    } catch (error) {
      // A later read-back, or a change taken since, already answers for the name.
      if (mine.overtaken) return;
      if (isStorageAbsent(error)) retries.forget(name);
      else retry(name);
      return;
    }
    const stale = (): boolean => !o.live() || o.owns(name) || mine.overtaken;
    if (stale()) return;
    const held = o.values.has(name);
    const unchanged = value === undefined ? !held : held && (await o.same(o.values.get(name), value));
    if (stale()) return;
    if (unchanged) {
      clearFailure(name);
      return;
    }
    const applied: RecordChange[] = [];
    take(name, value, applied);
    if (applied.length > 0) o.applied(applied);
  }

  const settled = (name: string): void => {
    if (!o.live()) return;
    if (!o.inOrder) written.add(name);
    if (!contested.has(name) || o.owns(name)) return;
    contested.delete(name);
    void reconcile(name);
  };

  function retry(name: string): void {
    if (!o.live()) return;
    const waiting = retries.start(name, () => {
      if (o.live()) settled(name);
    });
    if (waiting) contested.add(name);
  }

  const stop = (): void => {
    retries.stop();
    written.clear();
    contested.clear();
  };

  return { apply, settled, readBack: readKeys, supersede, stop, tracked: () => reading.size + contested.size + retries.size() };
}

/** The `changes` that `values` still holds. An overruled listener may write to a record the same batch changed, which
 *  the cache has reported by the time the batch is. */
export function stillHeld(changes: RecordChange[], values: Map<string, unknown>): RecordChange[] {
  return changes.filter(({ name, value }) => Object.is(values.get(name), value));
}

/** A timer per name, its wait backing off up to `maxMs` each time it starts until the name is forgotten. `start` answers
 *  whether one is waiting: with a `firstMs` of `false` none ever is. */
function createRetries(firstMs: number | false, maxMs: number) {
  const waits = new Map<string, Backoff>();
  const cancels = new Map<string, () => void>();
  return {
    size: () => waits.size,
    start: (name: string, run: () => void): boolean => {
      if (firstMs === false) return false;
      let backoff = waits.get(name);
      if (!backoff) waits.set(name, (backoff = createBackoff(firstMs, maxMs)));
      const wait = backoff.next();
      cancels.get(name)?.();
      cancels.set(
        name,
        after(wait, () => {
          cancels.delete(name);
          run();
          // Nobody waits on it: a process that has nothing else to do ends.
        }, false),
      );
      return true;
    },
    forget: (name: string): void => {
      waits.delete(name);
      cancels.get(name)?.();
      cancels.delete(name);
    },
    stop: (): void => {
      for (const cancel of cancels.values()) cancel();
      cancels.clear();
      waits.clear();
    },
  };
}
