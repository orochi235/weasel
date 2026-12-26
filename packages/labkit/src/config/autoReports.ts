import { useCallback, useInsertionEffect, useMemo, useRef, useState } from 'react';
import { honoredAutoPaths } from './autoConfig';
import type { ConfigLeafSchema } from './leaves';
import { withConfigValueAt } from './path';

/** The values an instrument reported for its auto paths, by dotted path. */
export type AutoReports = ReadonlyMap<string, unknown>;

const NONE: AutoReports = new Map();

/** `shown` with each report written over the path it names, for the paths still auto that `schema` lets be auto: a
 *  report for a pinned path, a stale mark's included, is ignored. A report outranks the path's resolver: it is what
 *  the instrument actually used. `null`, like `undefined`, is no report. */
export function withAutoReports<TC>(
  shown: TC,
  reports: AutoReports | undefined,
  auto: ReadonlySet<string>,
  schema: ConfigLeafSchema | undefined,
): TC {
  if (!reports || reports.size === 0) return shown;
  const honored = honoredAutoPaths(schema, auto);
  let out = shown;
  for (const [path, value] of reports) {
    if (honored.has(path) && value != null) out = withConfigValueAt(out, path, value);
  }
  return out;
}

interface Report {
  value: unknown;
  /** How many times its path had gone auto when it was made. */
  epoch: number;
}

/** Which stretch each path of a committed auto set is in: the stamp it took when it last went auto. A path auto from
 *  the start has none, and reads 0. Only the set's own paths are kept, so a path that leaves it (pinned, or gone from
 *  the schema) costs nothing after; `next` only climbs, so going auto again never reuses a stamp a report holds. */
export interface Epochs {
  auto: ReadonlySet<string>;
  of: ReadonlyMap<string, number>;
  /** The last stamp handed out. */
  next: number;
}

const sameMembers = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && [...a].every((path) => b.has(path));

/** The epochs `auto` makes of the committed ones: each path auto in it and not in `from` in a stretch of its own. A
 *  set of the same paths is no change. */
export function advanced(from: Epochs, auto: ReadonlySet<string>): Epochs {
  if (from.auto === auto || sameMembers(from.auto, auto)) return from;
  const of = new Map<string, number>();
  let { next } = from;
  for (const path of auto) {
    if (!from.auto.has(path)) of.set(path, ++next);
    else {
      const was = from.of.get(path);
      if (was !== undefined) of.set(path, was);
    }
  }
  return { auto, of, next };
}

/** `held` without the reports `epochs` ended: their path pinned, or gone auto again since. */
function pruned(held: ReadonlyMap<string, Report>, epochs: Epochs): ReadonlyMap<string, Report> {
  let next: Map<string, Report> | undefined;
  for (const [path, r] of held) {
    if (epochs.auto.has(path) && r.epoch === (epochs.of.get(path) ?? 0)) continue;
    next ??= new Map(held);
    next.delete(path);
  }
  return next ?? held;
}

/**
 * A trial's auto reports, held beside the store and never in it. A report reads only while its path is auto
 * in the same stretch it was made in: a report for a pinned path never shows, and pinning a path ends its
 * report, so going auto again shows nothing until the instrument reports afresh. `undefined` or `null`
 * withdraws one.
 *
 * Which stretch a path is in is counted from the renders, not held in state: an instrument reports from an
 * effect of the very commit that turns its path auto, and a copy of the auto set kept in state still read
 * pinned there, so that report was thrown away.
 *
 * `report` belongs to the auto set it was rendered with, and is a new function whenever a path goes auto or is
 * pinned. A call stores or withdraws only where its path was auto in that set and is still in that stretch, so a
 * report made while pinned, or one an older stretch's async work makes late, does nothing, and an effect listing
 * `report` runs again in a new stretch.
 */
export function useAutoReports(auto: ReadonlySet<string>): {
  reports: AutoReports;
  report: (path: string, value: unknown) => void;
} {
  // Counted from the last committed set, never from whatever rendered last: a render React abandons must not move
  // them. The commit adopts what its render counted, before any effect can report.
  const committed = useRef<Epochs>({ auto, of: new Map(), next: 0 });
  const epochs = useMemo(() => advanced(committed.current, auto), [auto]);
  useInsertionEffect(() => {
    committed.current = epochs;
  });
  // Held with the epochs it was last pruned against, so a new set lets go of each report it ended (its path pinned,
  // or gone auto again since) in the render that brings it: a render React abandons takes the pruning with it.
  const [store, setStore] = useState<{ epochs: Epochs; held: ReadonlyMap<string, Report> }>(() => ({
    epochs,
    held: new Map(),
  }));
  let held = store.held;
  if (store.epochs !== epochs) {
    held = pruned(store.held, epochs);
    setStore({ epochs, held });
  }
  const report = useCallback(
    (path: string, value: unknown): void => {
      if (!epochs.auto.has(path)) return;
      const epoch = epochs.of.get(path) ?? 0;
      const now = committed.current;
      if (!now.auto.has(path) || (now.of.get(path) ?? 0) !== epoch) return;
      setStore((prev) => {
        const was = prev.held.get(path);
        if (value === undefined || value === null) {
          if (!was || was.epoch !== epoch) return prev;
          const next = new Map(prev.held);
          next.delete(path);
          return { epochs: prev.epochs, held: next };
        }
        if (was && was.epoch === epoch && Object.is(was.value, value)) return prev;
        return { epochs: prev.epochs, held: new Map(prev.held).set(path, { value, epoch }) };
      });
    },
    [epochs],
  );
  const reports = useMemo(() => {
    const out = new Map<string, unknown>();
    for (const [path, r] of held) {
      if (auto.has(path) && r.epoch === (epochs.of.get(path) ?? 0)) out.set(path, r.value);
    }
    return out.size === 0 ? NONE : out;
  }, [held, auto, epochs]);
  return { reports, report };
}
