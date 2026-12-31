import type { LabMarkEntry } from '../records/labMarkStores';
import type { Annotation, AnnotationMeaning, AnnotationsApi } from '../types';
import { type MarkStyleField, markTakes, selectionStyle } from './selectionStyle';

/** A selected mark and the trial store holding it. */
export interface Selected {
  store: AnnotationsApi;
  mark: Annotation;
}

/** A selection the palette restyles, in one trial, with that trial's vocabulary. */
export interface PaletteSelection {
  trialId: string;
  marks: Selected[];
  meaning: AnnotationMeaning | undefined;
}

/** The selection the palette restyles: one trial's, since each trial keeps its own undo history. With marks selected
 *  in several trials, the focused trial's, else the first in the lab's order. */
export function selectionToRestyle(
  entries: readonly LabMarkEntry[],
  focusedTrialId: string | null,
): PaletteSelection | null {
  let first: LabMarkEntry | null = null;
  let firstMarks: Selected[] = [];
  for (const entry of entries) {
    const { trialId, store } = entry;
    const marks: Selected[] = [];
    for (const id of store.selection()) {
      const mark = store.get(id);
      if (mark) marks.push({ store, mark });
    }
    if (marks.length === 0) continue;
    if (trialId === focusedTrialId) return { trialId, marks, meaning: entry.meaning() };
    if (first === null) {
      first = entry;
      firstMarks = marks;
    }
  }
  return first && { trialId: first.trialId, marks: firstMarks, meaning: first.meaning() };
}

/** The bar for Select's selection: its marks' style, restyling every mark that takes the field edited. */
export function selectionBar(
  selection: PaletteSelection | null,
  gesture: (field: string, scope: string) => string,
) {
  const selected = selection?.marks ?? [];
  const meaning = selection?.meaning;
  const style = selectionStyle(
    selected.map((s) => s.mark),
    meaning,
  );
  if (!style) return null;
  // The trial too: two trials restored from one save hold the same mark ids.
  const scope = JSON.stringify([selection?.trialId, selected.map((s) => s.mark.id)]);
  return {
    label: selected.length === 1 ? 'Mark' : `${selected.length} marks`,
    schema: style.schema,
    values: style.values,
    mixed: style.mixed,
    onChange: (path: string, value: unknown) => {
      const field = path as MarkStyleField;
      const coalesceKey = gesture(field, scope);
      for (const { store, mark } of selected) {
        if (markTakes(mark, field, meaning))
          store.update(mark.id, { [field]: value }, { coalesceKey });
      }
    },
  };
}
