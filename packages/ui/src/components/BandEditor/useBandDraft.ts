import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import { withSeams, type Band, type RangeEdge } from '@weasel-js/quantity';
import { sameSeams, seamGhost } from './seamGhost';
import type { DraftGhostAt } from './DraftGhost';
import type { RangeEdit } from './RangeEdgeHandle';

/** A drag under way: the bands and range as the pointer has them, which edges it took from where, and the bands
 *  and range it began from, which a commit and the drawn axis are measured against however the caller previewed it. */
export type Draft<T> = {
  bands: Band<T>[];
  range?: [number, number];
  axis?: [number, number];
  ghost: DraftGhostAt;
  from?: Band<T>[];
};

/** What the drafts read, all of it as of this render. Callbacks take untagged bands. */
export interface BandDraftInputs<T> {
  committed: Band<T>[];
  min: number;
  max: number;
  onInput?: (next: Band<T>[]) => void;
  onChange: (next: Band<T>[]) => void;
  onCancel?: () => void;
  onRangeInput?: (min: number, max: number, bands: Band<T>[]) => void;
  onRangeChange?: (min: number, max: number, bands: Band<T>[]) => void;
  /** The editor's root, whose document hears a seam drag released where it began. */
  rootRef: RefObject<HTMLElement | null>;
}

/** `from` with its seams at `seams`, or null where that moves none of them. */
function seamsMoved<T>(from: Band<T>[], seams: number[]): Band<T>[] | null {
  const next = withSeams(from, seams);
  return sameSeams(next, from) ? null : next;
}

/**
 * A band editor's drags: the draft a seam, band or edge drag draws from until it ends, the pointer session an
 * edge drag runs in, and the input, commit and cancel each kind of drag sends.
 */
export function useBandDraft<T>(inputs: BandDraftInputs<T>) {
  const { committed, min, max, onInput, onChange } = inputs;
  const sessionRef = useRef<PointerSession | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);
  useEffect(() => () => { sessionRef.current?.cancel(); unlistenRef.current?.(); }, []);
  const [draft, setDraftState] = useState<Draft<T> | null>(null);
  // Read by the handlers: a second pointermove can land before the render the first one scheduled.
  const draftRef = useRef<Draft<T> | null>(null);
  const setDraft = (next: Draft<T> | null): void => {
    draftRef.current = next;
    setDraftState(next);
  };

  // An edge drag, which a second finger's press leaves to the first, edge or seam: both write the one draft. One
  // canceled puts its preview back.
  const edgeDragging = (): boolean => sessionRef.current?.active === true;
  // Any drag under way, which commits from the bands it began on and so would undo an edit made meanwhile.
  const dragging = (): boolean => edgeDragging() || draftRef.current !== null;
  const drag = (down: ReactPointerEvent<HTMLElement>, onMove: (ev: PointerEvent) => void, onEnd: () => void): void => {
    if (edgeDragging() || (draftRef.current && !draftRef.current.range)) return;
    sessionRef.current = openPointerSession(down.currentTarget, down, {
      onMove,
      onEnd: () => { sessionRef.current = null; setDraft(null); onEnd(); },
      onCancel: () => {
        sessionRef.current = null;
        if (draftRef.current) { inputs.onRangeInput?.(min, max, committed); inputs.onCancel?.(); }
        setDraft(null);
      },
    }, { capture: false });
  };

  // The draft of a seam drag released where it began, which nothing from the slider would drop.
  const dropAtRelease = (): void => {
    if (unlistenRef.current) return;
    const doc = inputs.rootRef.current?.ownerDocument;
    if (!doc) return;
    const end = (): void => {
      unlistenRef.current?.();
      const current = draftRef.current;
      if (current?.from && sameSeams(current.bands, current.from)) setDraft(null);
    };
    doc.addEventListener('pointerup', end);
    doc.addEventListener('pointercancel', end);
    unlistenRef.current = () => {
      doc.removeEventListener('pointerup', end);
      doc.removeEventListener('pointercancel', end);
      unlistenRef.current = null;
    };
  };

  const seamInput = (seams: number[]): void => {
    if (edgeDragging()) return;
    const next = withSeams(committed, seams);
    const current = draftRef.current;
    if (sameSeams(next, current?.bands ?? committed)) return;
    // Back where it began: still a drag, though a release here sends neither onChange nor onCancel.
    if (current && sameSeams(next, current.from ?? committed)) {
      setDraft({ ...current, bands: next });
      dropAtRelease();
      onInput?.(next);
      return;
    }
    const ghost = current?.ghost ?? seamGhost(committed, next, min, max);
    if (!ghost) return;
    setDraft({ bands: next, ghost, from: current?.from ?? committed });
    onInput?.(next);
  };
  const seamCommit = (seams: number[]): void => {
    if (edgeDragging()) return;
    const next = seamsMoved(draftRef.current?.from ?? committed, seams);
    setDraft(null);
    if (next) onChange(next);
  };
  const seamCancel = (): void => {
    if (edgeDragging()) return;
    setDraft(null);
    inputs.onCancel?.();
  };

  const rangeInput = (edge: RangeEdge, edit: RangeEdit<T>): void => {
    const axis = draftRef.current?.axis ?? [min, max];
    setDraft({ bands: edit.bands, range: edit.range, axis, ghost: { at: edge === 'min' ? axis[0] : axis[1] } });
    inputs.onRangeInput?.(edit.range[0], edit.range[1], edit.bands);
  };
  const rangeCommit = (edit: RangeEdit<T>): void => {
    inputs.onRangeChange?.(edit.range[0], edit.range[1], edit.bands);
  };
  const rangeStep = (edit: RangeEdit<T>): void => {
    inputs.onRangeInput?.(edit.range[0], edit.range[1], edit.bands);
    rangeCommit(edit);
  };

  // A caller given the preview (`onInput`, or `onRangeInput` for an edge) owns it and is drawn; otherwise the drag
  // is. An edge drag keeps the axis it began on either way.
  const ownsPreview = draft?.range ? !!inputs.onRangeInput : !!onInput;
  const drawn: { bands: Band<T>[]; axis: [number, number]; range?: [number, number] } = {
    bands: ownsPreview || !draft ? committed : draft.bands,
    axis: draft?.axis ?? [min, max],
    range: draft?.range && (ownsPreview ? [min, max] : draft.range),
  };

  return { draft, drawn, dragging, drag, seamInput, seamCommit, seamCancel, rangeInput, rangeCommit, rangeStep };
}
