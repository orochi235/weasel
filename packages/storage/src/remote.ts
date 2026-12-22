import { after } from '@weasel-js/registry';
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
  /** The wait before a failed read is tried again, doubling up to `retryMaxMs`; `false` waits for our next write or an authoritative remote change. */
  retryMs: number | false;
  retryMaxMs: number;
  applied(changes: RecordChange[]): void;
  overruled(changes: [string, unknown][]): void;
}

/** Another writer's changes, taken into a cache: `apply` takes a batch, and `settled` says the last write of ours to
 *  a record on its way has landed or failed. */
export interface Remote {
  apply(changes: StorageChange[]): void;
  settled(name: string): void;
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
  const retryWait = new Map<string, number>();
  const cancelRetry = new Map<string, () => void>();
  // Names a write of ours has reached storage for in the last `retryMaxMs`, each with the cancel of its forgetting. A
  // change heard for one may have been made before ours landed and reached us after, so storage, which holds whichever
  // landed last, is read rather than the change taken. Forgotten after that wait (ruled 2026-12-06), so the set stays
  // bounded: a notice delayed longer is taken as it comes.
  const written = new Map<string, () => void>();

  const supersede = (name: string): void => {
    const read = reading.get(name);
    if (read) read.overtaken = true;
  };

  const clearFailure = (name: string): void => {
    contested.delete(name);
    retryWait.delete(name);
    cancelRetry.get(name)?.();
    cancelRetry.delete(name);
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

  const apply = (changes: StorageChange[]): void => {
    const applied: RecordChange[] = [];
    const overruled: [string, unknown][] = [];
    for (const [key, value] of changes) {
      if (!key.startsWith(o.prefix)) continue;
      const name = key.slice(o.prefix.length);
      if (o.owns(name)) {
        overruled.push([name, value]);
        if (!o.queued(name)) contested.add(name);
        continue;
      }
      if (written.has(name)) void reconcile(name);
      else take(name, value, applied);
    }
    if (overruled.length > 0) o.overruled(overruled);
    if (applied.length > 0) o.applied(applied);
  };

  async function reconcile(name: string): Promise<void> {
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
    } catch {
      // A later read-back, or a change taken since, already answers for the name.
      if (!mine.overtaken) retry(name);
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
    written.get(name)?.();
    written.set(name, after(o.retryMaxMs, () => written.delete(name)));
    if (!contested.has(name) || o.owns(name)) return;
    contested.delete(name);
    void reconcile(name);
  };

  function retry(name: string): void {
    if (!o.live()) return;
    contested.add(name);
    if (o.retryMs === false) return;
    const wait = retryWait.get(name) ?? o.retryMs;
    retryWait.set(name, Math.min(wait * 2, o.retryMaxMs));
    cancelRetry.get(name)?.();
    cancelRetry.set(
      name,
      after(wait, () => {
        cancelRetry.delete(name);
        if (o.live()) settled(name);
      }),
    );
  }

  const stop = (): void => {
    for (const cancel of cancelRetry.values()) cancel();
    cancelRetry.clear();
    for (const forget of written.values()) forget();
    written.clear();
    contested.clear();
    retryWait.clear();
  };

  return { apply, settled, supersede, stop, tracked: () => reading.size + contested.size + retryWait.size };
}
