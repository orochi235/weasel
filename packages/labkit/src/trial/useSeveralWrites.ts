import type { Op } from '@weasel-js/history';
import { deepEqual } from '@weasel-js/registry';
import { useCallback, useMemo } from 'react';
import { useStore } from 'zustand/react';
import { isAuto } from '../config/auto';
import { resolveAutoConfig } from '../config/autoConfig';
import { applyConfigWrite } from '../config/configWrite';
import { ownedParts, writesOver } from '../config/overOwner';
import { withConfigValueAt } from '../config/path';
import type { ConfigPathWrite, ResolvedConfig } from '../config/types';
import type { TrialRecord } from '../state/types';
import { stateOp } from '../undo/stateOp';
import {
  type ConfigWrite,
  type ConfigWritesOptions,
  changesNothing,
  shownOf,
  warnUnknownPath,
} from './useConfigWrites';
import type { TrialSnapshot } from './useTrialSnapshot';

/** What `useSeveralWrites` reads. */
export interface SeveralWritesOptions
  extends Pick<
    ConfigWritesOptions,
    | 'store'
    | 'trialId'
    | 'instrument'
    | 'schema'
    | 'stored'
    | 'changes'
    | 'ownHistory'
    | 'lastWriteRef'
    | 'gestures'
    | 'over'
    | 'asRun'
  > {
  snapshot: TrialSnapshot;
  /** Writes one value that is the trial's alone or the lab's `over`'s alone. */
  writeOne: ConfigWrite;
}

/** Of `writes` to a trial's own config, those that change `record` once the ones before them have, each with what the
 *  trial shows by then. */
function changing(
  record: TrialRecord,
  schema: ResolvedConfig,
  asRun: SeveralWritesOptions['asRun'],
  writes: readonly ConfigPathWrite[],
): (ConfigPathWrite & { shown: unknown })[] {
  let now = record;
  return writes.flatMap(({ path, value }) => {
    warnUnknownPath(now, schema, path);
    const shown = shownOf(now, schema, asRun);
    if (changesNothing(now, schema, path, value, shown)) return [];
    const next = applyConfigWrite(schema, now.config, now.auto ?? [], path, value, shown);
    now = { ...now, config: next.config, auto: next.autoPaths };
    return [{ path, value, shown }];
  });
}

/** What `writes` change, as the writes to the trial's own config and those to the lab's `over`. */
function landing(
  record: TrialRecord,
  schema: ResolvedConfig,
  asRun: SeveralWritesOptions['asRun'],
  over: SeveralWritesOptions['over'],
  writes: readonly ConfigPathWrite[],
) {
  const parts = writes.flatMap((w) => ownedParts(schema, w));
  const toOver = (w: ConfigPathWrite): boolean => writesOver(schema, w.path);
  const own = parts.filter((w) => !toOver(w));
  const shared = parts.filter(
    (w) =>
      toOver(w) &&
      over.lab() !== null &&
      (isAuto(w.value) || !deepEqual(over.read(w.path), w.value)),
  );
  return { own: changing(record, schema, asRun, own), shared };
}

/** A trial's config writes at any path: `setConfig`, and `setConfigs`, which lands several as one undo step. */
export function useSeveralWrites({
  store,
  trialId,
  instrument,
  schema,
  stored,
  changes,
  ownHistory,
  lastWriteRef,
  gestures: { keyFor },
  over,
  asRun,
  snapshot,
  writeOne,
}: SeveralWritesOptions): {
  setConfig: ConfigWrite;
  setConfigs: (writes: readonly ConfigPathWrite[]) => void;
} {
  const updateTrialState = useStore(store, (s) => s.updateTrialState);
  const updateTrialConfig = useStore(store, (s) => s.updateTrialConfig);

  /** Records one step for writes to `paths`: the trial's settings where `owned`, and `beside` for the rest. */
  const record = useCallback(
    (paths: readonly string[], owned: boolean, beside: Op | undefined): void => {
      const step = (event: string): boolean =>
        owned ? snapshot(event, undefined, beside) : snapshot(event, beside);
      if (!step('config.change')) paths.some((path) => step(`config.change:${path}`));
    },
    [snapshot],
  );

  const setConfigs = useCallback(
    (writes: readonly ConfigPathWrite[]): void => {
      const before = stored();
      if (!before) return;
      const { own, shared } = landing(before, schema, asRun, over, writes);
      const all: ConfigPathWrite[] = [...own, ...shared];
      const [first] = all;
      if (!first) return;
      if (all.length === 1) {
        writeOne(first.path, first.value);
        return;
      }
      const sharedPaths = shared.map((w) => w.path);
      const readShared = (): unknown[] => sharedPaths.map((p) => over.read(p));
      const was = readShared();
      const settings = (r: TrialRecord): unknown =>
        resolveAutoConfig(schema, r.config, new Set(r.auto ?? []));
      const withShared = (r: TrialRecord, values: readonly unknown[]): unknown =>
        sharedPaths.reduce((config, p, i) => withConfigValueAt(config, p, values[i]), settings(r));

      // A step of its own: no gesture before it goes on, and no write after it joins it.
      lastWriteRef.current = null;
      const run = (): void => {
        const beside =
          shared.length > 0
            ? stateOp(was, readShared, (values) => {
                values.forEach((value, i) => {
                  over.write(sharedPaths[i] as string, value);
                });
              })
            : undefined;
        record(
          all.map((w) => w.path),
          own.length > 0,
          beside,
        );
        for (const { path, value, shown } of own) updateTrialConfig(trialId, path, value, shown);
        for (const { path, value } of shared) over.write(path, value);
        const after = stored();
        const handlers = changes();
        if (!after || handlers.length === 0) return;
        const config = withShared(after, readShared());
        const prev = withShared(before, was);
        for (const handler of handlers) handler(config, prev);
      };
      const history = ownHistory();
      if (history?.batch) history.batch('config.change', run, { coalesceKey: keyFor(null) });
      else run();

      // After the batch has closed, as for one write.
      const after = stored();
      if (own.length === 0 || !instrument.onConfigChange || !after) return;
      const next = instrument.onConfigChange(settings(after), settings(before), after.state);
      updateTrialState(trialId, next as never);
    },
    [
      stored,
      schema,
      asRun,
      over,
      writeOne,
      lastWriteRef,
      record,
      updateTrialConfig,
      updateTrialState,
      trialId,
      changes,
      ownHistory,
      keyFor,
      instrument,
    ],
  );

  const setConfig = useCallback<ConfigWrite>(
    (path, value) => {
      const [only, ...rest] = ownedParts(schema, { path, value });
      if (only?.path === path && rest.length === 0) writeOne(path, value);
      else setConfigs([{ path, value }]);
    },
    [schema, writeOne, setConfigs],
  );

  return useMemo(() => ({ setConfig, setConfigs }), [setConfig, setConfigs]);
}
