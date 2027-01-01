import { useInsertionEffect, useRef, useState } from 'react';
import type { Band, RangeEdge } from '@weasel-js/quantity';
import { editRun, type ControlDragRun, type ControlRelease } from '@weasel-js/routing';
import { deepEqual } from '@weasel-js/registry';
import type { Edit, EditCallbacks, EditPart } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import { seamGhost } from './seamGhost';
import type { DraftGhostAt } from './DraftGhost';
import type { BandStructure } from './retag';
import type { RangeEdit } from './RangeEdgeHandle';

/** What a band editor's edits change: its bands, and the range they divide. */
interface BandState<T> {
  bands: Band<T>[];
  structure?: BandStructure;
  min: number;
  max: number;
}

/** The range's ends and every seam between them, which an edge moves together. */
interface RangePart {
  range: [number, number];
  seams: number[];
}

/** A drag as it is drawn: what it left behind, and for an edge the axis it began on, which the drag keeps. */
interface DrawnDrag {
  edit: Edit<unknown>;
  ghost: DraftGhostAt | null;
  axis?: [number, number];
}

/** What the edits read, all of it as of this render. Callbacks take untagged bands. */
export interface BandEditInputs<T> {
  committed: Band<T>[];
  min: number;
  max: number;
  refuses: boolean;
  onInput?: (next: Band<T>[], structure?: BandStructure) => void;
  onChange: (next: Band<T>[], structure?: BandStructure) => void;
  onCancel?: () => void;
  onRangeInput?: (min: number, max: number, bands: Band<T>[]) => void;
  onRangeChange?: (min: number, max: number, bands: Band<T>[]) => void;
}

function writeSeams<T>({ bands, min, max }: BandState<T>, moved: readonly number[], seams: number[]): Band<T>[] {
  let lower = min;
  let upper = max;
  let nextFixed = 0;
  let at = 0;
  return bands.map((band, i) => {
    if (moved[at] !== i - 1) {
      lower = band.from;
      return band;
    }
    if (nextFixed <= i) {
      let end = at + 1;
      while (moved[end] === i - 1 + end - at) end++;
      nextFixed = i + end - at;
      upper = bands[nextFixed]?.from ?? max;
    }
    lower = Math.max(lower, Math.min(upper, seams[at++]!));
    return { ...band, from: lower };
  });
}

/** The seams named in `moved`, each by its place in the list of seams. Gone once the number of bands changes. */
function seamsPart<T>(count: number, moved: readonly number[]): EditPart<BandState<T>, number[]> {
  return {
    read: ({ bands }) => (bands.length === count ? moved.map((k) => bands[k + 1]!.from) : undefined),
    write: (state, seams) => ({
      ...state,
      bands: writeSeams(state, moved, seams),
    }),
  };
}

function rangePart<T>(count: number): EditPart<BandState<T>, RangePart> {
  return {
    read: ({ bands, min, max }) => (bands.length === count ? { range: [min, max], seams: bands.slice(1).map((b) => b.from) } : undefined),
    write: ({ bands }, { range, seams }) => ({
      min: range[0], max: range[1], bands: bands.map((band, i) => ({ ...band, from: i === 0 ? range[0] : seams[i - 1]! })),
    }),
  };
}

const rangeOf = <T>({ range, bands }: RangeEdit<T>): RangePart => ({ range, seams: bands.slice(1).map((b) => b.from) });

/**
 * A band editor's edits, one at a time: of the seams, which the strip's slider drags and steps, and of the range, which
 * its end handles do. `drawn` is what to draw while one runs, and `drag` what it left a mark of.
 */
export function useBandEdits<T>(inputs: BandEditInputs<T>) {
  const { committed, min, max } = inputs;
  // Which callbacks the open edit reports to: an edge's go to `onRangeInput` and `onRangeChange`. Getters, since each
  // pair may or may not have a preview, and which is asked is not known until the edit is.
  const ofRange = useRef(false);
  const rangeAvailable = useRef(false);
  useInsertionEffect(() => { rangeAvailable.current = inputs.onRangeChange !== undefined; });
  const { onInput, onChange, onCancel, onRangeInput, onRangeChange } = inputs;
  const callbacks: EditCallbacks<BandState<T>> = {
    get onInput() {
      if (ofRange.current) return onRangeInput && ((next: BandState<T>) => onRangeInput(next.min, next.max, next.bands));
      return onInput && ((next: BandState<T>) => onInput(next.bands, next.structure));
    },
    onChange: (next) => (ofRange.current ? onRangeChange?.(next.min, next.max, next.bands) : onChange(next.bands, next.structure)),
    onCancel,
  };
  const { shown, edits } = useControlEdits<BandState<T>>({ bands: committed, min, max }, callbacks, { refuses: inputs.refuses });
  const [began, setBegan] = useState<DrawnDrag | null>(null);
  const drag = began?.edit.open ? began : null;

  // The slider sends every seam. An edit is of the ones its first input moved, so the rest stay the caller's.
  const moved = useRef<{ seams: number[]; edit: Edit<number[]> | null } | null>(null);
  const strip = edits.nested<number[]>('seams', () => {
    const seams = moved.current!.seams;
    const edit = edits.begin(seamsPart<T>(committed.length, seams));
    if (edit) ofRange.current = false;
    moved.current!.edit = edit;
    return edit;
  });
  const movedOf = (seams: number[]): number[] | null => {
    if (moved.current === null) {
      const changed = seams.flatMap((at, k) => (at === committed[k + 1]?.from ? [] : [k]));
      if (changed.length === 0) return null;
      moved.current = { seams: changed, edit: null };
    }
    return moved.current.seams.map((k) => seams[k]!);
  };
  const seamInput = (seams: number[]): void => {
    const next = movedOf(seams);
    const open = moved.current?.edit;
    if (next === null || (open?.open && deepEqual(next, open.now()))) return;
    strip.onInput(next);
    const { edit, seams: which } = moved.current!;
    if (open || !edit) return;
    const { bands } = seamsPart<T>(committed.length, which).write({ bands: committed, min, max }, next);
    setBegan({ edit: edit as unknown as Edit<unknown>, ghost: seamGhost(committed, bands, min, max) });
  };
  const seamCommit = (seams: number[]): void => {
    const next = movedOf(seams);
    if (next) strip.onChange(next);
    moved.current = null;
  };
  const seamCancel = (): void => {
    strip.onCancel();
    moved.current = null;
  };

  const beginRange = (): Edit<RangePart> | null => {
    const edit = edits.begin(rangePart<T>(committed.length));
    if (edit) ofRange.current = true;
    return edit;
  };
  /** Follows a range edge, reading its placement again at release so updated limits apply. `place` measures from where
   *  the edit begins, read at each placement: a press that canceled another drag comes before the render that puts that
   *  drag's range back. */
  const rangeRun = (edge: RangeEdge, place: (from: RangeEdit<T>, clientX: number, alt: boolean) => RangeEdit<T> | null): ControlDragRun | null => {
    const edit = beginRange();
    if (!edit) return null;
    let drawn = false;
    let base: { of: RangePart; from: RangeEdit<T> } | null = null;
    const atPoint = (x: number, alt: boolean): RangePart | null => {
      const of = edit.from;
      if (base?.of !== of) {
        const { bands } = rangePart<T>(committed.length).write({ bands: committed, min, max }, of);
        base = { of, from: { range: of.range, bands } };
      }
      const to = place(base.from, x, alt);
      if (to === null) return null;
      const next = rangeOf(to);
      if (!drawn && deepEqual(next, of)) return null;
      if (!drawn) setBegan({ edit: edit as unknown as Edit<unknown>, ghost: { at: of.range[edge === 'min' ? 0 : 1] }, axis: of.range });
      drawn = true;
      return next;
    };
    return editRun(edit, (at, { modifiers }) => atPoint(at.x, modifiers.alt), {
      live: () => rangeAvailable.current,
      released: ({ at, ctx }: ControlRelease) => atPoint(at.x, ctx.modifiers.alt),
    });
  };
  const rangeStep = (to: RangeEdit<T>): void => beginRange()?.commit(rangeOf(to));

  const bandStep = (bands: Band<T>[], structure?: BandStructure): void => {
    if (edits.active) return;
    ofRange.current = false;
    edits.step({ bands, min, max, structure });
  };

  const drawn: { bands: Band<T>[]; axis: [number, number]; range?: [number, number] } = {
    bands: shown.bands,
    axis: drag?.axis ?? [min, max],
    range: drag?.axis && [shown.min, shown.max],
  };
  return { drag, drawn, bandStep, editing: () => edits.active, seamInput, seamCommit, seamCancel, rangeRun, rangeStep };
}
