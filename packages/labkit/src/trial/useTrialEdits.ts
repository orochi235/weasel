import { useStore } from 'zustand/react';
import type { TargetCanvas } from '../annotations/overlay/canvasTarget';
import type { ResolvedConfig } from '../config/types';
import type { Instrument } from '../instrument/types';
import { undoCapability } from '../instrument/undo';
import type { LabStore } from '../state/store';
import type { TrialRecord } from '../state/types';
import { useHistoryVersion, useMountedHistory } from './trialHistory';
import { useTrialMarks } from './useTrialMarks';
import { useTrialUndo } from './useTrialUndo';
import { useTrialWrites } from './useTrialWrites';

/** What a trial's edits are made against. */
export interface TrialEditSources {
  store: LabStore;
  record: TrialRecord;
  /** As `TrialInfo.mount`. */
  mount: object;
  /** The trial's canvas, for annotations that name it as a target. */
  canvas: TargetCanvas | null;
  instrument: Instrument;
  schema: ResolvedConfig;
  /** The config as the trial ran it, reports laid over (`useTrialConfig`'s `marked`). */
  config: unknown;
  /** Lays the trial's reports over a config a mark is made or judged against (`useTrialConfig`'s `marked`). */
  asRun?: (config: unknown) => unknown;
  /** The marks an instrument's own `AnnotationStorage` loaded. */
  keptMarks: unknown;
  /** The instrument's annotations while the lab shows marks, or undefined. */
  shownMarks: Instrument['annotations'];
}

/**
 * A trial's edits and their undo: the history its instrument mounts, its marks, the writes that snapshot it (`writes`
 * and `snapshot`, which takes a snapshot when the instrument asks for one on an event), and the Undo and Redo over
 * all of them.
 */
export function useTrialEdits({
  store,
  record,
  mount,
  canvas,
  instrument,
  schema,
  config,
  asRun,
  keptMarks,
  shownMarks,
}: TrialEditSources) {
  const updateTrialAnnotations = useStore(store, (s) => s.updateTrialAnnotations);
  const mounted = useMountedHistory();
  const { annotations, provided, moves, targetsChanged } = useTrialMarks({
    lab: store,
    record,
    mount,
    canvas,
    config,
    asRun,
    capability: instrument.annotations,
    keptMarks,
    save: updateTrialAnnotations,
  });
  const { snapshot, ...writes } = useTrialWrites({
    store,
    trialId: record.id,
    instrument,
    schema,
    mounted,
    marks: shownMarks ? annotations : null,
    asRun,
  });

  // Marks are undone through weasel history, not through labkit's snapshot
  // stack — the spec's rule, and the reason a mark scene is the truth.
  const snapshots = useHistoryVersion(record.history);
  const undoBindings = useTrialUndo({
    declaresUndo: undoCapability(instrument) != null,
    marks: shownMarks ? { moves, store: annotations } : null,
    own: mounted.history,
    snapshots,
  });
  return { mounted, annotations, provided, targetsChanged, snapshot, writes, undoBindings };
}
