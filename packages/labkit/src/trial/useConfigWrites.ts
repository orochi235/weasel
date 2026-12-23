import { isDev } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { type RefObject, useCallback, useMemo } from 'react';
import { useStore } from 'zustand/react';
import { isAuto } from '../config/auto';
import { applyConfigWrite, resolveAutoConfig } from '../config/autoConfig';
import { writesOver } from '../config/over';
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
}

/** Whether writing `value` at `path` would leave `record` as it is. A write that changes nothing records nothing,
 *  as an edit that would change nothing does nothing. */
function changesNothing(
  record: TrialRecord,
  schema: ResolvedConfig,
  path: string,
  value: unknown,
): boolean {
  const auto = record.auto ?? [];
  const next = applyConfigWrite(schema, record.config, auto, path, value);
  return (
    next.autoPaths === auto &&
    deepEqual(configValueAt(next.config, path), configValueAt(record.config, path))
  );
}

function warnUnknownPath(record: TrialRecord, schema: ResolvedConfig, path: string): void {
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

/** A write to a path the config is drawn over: the lab's `over` takes it, and the handlers hear it as the trial's
 *  own writes are heard, with the shared value at its path on both sides. */
function useOverWrite({
  schema,
  stored,
  changes,
  ownHistory,
  over,
  gestures: { continuing, keyFor, recordWrite },
}: Pick<ConfigWritesOptions, 'schema' | 'stored' | 'changes' | 'ownHistory' | 'over'> & {
  gestures: Pick<ConfigWritesOptions['gestures'], 'continuing' | 'keyFor' | 'recordWrite'>;
}): (path: string, value: unknown, draft: boolean) => void {
  return useCallback(
    (path: string, value: unknown, draft: boolean): void => {
      if (!over.lab()) return;
      const read = () => over.read(path);
      const was = read();
      if (!isAuto(value) && deepEqual(was, value)) return;
      const put = (v: unknown) => over.write(path, v);
      const same = continuing(path);
      const key = keyFor(same);
      const run = (): void => {
        recordWrite(path, draft, same, key, stateOp(was, read, put));
        over.write(path, value);
        const record = stored();
        const handlers = changes();
        if (!record || handlers.length === 0) return;
        const config = resolveAutoConfig(schema, record.config, new Set(record.auto ?? []));
        const now = withConfigValueAt(config, path, read());
        const prev = withConfigValueAt(config, path, was);
        for (const handler of handlers) handler(now, prev);
      };
      const own = ownHistory();
      if (own?.batch) own.batch('config.change', run, { coalesceKey: key });
      else run();
    },
    [over, continuing, keyFor, recordWrite, stored, changes, schema, ownHistory],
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
}: ConfigWritesOptions): { setConfig: ConfigWrite; draftConfig: ConfigWrite } {
  const { version, continuing, keyFor, recordWrite, takeBackIfUnchanged } = gestures;
  const updateTrialState = useStore(store, (s) => s.updateTrialState);
  const updateTrialConfig = useStore(store, (s) => s.updateTrialConfig);

  const applyOver = useOverWrite({
    schema,
    stored,
    changes,
    ownHistory,
    over,
    gestures: { continuing, keyFor, recordWrite },
  });

  const apply = useCallback(
    (path: string, value: unknown, draft: boolean): void => {
      if (writesOver(schema, path)) {
        applyOver(path, value, draft);
        return;
      }
      const before = stored();
      if (!before) return;
      warnUnknownPath(before, schema, path);
      if (changesNothing(before, schema, path, value)) return;
      const same = continuing(path);
      const key = keyFor(same);
      const made: { gesture?: WriteGesture } = {};
      const resolved = (r: TrialRecord): unknown =>
        resolveAutoConfig(schema, r.config, new Set(r.auto ?? []));
      const run = (): void => {
        made.gesture = recordWrite(path, draft, same, key);
        updateTrialConfig(trialId, path, value);
        const after = stored();
        const handlers = changes();
        if (!after || handlers.length === 0) return;
        const config = resolved(after);
        const prev = resolved(before);
        for (const handler of handlers) handler(config, prev);
      };
      const own = ownHistory();
      if (own?.batch) own.batch('config.change', run, { coalesceKey: key });
      else run();
      // After the batch has closed: a state it returns can replace the scene the batch wrote, which
      // closing the batch would otherwise store back over it.
      const after = stored();
      if (instrument.onConfigChange && after) {
        const next = instrument.onConfigChange(resolved(after), resolved(before), after.state);
        updateTrialState(trialId, next as never);
      }
      // The step this write made is its gesture's own, which the next write to the path continues. A write made
      // inside it has replaced the gesture, which then ends here.
      if (made.gesture && lastWriteRef.current === made.gesture) {
        lastWriteRef.current = { ...made.gesture, version: version() };
      }
      if (same) takeBackIfUnchanged();
    },
    [
      stored,
      schema,
      applyOver,
      recordWrite,
      takeBackIfUnchanged,
      updateTrialConfig,
      updateTrialState,
      trialId,
      instrument,
      changes,
      keyFor,
      version,
      continuing,
      ownHistory,
      lastWriteRef,
    ],
  );

  const write = useCallback(
    (path: string, value: unknown, draft: boolean): void => {
      const before = lastWriteRef.current;
      apply(path, value, draft);
      lastWriteRef.current = settledGesture(lastWriteRef.current, before, path, draft);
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
}: Pick<ConfigWritesOptions, 'store' | 'trialId' | 'schema' | 'stored' | 'over'>): ConfigWrite {
  const updateTrialConfig = useStore(store, (s) => s.updateTrialConfig);
  return useCallback(
    (path: string, value: unknown): void => {
      if (writesOver(schema, path)) {
        if (isAuto(value) || !deepEqual(over.read(path), value)) over.write(path, value);
        return;
      }
      const before = stored();
      if (!before) return;
      warnUnknownPath(before, schema, path);
      if (changesNothing(before, schema, path, value)) return;
      updateTrialConfig(trialId, path, value);
    },
    [schema, over, stored, updateTrialConfig, trialId],
  );
}
