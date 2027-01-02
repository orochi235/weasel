import { describe, expect, it } from 'vitest';
import { findStep, moveParticipant, moveStep, placeOf, reconnectMessage, sequenceTextOf, setSequenceText } from './edit';
import { insertMark, insertMessage, insertNote, removeStepAt } from './authorSteps';
import { SEQ_FIXTURE as data } from './fixture';
import type { SeqStep, SequenceData } from './types';

const ids = (steps: readonly SeqStep[]) => steps.map((s) => ('id' in s ? s.id : s.kind));

describe('moveStep', () => {
  it('moves a message down the top level, counting the list as it stood', () => {
    const next = moveStep(data, 'm1', { parent: null, index: 3 });
    expect(ids(next.steps)).toEqual(['f1', 'n1', 'm1', 'm4', 'm5']);
  });

  it('moves a message into a fragment section and out again', () => {
    const into = moveStep(data, 'm5', { parent: { fragment: 'f1', section: 1 }, index: 0 });
    const frag = findStep(into.steps, 'f1');
    expect(frag?.kind === 'fragment' && ids(frag.sections[1]!.steps)).toEqual(['m5', 'm3']);
    expect(ids(into.steps)).not.toContain('m5');
    const out = moveStep(into, 'm2', { parent: null, index: 0 });
    expect(ids(out.steps)[0]).toBe('m2');
    expect(placeOf(out.steps, 'm5')).toEqual({ parent: { fragment: 'f1', section: 1 }, index: 0 });
  });

  it('leaves the data alone for a drop where the step already is, or a fragment into itself', () => {
    expect(moveStep(data, 'm1', { parent: null, index: 0 })).toBe(data);
    expect(moveStep(data, 'm1', { parent: null, index: 1 })).toBe(data);
    expect(moveStep(data, 'f1', { parent: { fragment: 'f1', section: 0 }, index: 0 })).toBe(data);
    expect(moveStep(data, 'nope', { parent: null, index: 0 })).toBe(data);
  });
});

describe('moveParticipant', () => {
  it('moves a participant right and left', () => {
    expect(moveParticipant(data, 'a', 3).participants.map((p) => p.id)).toEqual(['b', 'c', 'a']);
    expect(moveParticipant(data, 'c', 0).participants.map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(moveParticipant(data, 'b', 2)).toBe(data);
  });
});

describe('reconnectMessage', () => {
  it('moves one end to another lifeline, inside a fragment too', () => {
    const next = reconnectMessage(data, 'm2', 'to', 'c');
    const m = findStep(next.steps, 'm2');
    expect(m?.kind === 'message' && [m.from, m.to]).toEqual(['b', 'c']);
    expect(reconnectMessage(data, 'm2', 'to', 'a')).toBe(data);
    expect(reconnectMessage(data, 'm2', 'to', 'zed')).toBe(data);
  });
});

describe('setSequenceText', () => {
  it('sets a head, a message, a note, a section label, and reads them back', () => {
    let next = setSequenceText(data, { participant: 'b' }, 'Robert');
    next = setSequenceText(next, { step: 'm3' }, 'Bad');
    next = setSequenceText(next, { step: 'n1' }, 'Usual');
    next = setSequenceText(next, { fragment: 'f1', section: '0' }, 'ok');
    expect(sequenceTextOf(next, { participant: 'b' })).toBe('Robert');
    expect(sequenceTextOf(next, { step: 'm3' })).toBe('Bad');
    expect(sequenceTextOf(next, { step: 'n1' })).toBe('Usual');
    expect(sequenceTextOf(next, { fragment: 'f1', section: '0' })).toBe('ok');
  });

  it('clears a message text set empty, and returns the same data when nothing changes', () => {
    const cleared = setSequenceText(data, { step: 'm1' }, '');
    const m = findStep(cleared.steps, 'm1');
    expect(m?.kind === 'message' && 'text' in m).toBe(false);
    expect(setSequenceText(data, { participant: 'a' }, 'Alice')).toBe(data);
  });
});

describe('moveParticipant beside boxes', () => {
  const boxed = { ...data, boxes: [{ id: 'x', members: ['a', 'b'] }] };

  it('takes a head dragged between two members into their box', () => {
    const next = moveParticipant(boxed, 'c', 1);
    expect(next.participants.map((p) => p.id)).toEqual(['a', 'c', 'b']);
    expect(next.boxes).toEqual([{ id: 'x', members: ['a', 'b', 'c'] }]);
  });

  it('takes a member dragged past every other member out of its box', () => {
    const next = moveParticipant(boxed, 'a', 3);
    expect(next.participants.map((p) => p.id)).toEqual(['b', 'c', 'a']);
    expect(next.boxes).toEqual([{ id: 'x', members: ['b'] }]);
  });

  it('keeps a member reordered within its box', () => {
    const next = moveParticipant(boxed, 'a', 2);
    expect(next.participants.map((p) => p.id)).toEqual(['b', 'a', 'c']);
    expect(next.boxes).toBe(boxed.boxes);
  });
});

it('keeps the original data when clearing a default participant label', () => {
  const sequence = { participants: [{ id: 'a' }], steps: [] };
  expect(setSequenceText(sequence, { participant: 'a' }, '')).toBe(sequence);
});

describe('edits around a creation', () => {
  const msg = (id: string, from: string, to: string) => ({ kind: 'message', id, from, to, line: 'solid', head: 'arrow' }) as const;
  const top = (index: number) => ({ parent: null, index });
  const made: SequenceData = {
    participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    steps: [msg('m1', 'a', 'c'), { kind: 'create', participant: 'b' }, msg('m2', 'a', 'b')],
  };

  it('refuses one that names the participant above its creation', () => {
    expect(moveStep(made, 'm2', top(0))).toBe(made);
    expect(reconnectMessage(made, 'm1', 'to', 'b')).toBe(made);
    expect(insertMessage(made, { from: 'b', to: 'a', at: top(0) })).toBe(made);
    expect(insertNote(made, { over: ['b'], at: top(1) })).toBe(made);
    expect(insertMark(made, { kind: 'activate', participant: 'b' }, top(0))).toBe(made);
  });

  it('takes one below the creation, one naming others, and the creation\'s removal', () => {
    expect(moveStep(made, 'm1', top(3))).not.toBe(made);
    expect(reconnectMessage(made, 'm1', 'to', 'a')).not.toBe(made);
    expect(insertMessage(made, { from: 'b', to: 'a', at: top(2) })).not.toBe(made);
    expect(removeStepAt(made, top(1)).steps).toHaveLength(2);
  });

  it('leaves data whose creation already draws nothing open to every edit', () => {
    const late: SequenceData = { ...made, steps: [msg('m0', 'a', 'b'), ...made.steps] };
    expect(moveStep(late, 'm2', top(0))).not.toBe(late);
    expect(reconnectMessage(late, 'm1', 'to', 'b')).not.toBe(late);
  });
});

it('refuses to move or reconnect an opener that would strand its closing mark', () => {
  const call: SeqStep = { kind: 'message', id: 'm', from: 'a', to: 'b', line: 'solid', head: 'arrow', activate: 'to' };
  const close = { kind: 'deactivate', participant: 'b' } as const;
  const seq = { ...data, steps: [call, close] };
  expect(moveStep(seq, 'm', { parent: null, index: 2 })).toBe(seq);
  expect(reconnectMessage(seq, 'm', 'to', 'c')).toBe(seq);
  const nested: SequenceData = { ...seq, steps: [{ kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', steps: [call] }] }, close] };
  expect(moveStep(nested, 'f', { parent: null, index: 2 })).toBe(nested);
});

it.each([false, true])('preserves the effective creation when its mark object is shared: %s', (shared) => {
  const create = { kind: 'create', participant: 'b' } as const;
  const seq: SequenceData = {
    ...data, steps: [
      create,
      { kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', steps: [shared ? create : { ...create }] }] },
    ],
  };
  expect(moveStep(seq, 'f', { parent: null, index: 0 })).toBe(seq);
});

it('moves an imported box with its only known member', () => {
  const seq = { ...data, boxes: [{ id: 'box', members: ['a', 'missing'] }] };
  expect(moveParticipant(seq, 'a', 3).boxes).toEqual(seq.boxes);
});
