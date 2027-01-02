import { describe, expect, it } from 'vitest';
import {
  addSection, insertMark, insertMessage, insertNote, insertStep, removeMarks, removeMarksOf, removeSection, removeStep, removeStepAt,
  setFragmentType,
  setMessageActivation, setMessageArrow, unwrapFragment, wrapSteps,
} from './authorSteps';
import { findStep } from './edit';
import { SEQ_FIXTURE as data } from './fixture';
import type { SeqStep } from './types';

const ids = (steps: readonly SeqStep[]) => steps.map((s) => ('id' in s ? s.id : s.kind));
const top = (index: number) => ({ parent: null, index });

describe('insertMessage', () => {
  it('inserts a message with a fresh id and a named arrow, into a section too', () => {
    const next = insertMessage(data, { from: 'c', to: 'a', at: top(1), arrow: 'reply', text: 'back' });
    expect(next.steps[1]).toEqual({ kind: 'message', id: 'm6', from: 'c', to: 'a', line: 'dashed', head: 'arrow', text: 'back' });
    const inner = insertMessage(data, { from: 'a', to: 'a', at: { parent: { fragment: 'f1', section: 1 }, index: 0 }, arrow: 'async', id: 'self' });
    const frag = findStep(inner.steps, 'f1');
    expect(frag?.kind === 'fragment' && ids(frag.sections[1]!.steps)).toEqual(['self', 'm3']);
    expect(findStep(inner.steps, 'self')).toMatchObject({ head: 'open', async: true });
  });

  it('refuses an unknown participant, a missing list, or a taken id', () => {
    expect(insertMessage(data, { from: 'a', to: 'zed', at: top(0) })).toBe(data);
    expect(insertMessage(data, { from: 'a', to: 'b', at: { parent: { fragment: 'nope', section: 0 }, index: 0 } })).toBe(data);
    expect(insertMessage(data, { from: 'a', to: 'b', at: top(0), id: 'n1' })).toBe(data);
  });

  it('copies arrow styling from an existing message', () => {
    const arrow = findStep(data.steps, 'm1');
    if (arrow?.kind !== 'message') throw new Error('Expected a message');
    const next = insertMessage(data, { from: 'c', to: 'a', at: top(0), arrow });
    expect(next.steps[0]).toEqual({ kind: 'message', id: 'm6', from: 'c', to: 'a', line: arrow.line, head: arrow.head });
  });

  it('clamps the index to the list', () => {
    expect(ids(insertMessage(data, { from: 'a', to: 'b', at: top(99) }).steps).at(-1)).toBe('m6');
  });
});

describe('insertStep', () => {
  it('refuses a fragment holding a step whose id is taken, or two steps sharing one', () => {
    const msg = (id: string): SeqStep => ({ kind: 'message', id, from: 'a', to: 'b', line: 'solid', head: 'arrow' });
    const frag = (...steps: SeqStep[]): SeqStep => ({ kind: 'fragment', id: 'fx', type: 'loop', sections: [{ id: '0', steps }] });
    expect(insertStep(data, frag(msg('m1')), top(0))).toBe(data);
    expect(insertStep(data, frag(msg('mx'), msg('mx')), top(0))).toBe(data);
    expect(insertStep(data, frag(msg('mx')), top(0)).steps[0]).toEqual(frag(msg('mx')));
  });
});

describe('insertNote and insertMark', () => {
  it('inserts a note over a span, or beside one participant', () => {
    expect(insertNote(data, { over: ['a', 'c'], at: top(0) }).steps[0]).toEqual({ kind: 'note', id: 'n2', over: ['a', 'c'], text: 'Note' });
    expect(insertNote(data, { over: ['b'], side: 'left', at: top(0), text: 'x' }).steps[0])
      .toEqual({ kind: 'note', id: 'n2', over: ['b'], side: 'left', text: 'x' });
    // @ts-expect-error A side note takes exactly one participant.
    expect(insertNote(data, { over: ['b', 'c'], side: 'left', at: top(0) })).toBe(data);
    // @ts-expect-error An over-note takes at least one participant.
    expect(insertNote(data, { over: [], at: top(0) })).toBe(data);
  });

  it('inserts activations, creations, and destructions, a participant created once', () => {
    const next = insertMark(insertMark(data, { kind: 'create', participant: 'c' }, top(2)), { kind: 'activate', participant: 'b' }, top(0));
    expect(next.steps[0]).toEqual({ kind: 'activate', participant: 'b' });
    expect(next.steps[3]).toEqual({ kind: 'create', participant: 'c' });
    expect(insertMark(next, { kind: 'create', participant: 'c' }, top(0))).toBe(next);
    expect(insertMark(data, { kind: 'destroy', participant: 'zed' }, top(0))).toBe(data);
  });

  it('refuses a creation below a step that already names its participant', () => {
    expect(insertMark(data, { kind: 'create', participant: 'b' }, top(1))).toBe(data);
    expect(insertMark(data, { kind: 'create', participant: 'b' }, top(0)).steps[0]).toEqual({ kind: 'create', participant: 'b' });
  });
});

describe('inserting a mark that would draw nothing', () => {
  const inSection = (...steps: SeqStep[]): SeqStep => ({ kind: 'fragment', id: 'fx', type: 'loop', sections: [{ id: '0', steps }] });
  const create = (participant: string): SeqStep => ({ kind: 'create', participant });
  const deactivate = (participant: string): SeqStep => ({ kind: 'deactivate', participant });

  it('refuses a second creation above or below the first, on its own or in a fragment', () => {
    const made = insertStep(data, create('c'), top(2));
    for (const step of [create('c'), inSection(create('c'))]) {
      expect(insertStep(made, step, top(0))).toBe(made);
      expect(insertStep(made, step, top(3))).toBe(made);
    }
  });

  it('refuses a step above a creation that names its participant, a mark or a fragment holding one', () => {
    const made = insertStep(data, create('c'), top(2));
    expect(insertMark(made, { kind: 'activate', participant: 'c' }, top(0))).toBe(made);
    expect(insertStep(made, inSection({ kind: 'destroy', participant: 'c' }), top(0))).toBe(made);
    expect(insertMark(made, { kind: 'activate', participant: 'c' }, top(3))).not.toBe(made);
  });

  it('refuses a deactivation where no activation is open, counting marks and message flags', () => {
    expect(insertMark(data, { kind: 'deactivate', participant: 'b' }, top(0))).toBe(data);
    expect(insertMark(data, { kind: 'deactivate', participant: 'b' }, top(1)).steps[1]).toEqual(deactivate('b'));
    expect(insertMark(data, { kind: 'deactivate', participant: 'b' }, top(4))).toBe(data);
    expect(insertStep(data, inSection(deactivate('a')), top(1))).toBe(data);
    expect(insertStep(data, inSection({ kind: 'activate', participant: 'a' }, deactivate('a')), top(1))).not.toBe(data);
  });

  it('takes any other step into data already holding a mark that draws nothing', () => {
    const idle = { ...data, steps: [deactivate('a'), ...data.steps, create('b')] };
    expect(insertMessage(idle, { from: 'a', to: 'b', at: top(0) })).not.toBe(idle);
    expect(insertMark(idle, { kind: 'activate', participant: 'a' }, top(1))).not.toBe(idle);
  });
});

describe('removing steps', () => {
  it('removes a step by id at any depth, a fragment with what it holds', () => {
    expect(findStep(removeStep(data, 'm3').steps, 'm3')).toBeNull();
    expect(ids(removeStep(data, 'f1').steps)).toEqual(['m1', 'n1', 'm4', 'm5']);
    expect(removeStep(data, 'nope')).toBe(data);
  });

  it('removes a mark by its place', () => {
    const marked = insertStep(data, { kind: 'deactivate', participant: 'b' }, { parent: { fragment: 'f1', section: 0 }, index: 1 });
    expect(removeStepAt(marked, { parent: { fragment: 'f1', section: 0 }, index: 1 })).toEqual(data);
    expect(removeStepAt(data, top(9))).toBe(data);
  });
});

describe('removing marks', () => {
  it('removes marks by their places as given, skips a place holding a step, and clears message flags', () => {
    let d = insertMark(data, { kind: 'activate', participant: 'c' }, top(0));
    d = insertMark(d, { kind: 'deactivate', participant: 'c' }, top(3));
    const next = removeMarks(d, [{ place: top(0) }, { place: top(0) }, { place: top(3) }, { place: top(1) }, { message: 'm1', flag: 'activate' }]);
    expect(ids(next.steps)).toEqual(ids(data.steps));
    expect('activate' in findStep(next.steps, 'm1')!).toBe(false);
  });

  it('removes every mark of a kind naming a participant', () => {
    const created = insertMark(data, { kind: 'create', participant: 'c' }, { parent: { fragment: 'f1', section: 0 }, index: 0 });
    expect(removeMarksOf(created, 'create', 'c')).toEqual(data);
    expect(removeMarksOf(data, 'create', 'c')).toBe(data);
  });
});

describe('fragments', () => {
  it('wraps a run of steps where they stood, and an empty run as an empty fragment', () => {
    const next = wrapSteps(data, null, 2, 4, { type: 'loop', label: 'every minute' });
    expect(ids(next.steps)).toEqual(['m1', 'f1', 'f2', 'm5']);
    expect(findStep(next.steps, 'f2')).toEqual({
      kind: 'fragment', id: 'f2', type: 'loop', sections: [{ id: '0', label: 'every minute', steps: [data.steps[2], data.steps[3]] }],
    });
    const empty = wrapSteps(data, { fragment: 'f1', section: 0 }, 1, 1, { type: 'opt', id: 'o' });
    const f1 = findStep(empty.steps, 'f1');
    expect(f1?.kind === 'fragment' && ids(f1.sections[0]!.steps)).toEqual(['m2', 'o']);
  });

  it('dissolves a fragment into the steps it held', () => {
    expect(ids(unwrapFragment(data, 'f1').steps)).toEqual(['m1', 'm2', 'm3', 'n1', 'm4', 'm5']);
    expect(unwrapFragment(data, 'm1')).toBe(data);
  });

  it('adds a section only to the types that hold several, and keeps a fragment\'s last', () => {
    const three = addSection(data, 'f1', 'is away');
    const f = findStep(three.steps, 'f1');
    expect(f?.kind === 'fragment' && f.sections.map((s) => s.label)).toEqual(['is well', 'is sick', 'is away']);
    const loop = wrapSteps(data, null, 0, 1, { type: 'loop', id: 'L' });
    expect(addSection(loop, 'L')).toBe(loop);
    const two = removeSection(three, 'f1', 0);
    const g = findStep(two.steps, 'f1');
    expect(g?.kind === 'fragment' && g.sections.map((s) => s.label)).toEqual(['is sick', 'is away']);
    expect(removeSection(loop, 'L', 0)).toBe(loop);
  });

  it('adds a section at the index it is given, first included', () => {
    const f = findStep(addSection(data, 'f1', 'is away', 0).steps, 'f1');
    expect(f?.kind === 'fragment' && f.sections.map((s) => s.label)).toEqual(['is away', 'is well', 'is sick']);
  });

  it('retypes a fragment only to a type that holds its sections', () => {
    expect(findStep(setFragmentType(data, 'f1', 'par').steps, 'f1')).toMatchObject({ type: 'par' });
    expect(setFragmentType(data, 'f1', 'loop')).toBe(data);
  });
});

describe('messages', () => {
  it('sets an arrow, dropping the flags it does not carry', () => {
    const both = setMessageArrow(data, 'm1', 'both');
    expect(findStep(both.steps, 'm1')).toMatchObject({ line: 'solid', head: 'arrow', both: true });
    const reply = setMessageArrow(both, 'm1', 'reply');
    expect('both' in findStep(reply.steps, 'm1')!).toBe(false);
    expect(setMessageArrow(data, 'm2', 'reply')).toBe(data);
  });

  it('reads an explicit false flag as the flag unset, changing nothing', () => {
    expect(setMessageArrow(data, 'm1', { line: 'solid', head: 'arrow', both: false, async: false })).toBe(data);
  });

  it('throws on an arrow name SEQ_ARROWS does not hold, an Object.prototype member among them', () => {
    expect(() => setMessageArrow(data, 'm1', 'toString' as never)).toThrow(/toString/);
    expect(() => setMessageArrow(data, 'm1', 'foo' as never)).toThrow(/foo/);
    expect(() => insertMessage(data, { from: 'a', to: 'b', at: top(0), arrow: 'constructor' as never })).toThrow(/constructor/);
  });

  it('sets and clears activation flags', () => {
    const next = setMessageActivation(data, 'm1', { activate: undefined, deactivate: 'from' });
    const m = findStep(next.steps, 'm1');
    expect(m?.kind === 'message' && [m.activate, m.deactivate]).toEqual([undefined, 'from']);
    expect(setMessageActivation(data, 'm1', { activate: 'to' })).toBe(data);
  });
});
