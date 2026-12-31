import { useLatest } from '@weasel-js/react';
import { createEmitter, deepEqual } from '@weasel-js/registry';
import { onLeave } from '@weasel-js/storage';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { declaredTargets, type TargetCanvas } from '../annotations/overlay/canvasTarget';
import { withoutMarkHistory } from '../annotations/records/history';
import { useRegisterTrialMarks } from '../annotations/records/labMarkStores';
import { loadAnnotations } from '../annotations/records/store';
import type {
  AnnotationsApi,
  AnnotationsCapability,
  AnnotationTargetInfo,
} from '../annotations/types';
import { onTrialRestart } from '../state/trialRestarts';
import type { TrialRecord } from '../state/types';

type MarkStore = ReturnType<typeof loadAnnotations>;

/** What `useTrialMarks` takes. */
export interface TrialMarksOptions {
  /** The lab store, whose restarts of this trial start its mark history afresh. */
  lab: object;
  record: TrialRecord;
  /** As `TrialInfo.mount`. */
  mount: object;
  /** The trial's canvas, for a capability that names it as a target. */
  canvas?: TargetCanvas | null;
  /** The trial's config as it ran, which `targets` and an export read. */
  config: unknown;
  /** Lays the trial's reports over a config handed to the store (`AnnotationStoreOptions.asRun`). */
  asRun?: (config: unknown) => unknown;
  capability: AnnotationsCapability | undefined;
  /** The marks an instrument's own `AnnotationStorage` loaded. */
  keptMarks: unknown;
  /** Keep the marks in the trial's record, where the instrument keeps none. */
  save: (trialId: string, doc: unknown) => void;
}

/** A trial's marks. */
export interface TrialMarks {
  annotations: MarkStore;
  /** `annotations`, with a `subscribe` that also fires when what its targets
   *  and config answer from has committed. */
  provided: AnnotationsApi;
  /** Whether the mark history can step each way. */
  moves: { undo: boolean; redo: boolean };
  /** Tell `provided`'s subscribers that what `targets` answers from changed outside React: a target's element
   *  attached, resized or scrolled. */
  targetsChanged: () => void;
}

const sameMarks = (a: unknown, b: unknown): boolean => deepEqual(a, b, { undefinedAsAbsent: true });

/**
 * A trial's mark store: built from where the marks were kept, saved back on a
 * debounce, and built again when the record's marks change under it — another
 * tab's write, which this tab's next save would otherwise erase.
 */
export function useTrialMarks({
  lab,
  record,
  mount,
  canvas,
  config,
  asRun,
  capability: annotationsCap,
  keptMarks,
  save,
}: TrialMarksOptions): TrialMarks {
  // The capability's own `targets` thunk, re-read on every call: a target
  // resizing or gaining a dependency must not need the store rebuilt. Held in
  // a ref because the store closes over it.
  const targetsRef = useLatest((): readonly AnnotationTargetInfo[] =>
    annotationsCap
      ? declaredTargets(
          annotationsCap,
          record.state,
          config,
          { id: record.id, mount, view: record.view },
          canvas,
        )
      : [],
  );
  // Read through refs for the same reason `targets` is: an export must draw
  // against the config the trial holds now.
  const configRef = useLatest(config);
  // The instrument can be swapped under a live trial, so the capability is read at use too.
  const capRef = useLatest(annotationsCap);
  const build = (doc: unknown): MarkStore =>
    loadAnnotations(doc, () => targetsRef.current(), {
      meaning: () => capRef.current?.meaning,
      config: () => configRef.current,
      asRun,
      onCapture: (result) => capRef.current?.onCapture?.(result),
      selection: () => capRef.current?.selection,
    });

  const owner = annotationsCap?.storage;
  const ownsStorage = owner !== undefined;
  // Seeded from wherever the marks were kept: the instrument's own store if it
  // declared one, else this trial's slot, which `from` remembers. `owner` is that store.
  const [held, setHeld] = useState(() => ({
    store: build(ownsStorage ? keptMarks : record.annotations),
    from: record.annotations,
    owner,
  }));
  const saved = useRef<unknown>(undefined);
  let annotations = held.store;
  if (owner !== held.owner) {
    // The instrument moved its marks to other storage under the live trial: open that storage's.
    annotations = build(ownsStorage ? keptMarks : record.annotations);
    setHeld({ store: annotations, from: record.annotations, owner });
  } else if (!ownsStorage && record.annotations !== held.from) {
    // A write that changed no mark keeps the store, and its undo history with it.
    const own =
      record.annotations === saved.current || sameMarks(record.annotations, annotations.toJSON());
    if (!own) annotations = build(record.annotations);
    setHeld({ store: annotations, from: record.annotations, owner });
  }

  // Chrome reads the store while it renders — a mark list, the export menu,
  // the overview — and the store reads the refs above, which hold the last
  // commit. So once a change to them commits, those readers are told to read
  // again. Through the context's `subscribe` alone: the store's own would have
  // the debounce below save marks that did not change.
  const inputsCommitted = useRef(createEmitter());
  const commits = useRef(0);
  const targetsChanged = useCallback(() => {
    commits.current += 1;
    inputsCommitted.current.emit();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: these are what `targets` and `config` answer from — the signal, not values this reads
  useLayoutEffect(() => {
    targetsChanged();
  }, [targetsChanged, record.state, record.view, config, annotationsCap]);
  const provided = useMemo<AnnotationsApi>(
    () => ({
      ...annotations,
      subscribe: (fn) => {
        const off = annotations.subscribe(fn);
        const offCommitted = inputsCommitted.current.subscribe(fn);
        return () => {
          off();
          offCommitted();
        };
      },
      version: () => annotations.version() + commits.current,
    }),
    [annotations],
  );

  const keep = (doc: unknown): void => {
    saved.current = doc;
    save(record.id, doc);
  };
  useSavedMarks(annotations, annotationsCap, keep);

  // Rebuilt from the live marks, not the record's, which can lag them by the save debounce.
  const restart = useLatest((): void => {
    const doc = withoutMarkHistory(annotations.toJSON());
    if (annotationsCap?.storage) annotationsCap.storage.save(doc as never);
    else keep(doc);
    setHeld({ store: build(doc), from: ownsStorage ? record.annotations : doc, owner });
  });
  useEffect(
    () => onTrialRestart(lab, record.id, () => restart.current()),
    [lab, record.id, restart],
  );

  const markMoves = useMarkMoves(annotations, annotationsCap !== undefined);

  const meaning = useCallback(() => capRef.current?.meaning, [capRef]);
  useRegisterTrialMarks(record.id, annotationsCap ? provided : null, meaning);
  return { annotations, provided, moves: markMoves, targetsChanged };
}

/**
 * Whether `annotations`' history can step each way, while `shown`. Set only when the pair flips, which is rare:
 * bumping React state on every scene notification would re-render the trial on every frame of a drag, which is the
 * thing the save debounce exists to avoid.
 */
function useMarkMoves(annotations: MarkStore, shown: boolean): { undo: boolean; redo: boolean } {
  const [moves, setMoves] = useState({ undo: false, redo: false });
  useEffect(() => {
    if (!shown) return;
    const read = (): void => {
      const next = { undo: annotations.canUndo(), redo: annotations.canRedo() };
      setMoves((prev) => (prev.undo === next.undo && prev.redo === next.redo ? prev : next));
    };
    read();
    return annotations.subscribe(read);
  }, [annotations, shown]);
  return moves;
}

/**
 * Save `annotations` on a trailing debounce rather than per notification: a
 * scene mutates every frame of a drag, and a zustand write per frame re-renders
 * every trial in the lab. The flushes on unmount and on the page hiding are not
 * optimizations — the last mark before a trial or the page closes is otherwise lost.
 */
function useSavedMarks(
  annotations: MarkStore,
  annotationsCap: AnnotationsCapability | undefined,
  keep: (doc: unknown) => void,
): void {
  const keepRef = useLatest(keep);
  const held = useLatest(annotations);
  const owner = useLatest(annotationsCap?.storage);
  useEffect(() => {
    if (!annotationsCap) return;
    // Where the marks were kept as they were edited, which their save goes to even once other storage replaces it.
    const storage = annotationsCap.storage;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let dirty = false;
    const flush = (): void => {
      if (!dirty) return;
      dirty = false;
      const doc = annotations.toJSON();
      if (storage) storage.save(doc as never);
      else keepRef.current(doc);
    };
    // Captured, so it runs ahead of the lab storage's own flush on the same event.
    const stopLeave = onLeave(
      () => {
        if (timer) clearTimeout(timer);
        timer = null;
        flush();
      },
      { capture: true },
    );
    const off = annotations.subscribe(() => {
      dirty = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        flush();
      }, 250);
    });
    return () => {
      off();
      stopLeave();
      if (timer) clearTimeout(timer);
      // A store the record's marks replaced lost to that write, unsaved marks and all; one replaced because its
      // marks moved to other storage still saves to its own.
      // eslint-disable-next-line react-hooks/exhaustive-deps -- read at cleanup on purpose: by then it is the store that took this one's place
      if (held.current === annotations || owner.current !== storage) flush();
    };
  }, [annotations, annotationsCap, keepRef, held, owner]);
}
