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
  /** The wait before a failed read is tried again, doubling up to `retryMaxMs`; `false` waits for our next write. */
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
}

export function createRemote(o: RemoteOptions): Remote {
  // Names another writer changed while only a write of ours was on its way. Which landed last is unknown until
  // ours has, so storage is read then: a substrate may report a write before it resolves to its writer.
  const contested = new Set<string>();
  // How many changes from another writer each name has taken, so a read started before one does not undo it.
  const taken = new Map<string, number>();
  const retryWait = new Map<string, number>();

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
      taken.set(name, (taken.get(name) ?? 0) + 1);
      if (value === undefined) {
        if (!o.values.has(name)) continue;
        o.values.delete(name);
      } else {
        if (o.values.has(name) && o.sameNow(o.values.get(name), value)) continue;
        o.values.set(name, value);
      }
      applied.push({ name, value, origin: 'remote' });
    }
    if (overruled.length > 0) o.overruled(overruled);
    if (applied.length > 0) o.applied(applied);
  };

  async function reconcile(name: string): Promise<void> {
    const mark = taken.get(name);
    let value: unknown;
    try {
      value = await o.read(o.prefix + name);
    } catch {
      retry(name);
      return;
    }
    retryWait.delete(name);
    const stale = (): boolean => !o.live() || o.owns(name) || taken.get(name) !== mark;
    if (stale()) return;
    const held = o.values.has(name);
    if (value === undefined ? !held : held && (await o.same(o.values.get(name), value))) return;
    if (stale()) return;
    apply([[o.prefix + name, value]]);
  }

  const settled = (name: string): void => {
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
    after(wait, () => {
      if (o.live()) settled(name);
    });
  }

  return { apply, settled };
}
