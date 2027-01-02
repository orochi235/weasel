/**
 * What a drag holds of the row slot it was pressed at, so the slot can be found
 * again in data edited since: the step standing there, or its list's end.
 */
import type { SequenceHit } from './authorPlace';
import { findStep, hasId, placeOf, stepListOf } from './edit';
import type { SeqFragment, SeqStep, SequenceData, StepPlace } from './types';

/**
 * Where `was[index]`, told only by its identity, stands in `now`: at the same turn among the places holding that object,
 * or `null` where there are more or fewer of them than there were, since which is which can't be told.
 */
function sameTurn<T>(was: readonly T[], now: readonly T[], index: number): number | null {
  const placesIn = (list: readonly T[]) => list.flatMap((item, i) => (item === was[index] ? [i] : []));
  const [before, after] = [placesIn(was), placesIn(now)];
  return before.length === after.length ? after[before.indexOf(index)] ?? null : null;
}

const idsOf = (steps: readonly SeqStep[]): string[] => steps.flatMap((s) => (hasId(s) ? [s.id] : []));

/**
 * Which section of `now` section `index` of `was` is: the one with its `steps` array, else the only one holding a step
 * of its own and none of another section's. `null` where no section is it for certain.
 */
function sectionNow(was: SeqFragment, now: SeqFragment, index: number): number | null {
  const same = sameTurn(was.sections.map((s) => s.steps), now.sections.map((s) => s.steps), index);
  if (same !== null) return same;
  const home = new Map(was.sections.flatMap((s, i) => idsOf(s.steps).map((id) => [id, i] as const)));
  const held = now.sections.flatMap((s, i) => {
    const homes = idsOf(s.steps).flatMap((id) => home.get(id) ?? []);
    return homes.length > 0 && homes.every((h) => h === index) ? [i] : [];
  });
  return held.length === 1 ? held[0]! : null;
}

/** The list `parent` names in `was`, as `now` names it; `undefined` where it can't be told or is gone. */
function listNow(was: SequenceData, now: SequenceData, parent: StepPlace['parent']): StepPlace['parent'] | undefined {
  if (parent === null) return null;
  const [before, after] = [findStep(was.steps, parent.fragment), findStep(now.steps, parent.fragment)];
  if (before?.kind !== 'fragment' || after?.kind !== 'fragment') return undefined;
  const section = sectionNow(before, after, parent.section);
  return section === null ? undefined : { fragment: parent.fragment, section };
}

/**
 * Finds the slot at `place` of the sequence `hit` pressed in that sequence's data as it stands later: before the same
 * step, or at the end of the same list. `null` once the step or its list can no longer be told.
 */
export function slotAnchor(hit: SequenceHit, place: StepPlace): (data: SequenceData) => StepPlace | null {
  const was = stepListOf(hit.data.steps, place.parent);
  const step = was?.[place.index];
  return (data) => {
    if (data === hit.data) return place;
    if (step !== undefined && hasId(step)) return placeOf(data.steps, step.id);
    const parent = listNow(hit.data, data, place.parent);
    const list = parent === undefined ? null : stepListOf(data.steps, parent);
    if (was === null || parent === undefined || list === null) return null;
    const index = step === undefined ? list.length : sameTurn(was, list, place.index);
    return index === null ? null : { parent, index };
  };
}
