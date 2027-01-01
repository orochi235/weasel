import { isDev } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { type RefObject, useCallback, useMemo } from 'react';
import { useStore } from 'zustand/react';
import { isAuto } from '../config/auto';
import { resolveAutoConfig } from '../config/autoConfig';
import { applyConfigWrite } from '../config/configWrite';
import { ownedParts, writesOver } from '../config/overOwner';
import { configValueAt, hasConfigPath, schemaNodeAt, withConfigValueAt } from '../config/path';
import type { ResolvedConfig } from '../config/types';
import type { Instrument } from '../instrument/types';
import type { LabStore } from '../state/store';
import type { TrialRecord } from '../state/types';
import { stateOp } from '../undo/stateOp';
import type { TrialConfigChangeHandler } from './trialConfigChange';
import type { TrialHistorySource } from './trialHistory';
import type { OverWrites } from './useOverWrites';
import type { useWriteGestures } from './useWriteGestures';
import { settledGesture, type WriteGesture } from './writeGesture';

/** A write of one of a trial's config values, by dotted path. */
export type ConfigWrite = (path: string, value: unknown) => void;

/** What `useConfigWrites` reads. */
export interface ConfigWritesOptions {
  store: LabStore;
  trialId: string;
  // biome-ignore lint/suspicious/noExplicitAny: instruments are stored contravariantly; see InstrumentList
  instrument: Instrument<any, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  schema: ResolvedConfig;
  stored: () => TrialRecord | undefined;
  /** The handlers the trial's descendants hear config changes with. */
  changes: () => readonly TrialConfigChangeHandler[];
  ownHistory: () => TrialHistorySource | null;
  /** The gesture the trial's last write began or continued, which these read and replace. */
  lastWriteRef: RefObject<WriteGesture | null>;
  gestures: ReturnType<typeof useWriteGestures>;
  /** The trial's reads and writes of the lab's `over`. */
  over: OverWrites;
  /** Lays the trial's committed reports over a config (`useTrialConfig`'s `marked.asRun`). Absent, none are. */
  asRun?: (config: unknown) => unknown;
}

/** What `record` shows: its config resolved against the trial's schema, with what the instrument reported laid
 *  over that. A write seeds an auto object it pins from this, so the check and the store write read one value. */
export function shownOf(
  record: TrialRecord,
  schema: ResolvedConfig,
  asRun: ((config: unknown) => unknown) | undefined,
): unknown {
  let resolved: unknown;
  try {
    resolved = resolveAutoConfig(schema, record.config, new Set(record.auto ?? []));
  } catch {
    // A cycle among the resolvers: the write lands over the raw value.
    return undefined;
  }
  return asRun ? asRun(resolved) : resolved;
}

/** Whether writing `value` at `path` would leave `record` as it is. A write that changes nothing records nothing,
 *  as an edit that would change nothing does nothing. */
export function changesNothing(
  record: TrialRecord,
  schema: ResolvedConfig,
  path: string,
  value: unknown,
  shown: unknown,
): boolean {
  const auto = record.auto ?? [];
  const next = applyConfigWrite(schema, record.config, auto, path, value, shown);
  return (
    next.autoPaths === auto &&
    deepEqual(configValueAt(next.config, path), configValueAt(record.config, path))
  );
}

export function warnUnknownPath(record: TrialRecord, schema: ResolvedConfig, path: string): void {
  if (
    isDev() &&
    !hasConfigPath(record.config as Record<string, unknown>, path) &&
    schemaNodeAt(schema.group, path) === undefined
  ) {
    console.warn(
      `[labkit] setConfig: unknown path "${path}" for instrument "${record.instrumentName}"`,
    );
  }
}

/** How a write's step is recorded: what `recordWrite` takes beside the gesture. */
type RecordedAs = Parameters<ConfigWritesOptions['gestures']['recordWrite']>[4];

/**
 * Runs one config write's gesture: continues the last one or begins one, records its step and runs `body` inside
 * the instrument's batch where it has one, then `afterBatch`. Once the batch has closed it restamps the gesture,
 * while it is still the one this write made, so the next write to the path continues it; and a write that
 * continued a gesture takes back its step if it brought it back where it started. Every config write, the trial's
 * own and the lab's `over`'s, goes through this.
 */
function useConfigGesture({
  ownHistory,
  lastWriteRef,
  gestures: { version, continuing, keyFor, recordWrite, takeBackIfUnchanged },
}: Pick<ConfigWritesOptions, 'ownHistory' | 'lastWriteRef' | 'gestures'>) {
  return useCallback(
    (
      path: string,
      draft: boolean,
      body: () => void,
      { as, afterBatch }: { as?: RecordedAs; afterBatch?: () => void } = {},
    ): void => {
      const same = continuing(path);
      const key = keyFor(same);
      const made: { gesture?: WriteGesture } = {};
      const run = (): void => {
        made.gesture = recordWrite(path, draft, same, key, as);
        body();
      };
      const own = ownHistory();
      if (own?.batch) own.batch('config.change', run, { coalesceKey: key });
      else run();
      afterBatch?.();
      // A write made inside the batch has replaced the gesture, which then ends here.
      if (made.gesture && lastWriteRef.current === made.gesture) {
        lastWriteRef.current = { ...made.gesture, version: version() };
      }
      if (same) takeBackIfUnchanged();
    },
    [continuing, keyFor, recordWrite, ownHistory, lastWriteRef, version, takeBackIfUnchanged],
  );
}

/** A write to a path the config is drawn over: the lab's `over` takes it, and the handlers hear it as the trial's
 *  own writes are heard, with the shared value at its path on both sides. */
function useOverWrite({
  schema,
  stored,
  changes,
  over,
  gesture,
}: Pick<ConfigWritesOptions, 'schema' | 'stored' | 'changes' | 'over'> & {
  gesture: ReturnType<typeof useConfigGesture>;
}): (path: string, value: unknown, draft: boolean) => void {
  return useCallback(
    (path: string, value: unknown, draft: boolean): void => {
      if (!over.lab()) return;
      const read = () => over.read(path);
      const was = read();
      if (!isAuto(value) && deepEqual(was, value)) return;
      const put = (v: unknown) => over.write(path, v);
      const as = { op: stateOp(was, read, put), back: () => deepEqual(read(), was) };
      gesture(
        path,
        draft,
        () => {
          over.write(path, value);
          const record = stored();
          const handlers = changes();
          if (!record || handlers.length === 0) return;
          const config = resolveAutoConfig(schema, record.config, new Set(record.auto ?? []));
          const now = withConfigValueAt(config, path, read());
          const prev = withConfigValueAt(config, path, was);
          for (const handler of handlers) handler(now, prev);
        },
        { as },
      );
    },
    [over, gesture, stored, changes, schema],
  );
}

/** A trial's recorded config writes: what `TrialWrites` documents as `setConfig` and `draftConfig`. */
export function useConfigWrites({
  store,
  trialId,
  instrument,
  schema,
  stored,
  changes,
  ownHistory,
  lastWriteRef,
  gestures,
  over,
  asRun,
}: ConfigWritesOptions): { setConfig: ConfigWrite; draftConfig: ConfigWrite } {
  const updateTrialState = useStore(store, (s) => s.updateTrialState);
  const updateTrialConfig = useStore(store, (s) => s.updateTrialConfig);

  const gesture = useConfigGesture({ ownHistory, lastWriteRef, gestures });
  const applyOver = useOverWrite({ schema, stored, changes, over, gesture });

  const apply = useCallback(
    (path: string, value: unknown, draft: boolean): void => {
      if (writesOver(schema, path)) {
        applyOver(path, value, draft);
        return;
      }
      const before = stored();
      if (!before) return;
      warnUnknownPath(before, schema, path);
      const shown = shownOf(before, schema, asRun);
      if (changesNothing(before, schema, path, value, shown)) return;
      const resolved = (r: TrialRecord): unknown =>
        resolveAutoConfig(schema, r.config, new Set(r.auto ?? []));
      gesture(
        path,
        draft,
        () => {
          updateTrialConfig(trialId, path, value, shown);
          const after = stored();
          const handlers = changes();
          if (!after || handlers.length === 0) return;
          const config = resolved(after);
          const prev = resolved(before);
          for (const handler of handlers) handler(config, prev);
        },
        {
          // After the batch has closed: a state it returns can replace the scene the batch wrote, which
          // closing the batch would otherwise store back over it.
          afterBatch: () => {
            const after = stored();
            if (!instrument.onConfigChange || !after) return;
            const next = instrument.onConfigChange(resolved(after), resolved(before), after.state);
            updateTrialState(trialId, next as never);
          },
        },
      );
    },
    [
      stored,
      schema,
      applyOver,
      gesture,
      updateTrialConfig,
      updateTrialState,
      trialId,
      instrument,
      changes,
      asRun,
    ],
  );

  const write = useCallback(
    (path: string, value: unknown, draft: boolean): void => {
      const before = lastWriteRef.current;
      apply(path, value, draft);
      lastWriteRef.current = settledGesture(lastWriteRef.current, before, draft);
    },
    [apply, lastWriteRef],
  );
  return useMemo(
    () => ({
      setConfig: (path: string, value: unknown) => write(path, value, false),
      draftConfig: (path: string, value: unknown) => write(path, value, true),
    }),
    [write],
  );
}

/** `TrialWrites.showConfig` for trial `trialId`: the write `setConfig` makes, recording nothing and running nothing. */
export function useShowConfig({
  store,
  trialId,
  schema,
  stored,
  over,
  asRun,
}: Pick<
  ConfigWritesOptions,
  'store' | 'trialId' | 'schema' | 'stored' | 'over' | 'asRun'
>): ConfigWrite {
  const updateTrialConfig = useStore(store, (s) => s.updateTrialConfig);
  return useCallback(
    (at: string, whole: unknown): void => {
      for (const { path, value } of ownedParts(schema, { path: at, value: whole })) {
        if (writesOver(schema, path)) {
          if (isAuto(value) || !deepEqual(over.read(path), value)) over.write(path, value);
          continue;
        }
        const before = stored();
        if (!before) return;
        warnUnknownPath(before, schema, path);
        const shown = shownOf(before, schema, asRun);
        if (!changesNothing(before, schema, path, value, shown))
          updateTrialConfig(trialId, path, value, shown);
      }
    },
    [schema, over, stored, updateTrialConfig, trialId, asRun],
  );
}
