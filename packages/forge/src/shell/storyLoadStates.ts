import { useMemo, useState } from 'react';
import type { Loaded } from './documentInstrument';
import { toError } from '../story/prepareStory';

/** A map less every key `ids` does not hold; the same map when there is none. */
export const pruned = <V>(map: ReadonlyMap<string, V>, ids: Set<string>): ReadonlyMap<string, V> =>
  [...map.keys()].every((id) => ids.has(id)) ? map : new Map([...map].filter(([id]) => ids.has(id)));

const without = <V>(map: ReadonlyMap<string, V>, ids: ReadonlySet<string>): ReadonlyMap<string, V> =>
  pruned(map, new Set([...map.keys()].filter((id) => !ids.has(id))));

/** What has loaded for each entry, what failed, and how often each has been sent back to load again. */
export interface LoadStates {
  loaded: ReadonlyMap<string, Loaded>;
  faults: ReadonlyMap<string, Error>;
  /** Per entry id, how many times it has been sent back to load again: a pending face keyed by it asks again. */
  generations: ReadonlyMap<string, number>;
  /** Records each of `result` loaded and each of `failed` faulted. */
  settle: (result: ReadonlyMap<string, Loaded>, failed?: ReadonlyMap<string, Error>) => void;
  /** Records each of `ids` faulted with `error`. */
  fail: (ids: readonly string[], error: unknown) => void;
  /** Forgets what loaded or failed for each of `ids`. */
  drop: (ids: ReadonlySet<string>) => void;
  /** Forgets what loaded or failed for each entry but `keep`'s. */
  keepOnly: (keep: Set<string>) => void;
  /** Forgets every generation but `keep`'s, and counts one more for each of `bump`. */
  regenerate: (keep: Set<string> | null, bump: Iterable<string>) => void;
}

/** The state `useStoryLoads` keeps per entry, and the calls that change it. */
export function useLoadStates(): LoadStates {
  const [loaded, setLoaded] = useState<ReadonlyMap<string, Loaded>>(() => new Map());
  const [faults, setFaults] = useState<ReadonlyMap<string, Error>>(() => new Map());
  const [generations, setGenerations] = useState<ReadonlyMap<string, number>>(() => new Map());
  const calls = useMemo(
    () => ({
      settle: (result: ReadonlyMap<string, Loaded>, failed: ReadonlyMap<string, Error> = new Map()) => {
        if (result.size === 0 && failed.size === 0) return;
        setLoaded((prev) => {
          const next = new Map(prev);
          for (const [id, value] of result) next.set(id, value);
          for (const id of failed.keys()) next.delete(id);
          return next;
        });
        setFaults((prev) => {
          const cleared = without(prev, new Set(result.keys()));
          return failed.size ? new Map([...cleared, ...failed]) : cleared;
        });
      },
      fail: (ids: readonly string[], error: unknown) => {
        if (ids.length === 0) return;
        const fault = toError(error);
        setLoaded((prev) => without(prev, new Set(ids)));
        setFaults((prev) => new Map([...prev, ...ids.map((id): [string, Error] => [id, fault])]));
      },
      drop: (ids: ReadonlySet<string>) => {
        setLoaded((prev) => without(prev, ids));
        setFaults((prev) => without(prev, ids));
      },
      keepOnly: (keep: Set<string>) => {
        setLoaded((prev) => pruned(prev, keep));
        setFaults((prev) => pruned(prev, keep));
      },
      regenerate: (keep: Set<string> | null, bump: Iterable<string>) => {
        const bumped = [...bump];
        setGenerations((prev) => {
          const kept = keep ? pruned(prev, keep) : prev;
          if (bumped.length === 0) return kept;
          const next = new Map(kept);
          for (const id of bumped) next.set(id, (kept.get(id) ?? 0) + 1);
          return next;
        });
      },
    }),
    [],
  );
  return { loaded, faults, generations, ...calls };
}
