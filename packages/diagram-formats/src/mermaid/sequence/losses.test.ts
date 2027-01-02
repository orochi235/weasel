import { rectPath } from '@weasel-js/geom';
import type { SeqMessage, SeqStep, SequenceData } from '@weasel-js/diagram';
import { describe, expect, it } from 'vitest';
import type { SequencePage } from '../../document';
import { readMermaidSequence } from './read';
import { writeMermaidSequence } from './write';

const write = (data: Partial<SequenceData>) =>
  writeMermaidSequence({ kind: 'sequence', id: 'p', width: 400, height: 300, data: { participants: [{ id: 'A' }, { id: 'B' }, { id: 'C' }], steps: [], ...data } });
const read = (text: string) => {
  const { document, warnings } = readMermaidSequence(`sequenceDiagram\n${text}`);
  return { data: (document.pages[0] as SequencePage).data, warnings };
};
const call: SeqMessage = { kind: 'message', id: 'm1', from: 'A', to: 'B', line: 'solid', head: 'arrow' };
const region = (colors: object): SeqStep => ({ kind: 'fragment', id: 'f', type: 'region', sections: [{ id: '0', steps: [] }], colors });

describe('what the Mermaid sequence writer lost without a word', () => {
  it('warns of a region\'s colors other than its fill, where they are drawn', () => {
    expect(write({ steps: [region({ fill: '#ff0000', stroke: '#00ff00' })] }).warnings).toEqual(['Region colors other than the fill were dropped.']);
    expect(write({ steps: [region({ fill: '#ff0000' })] }).warnings).toEqual([]);
  });

  it('warns of a message sent without waiting whose head does not say so', () => {
    expect(write({ steps: [{ ...call, async: true }] }).warnings).toEqual(['Mermaid tells an asynchronous message by its open head; those with another head read back as ordinary ones.']);
    expect(write({ steps: [{ ...call, head: 'open', async: true }] }).warnings).toEqual([]);
  });

  it('warns of an open-headed message not sent asynchronously, which Mermaid reads back as one, async false or unset', () => {
    const said = ['Mermaid reads every open-headed message as asynchronous; those not sent so read back as asynchronous.'];
    expect(write({ steps: [{ ...call, head: 'open', async: false }] }).warnings).toEqual(said);
    expect(write({ steps: [{ ...call, head: 'open' }] }).warnings).toEqual(said);
  });

  it('warns that an activation of the sender starts at the step after the message, and not of a deactivation of the recipient', () => {
    expect(write({ steps: [{ ...call, activate: 'from' }] }).warnings)
      .toEqual(['Mermaid cannot start the sender\'s activation at the message itself, so it was written as a step after the message.']);
    expect(write({ steps: [{ ...call, activate: 'to' }, { ...call, id: 'm2', deactivate: 'to' }] }).warnings).toEqual([]);
  });

  it('writes a note over three participants from the first to the last, and one beside two beside the first, as it is drawn', () => {
    const note = { kind: 'note', id: 'n', text: 'x' } as const;
    expect(write({ steps: [{ ...note, over: ['B', 'C', 'A'] }] }).text).toContain('Note over A,C: x');
    expect(write({ steps: [{ ...note, over: ['B', 'A'] as unknown as readonly [string], side: 'left' }] }).text).toContain('Note left of A: x');
  });

  it('calls an outline path a path', () => {
    expect(write({ participants: [{ id: 'A', outline: rectPath(0, 0, 1, 1) }] }).warnings)
      .toEqual(['Outlines Mermaid has no participant type for, written as plain participants: a path.']);
  });
});

describe('what the Mermaid sequence writer reported and had not lost', () => {
  it('says nothing of styles that say nothing', () => {
    expect(write({
      participants: [{ id: 'A', style: 'default', colors: {} }],
      boxes: [{ id: 'b', members: ['A'], colors: { strokeWidth: 3 } }],
      steps: [
        { kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', steps: [] }], colors: {} },
        { kind: 'fragment', id: 'r', type: 'region', sections: [{ id: '0', label: '', steps: [] }] },
      ],
    }).warnings).toEqual([]);
  });
});

describe('what the Mermaid sequence reader lost without a word', () => {
  it('names the participant metadata it does not hold, and reads keys with no quotes', () => {
    const { data, warnings } = read('participant A@{ "type" : "database", "icon" : "disk" }\nparticipant B@{ type: queue, alias: \'Jobs\' }');
    expect(data.participants).toEqual([{ id: 'A', outline: 'cylinder' }, { id: 'B', outline: 'queue', label: 'Jobs' }]);
    expect(warnings).toEqual(['Mermaid participant metadata a diagram does not hold was dropped: icon.']);
  });

  it('names a participant type it draws as a box', () => {
    expect(read('participant A@{ "type" : "robot" }').warnings).toEqual(['Participant types Mermaid has but this reader draws as a box: robot.']);
  });

  it('warns of a region color it cannot draw', () => {
    expect(read('rect nosuchcolor\nA->>B: x\nend').warnings).toEqual(['Mermaid colors a diagram cannot draw were dropped: nosuchcolor.']);
    expect(read('rect transparent\nA->>B: x\nend').warnings).toEqual([]);
  });

  it('warns where numbering starts, stops or restarts partway', () => {
    const partway = ['Messages are numbered all or none; numbering that started, stopped, or restarted partway was applied to them all.'];
    expect(read('A->>B: x\nautonumber\nA->>B: y').warnings).toEqual(partway);
    expect(read('autonumber\nA->>B: x\nautonumber off\nA->>B: y').warnings).toEqual(partway);
    expect(read('autonumber\nA->>B: x').warnings).toEqual([]);
    expect(read('A->>B: x\nautonumber off').warnings).toEqual([]);
  });
});
