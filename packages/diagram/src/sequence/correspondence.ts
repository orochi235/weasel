import { stepListOf } from './edit';
import type { SeqSection, SeqStep, SequenceData, StepPlace } from './types';

type List = readonly SeqStep[];
type SectionPairs = ReadonlyMap<number, number>;

function uniquePairs<T, K>(
  before: readonly T[], after: readonly T[], pairs: Map<number, number>, keyOf: (item: T, index: number) => K | undefined,
): void {
  const used = new Set(pairs.values());
  const group = (items: readonly T[], taken: { has(index: number): boolean }) => {
    const groups = new Map<K, number[]>();
    items.forEach((item, index) => {
      if (taken.has(index)) return;
      const key = keyOf(item, index);
      if (key !== undefined) groups.set(key, [...(groups.get(key) ?? []), index]);
    });
    return groups;
  };
  const next = group(after, used);
  for (const [key, indexes] of group(before, pairs)) {
    const matches = next.get(key);
    if (indexes.length === 1 && matches?.length === 1) pairs.set(indexes[0]!, matches[0]!);
  }
}

const stepId = (step: SeqStep) => 'id' in step ? step.id : undefined;

function pairSections(before: readonly SeqSection[], after: readonly SeqSection[]): SectionPairs {
  const pairs = new Map<number, number>();
  uniquePairs(before, after, pairs, (section) => section);
  uniquePairs(before, after, pairs, (section) => {
    const ids = section.steps.flatMap((step) => stepId(step) ?? []).sort();
    return ids.length === 0 ? undefined : JSON.stringify(ids);
  });
  uniquePairs(before, after, pairs, (section) => section.label);
  const used = new Set(pairs.values());
  const old = before.flatMap((_, index) => pairs.has(index) ? [] : [index]);
  const next = after.flatMap((_, index) => used.has(index) ? [] : [index]);
  if (old.length === next.length) old.forEach((index, k) => pairs.set(index, next[k]!));
  return pairs;
}

function markGroups(list: List, pairedIds: ReadonlySet<string>, taken: { has(index: number): boolean }): Map<string, number[]> {
  const next = new Map<number, string | undefined>();
  let anchor: string | undefined;
  for (let index = list.length - 1; index >= 0; index--) {
    const id = stepId(list[index]!);
    if (id !== undefined && pairedIds.has(id)) anchor = id;
    else next.set(index, anchor);
  }
  const groups = new Map<string, number[]>();
  anchor = undefined;
  list.forEach((step, index) => {
    if ('id' in step) {
      if (pairedIds.has(step.id)) anchor = step.id;
    } else if (!taken.has(index)) {
      const key = JSON.stringify([anchor, next.get(index), step.kind, step.participant]);
      groups.set(key, [...(groups.get(key) ?? []), index]);
    }
  });
  return groups;
}

function pairMarks(before: List, after: List): ReadonlyMap<number, number> {
  const pairs = new Map<number, number>();
  uniquePairs(before, after, pairs, (step) => 'id' in step ? undefined : step);
  const ids = new Set(after.flatMap((step) => stepId(step) ?? []));
  const pairedIds = new Set(before.flatMap((step) => {
    const id = stepId(step);
    return id !== undefined && ids.has(id) ? [id] : [];
  }));
  const next = markGroups(after, pairedIds, new Set(pairs.values()));
  for (const [key, indexes] of markGroups(before, pairedIds, pairs)) {
    const matches = next.get(key);
    if (matches?.length === indexes.length) indexes.forEach((index, k) => pairs.set(index, matches[k]!));
  }
  return pairs;
}

export function sequenceCorrespondence(before: SequenceData, after: SequenceData) {
  const fragments = (data: SequenceData) => {
    const found = new Map<string, readonly SeqSection[]>();
    const visit = (list: List) => {
      for (const step of list) {
        if (step.kind !== 'fragment') continue;
        found.set(step.id, step.sections);
        step.sections.forEach((section) => visit(section.steps));
      }
    };
    visit(data.steps);
    return found;
  };
  const sections = new Map<string, SectionPairs>();
  const next = fragments(after);
  for (const [id, old] of fragments(before)) {
    const fresh = next.get(id);
    if (fresh !== undefined) sections.set(id, pairSections(old, fresh));
  }
  const lists = new Map<List, ReadonlyMap<number, number>>();
  const section = (fragment: string, index: number) => sections.get(fragment)?.get(index);
  const mark = ({ parent, index }: StepPlace): StepPlace | undefined => {
    const from = stepListOf(before.steps, parent);
    const toSection = parent === null ? undefined : section(parent.fragment, parent.section);
    if (parent !== null && toSection === undefined) return undefined;
    const toParent = parent === null ? null : { fragment: parent.fragment, section: toSection! };
    const to = stepListOf(after.steps, toParent);
    if (from === null || to === null) return undefined;
    let pairs = lists.get(from);
    if (pairs === undefined) {
      pairs = pairMarks(from, to);
      lists.set(from, pairs);
    }
    const at = pairs.get(index);
    return at === undefined ? undefined : { parent: toParent, index: at };
  };
  return { section, mark };
}
