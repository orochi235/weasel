import { createPart } from '@weasel-js/registry';
import type { SeqStep, SequenceData } from './types';

function withIds(steps: readonly SeqStep[]): readonly SeqStep[] {
  let next: SeqStep[] | undefined;
  steps.forEach((step, index) => {
    if (step.kind !== 'fragment') return;
    let sections: typeof step.sections[number][] | undefined;
    step.sections.forEach((section, k) => {
      const inner = withIds(section.steps);
      if (typeof section.id === 'string' && inner === section.steps) return;
      sections ??= [...step.sections];
      sections[k] = { ...section, id: section.id ?? String(k), steps: inner };
    });
    if (sections === undefined) return;
    next ??= [...steps];
    next[index] = { ...step, sections };
  });
  return next ?? steps;
}

/** Restore section identity in saved sequences whose sections were named by position. */
export const withSectionIds = createPart((data: SequenceData): SequenceData => {
  const steps = withIds(data.steps);
  return steps === data.steps ? data : { ...data, steps };
});
