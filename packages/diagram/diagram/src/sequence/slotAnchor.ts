/**
 * What a drag holds of the row slot it was pressed at, so the slot can be found
 * again in data edited since: the step standing there, or its list's end.
 */
import type { SequenceHit } from './authorPlace';
import { findStep, hasId, placeOf, stepListOf } from './edit';
import type { SequenceData, StepPlace } from './types';

/**
 * Where `was[index]`, told only by its identity, stands in `now`: at the same turn among the places holding that object,
 * or `null` where there are more or fewer of them than there were, since which is which can't be told.
 */
function sameTurn<T>(was: readonly T[], now: readonly T[], index: number): number | null {
  const placesIn = (list: readonly T[]) => list.flatMap((item, i) => (item === was[index] ? [i] : []));
  const [before, after] = [placesIn(was), placesIn(now)];
  return before.length === after.length ? after[before.indexOf(index)] ?? null : null;
}

function listNow(now: SequenceData, fragment: string, sectionId: string | undefined): StepPlace['parent'] | undefined {
  const step = findStep(now.steps, fragment);
  if (step?.kind !== 'fragment' || sectionId === undefined) return undefined;
  const section = step.sections.findIndex(({ id }) => id === sectionId);
  return section < 0 ? undefined : { fragment, section };
}

/**
 * Finds the slot at `place` of the sequence `hit` pressed in that sequence's data as it stands later: before the same
 * step, or at the end of the same list. `null` once the step or its list can no longer be told.
 */
export function slotAnchor(hit: SequenceHit, place: StepPlace): (data: SequenceData) => StepPlace | null {
  const was = stepListOf(hit.data.steps, place.parent);
  const step = was?.[place.index];
  const original = place.parent === null ? null : findStep(hit.data.steps, place.parent.fragment);
  const sectionId = original?.kind === 'fragment' && place.parent !== null ? original.sections[place.parent.section]?.id : undefined;
  return (data) => {
    if (data === hit.data) return place;
    if (step !== undefined && hasId(step)) return placeOf(data.steps, step.id);
    const parent = place.parent === null ? null : listNow(data, place.parent.fragment, sectionId);
    const list = parent === undefined ? null : stepListOf(data.steps, parent);
    if (was === null || parent === undefined || list === null) return null;
    const index = step === undefined ? list.length : sameTurn(was, list, place.index);
    return index === null ? null : { parent, index };
  };
}
