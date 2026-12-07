import type { LabMarkEntry } from './labMarkStores';
import { type MarkStyleField, markHasField, selectionStyle } from './selectionStyle';
import type { Annotation, AnnotationsApi } from './types';

/** A selected mark and the trial store holding it. */
export interface Selected {
  store: AnnotationsApi;
  mark: Annotation;
}

/** The selection the palette restyles: one trial's, since each trial keeps its own undo history. With marks selected
 *  in several trials, the focused trial's, else the first in the lab's order. */
export function selectionToRestyle(
  entries: readonly LabMarkEntry[],
  focusedTrialId: string | null,
): { trialId: string; marks: Selected[] } | null {
  let first: { trialId: string; marks: Selected[] } | null = null;
  for (const { trialId, store } of entries) {
    const marks: Selected[] = [];
    for (const id of store.selection()) {
      const mark = store.get(id);
      if (mark) marks.push({ store, mark });
    }
    if (marks.length === 0) continue;
    if (trialId === focusedTrialId) return { trialId, marks };
    first ??= { trialId, marks };
  }
  return first;
}

/** The bar for Select's selection: its marks' style, restyling every mark that has the field edited. */
export function selectionBar(
  selection: { trialId: string; marks: Selected[] } | null,
  gesture: (field: string, scope: string) => string,
) {
  const selected = selection?.marks ?? [];
  const style = selectionStyle(selected.map((s) => s.mark));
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
        if (markHasField(mark.kind, field))
          store.update(mark.id, { [field]: value }, { coalesceKey });
      }
    },
  };
}
