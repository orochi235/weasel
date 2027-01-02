import { describe, expect, it } from 'vitest';
import type { SequenceHit } from './authorPlace';
import { addSection, insertMessage, removeSection } from './authorSteps';
import { moveStep, setSequenceText } from './edit';
import { SEQ_FIXTURE as data } from './fixture';
import { slotAnchor } from './slotAnchor';
import type { SeqMark, SequenceData, StepPlace } from './types';

const anchored = (seq: SequenceData, place: StepPlace) => slotAnchor({ data: seq } as SequenceHit, place);
const end = (section: number, index = 1): StepPlace => ({ parent: { fragment: 'f1', section }, index });
const top = (index: number): StepPlace => ({ parent: null, index });

describe('an anchor at the end of a section', () => {
  it('follows the section past one inserted ahead of it, an edit inside it, and a new label', () => {
    const at = anchored(data, end(1));
    const ahead = addSection(data, 'f1', 'new', 0);
    expect(at(ahead)).toEqual(end(2));
    expect(at(insertMessage(ahead, { from: 'a', to: 'b', at: end(2, 0) }))).toEqual(end(2, 2));
    expect(at(setSequenceText(ahead, { fragment: 'f1', section: 2 }, 'renamed'))).toEqual(end(2));
  });

  it('follows an empty section by its steps, among other empty ones', () => {
    const empty = addSection(data, 'f1', 'else');
    expect(anchored(empty, end(2, 0))(addSection(empty, 'f1', 'new', 1))).toEqual(end(3, 0));
  });

  it('is gone with its section, or once its steps stand in another', () => {
    const at = anchored(data, end(1));
    expect(at(removeSection(data, 'f1', 1))).toBeNull();
    expect(at(moveStep(data, 'm3', end(0)))).toBeNull();
  });
});

describe('an anchor before a mark', () => {
  const mark: SeqMark = { kind: 'activate', participant: 'a' };
  const twice: SequenceData = { ...data, steps: [mark, mark, ...data.steps] };

  it('is before the one pressed where one mark object stands twice', () => {
    expect(anchored(twice, top(1))(twice)).toEqual(top(1));
    expect(anchored(twice, top(1))(insertMessage(twice, { from: 'a', to: 'b', at: top(0) }))).toEqual(top(2));
  });

  it('is gone once one of them is, since which is left can\'t be told', () => {
    expect(anchored(twice, top(1))({ ...twice, steps: twice.steps.slice(1) })).toBeNull();
  });
});
