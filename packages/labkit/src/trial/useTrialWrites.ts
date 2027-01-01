import { useLatest } from '@weasel-js/react';
import { useMemo, useRef } from 'react';
import type { AnnotationsApi } from '../annotations/types';
import type { ConfigPathWrite, ResolvedConfig } from '../config/types';
import type { Instrument } from '../instrument/types';
import type { LabStore } from '../state/store';
import type { TrialConfigChangeHandler } from './trialConfigChange';
import type { MountedTrialHistory } from './trialHistory';
import { type ConfigWrite, useConfigWrites, useShowConfig } from './useConfigWrites';
import { useOverWrites } from './useOverWrites';
import { useSeveralWrites } from './useSeveralWrites';
import { type StateWrite, useStateWrites } from './useStateWrites';
import { type TrialSnapshot, useTrialSnapshot } from './useTrialSnapshot';
import { useWriteGestures } from './useWriteGestures';
import type { WriteGesture } from './writeGesture';

const NO_HISTORY = (): null => null;
const NO_HANDLERS = (): readonly TrialConfigChangeHandler[] => [];

/** What `useTrialWrites` takes. */
export interface TrialWritesOptions {
  store: LabStore;
  trialId: string;
  // biome-ignore lint/suspicious/noExplicitAny: instruments are stored contravariantly; see InstrumentList
  instrument: Instrument<any, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  schema: ResolvedConfig;
  /** The history the instrument handed over with `useTrialHistory`, if any,
   *  which these writes record onto, save and restore. Absent means none. */
  mounted?: Pick<MountedTrialHistory, 'current' | 'history'> &
    Partial<Pick<MountedTrialHistory, 'changes'>>;
  /** The trial's marks, whose edits end a gesture as the trial's own do. Absent means none. */
  marks?: Pick<AnnotationsApi, 'undoStamp'> | null;
  /** Lays the trial's committed reports over a config (`useTrialConfig`'s `marked.asRun`), so a write pinning an auto
   *  object keeps the fields its control showed. Absent, none are. */
  asRun?: (config: unknown) => unknown;
}

/** A trial's writes that its undo history hears. */
export interface TrialWrites {
  /** Record the trial's state and settings for undo, if its instrument
   *  snapshots on `event`. With a history of the instrument's own mounted,
   *  only a settings change is recorded, onto that history: the instrument's
   *  history is what covers its state. True when it recorded. */
  snapshot: TrialSnapshot;
  /** Write the trial's state: snapshots on `state.change`, an entry for each call. A write after drafts is the
   *  state their edit settled on: it joins their entry, ends it, and takes it back where nothing changed. */
  setState: StateWrite;
  /** Write a state an edit is passing through, into an entry that stays open, however long the edit pauses,
   *  until a `setState` settles it or another edit intervenes: a handle's drag is one step. */
  draftState: StateWrite;
  /** Write one config value: snapshots on `config.change` or
   *  `config.change:<path>`, one entry for a run of writes to one path, then runs
   *  the instrument's `onConfigChange` against the stored record and its
   *  `useTrialConfigChange` handlers, inside one step of the instrument's own
   *  history where it has one that batches. A path of
   *  the schema the config is drawn over goes to the lab's `over` instead,
   *  recorded the same way. A write after drafts to the same path is the value
   *  their edit settled on: it joins their entry, and ends it. A value holding settings of both, the whole
   *  config's say, is split between them, as `setConfigs` lands several. */
  setConfig: ConfigWrite;
  /** Write several values as one step, on the lab's `over` or the trial: one undo restores them all, and
   *  `onConfigChange` and the handlers each run once, after the last. An instrument's own history that does not
   *  batch takes a step for the trial's and one for the `over`'s. */
  setConfigs: (writes: readonly ConfigPathWrite[]) => void;
  /** Write a value an edit is passing through, as `setConfig` does, into an entry
   *  that stays open, however long the edit pauses, until a `setConfig` to the
   *  same path settles it or another edit intervenes: a slider's drag is one step. */
  draftConfig: ConfigWrite;
  /** Write one config value that shows the instrument's own data: no undo entry, no `onConfigChange`, no
   *  `useTrialConfigChange` handler, and no end to a gesture in progress. */
  showConfig: ConfigWrite;
}

/** The one place a trial's config is written, and its state where undo hears it, for the settings panel,
 *  chrome contributions, and the instrument's own `ctx` alike. */
export function useTrialWrites({
  store,
  trialId,
  instrument,
  schema,
  mounted,
  marks,
  asRun,
}: TrialWritesOptions): TrialWrites {
  const changes = mounted?.changes?.handlers ?? NO_HANDLERS;
  const ownHistory = mounted?.current ?? NO_HISTORY;
  const marksNow = useLatest(marks ?? null);
  const lastWrite = useRef<WriteGesture | null>(null);
  // Undoing an entry ends the gesture that recorded it, on whichever history holds it, as a restart ends any.
  const { snapshot, stored } = useTrialSnapshot({
    store,
    trialId,
    instrument,
    ownHistory,
    mounted: mounted?.history ?? null,
    onEnd: () => {
      lastWrite.current = null;
    },
  });

  const gestures = useWriteGestures({
    lastWriteRef: lastWrite,
    trialId,
    stored,
    snapshot,
    ownHistory,
    marks: marksNow,
  });
  const { setState, draftState } = useStateWrites({
    store,
    trialId,
    stored,
    snapshot,
    lastWriteRef: lastWrite,
    gestures,
  });
  const over = useOverWrites(schema);
  const { setConfig: writeOne, draftConfig } = useConfigWrites({
    store,
    trialId,
    instrument,
    schema,
    stored,
    changes,
    ownHistory,
    lastWriteRef: lastWrite,
    gestures,
    over,
    asRun,
  });
  const { setConfig, setConfigs } = useSeveralWrites({
    store,
    trialId,
    instrument,
    schema,
    stored,
    changes,
    ownHistory,
    lastWriteRef: lastWrite,
    gestures,
    over,
    asRun,
    snapshot,
    writeOne,
  });
  const showConfig = useShowConfig({ store, trialId, schema, stored, over, asRun });
  return useMemo(
    () => ({ snapshot, setState, draftState, setConfig, setConfigs, draftConfig, showConfig }),
    [snapshot, setState, draftState, setConfig, setConfigs, draftConfig, showConfig],
  );
}
