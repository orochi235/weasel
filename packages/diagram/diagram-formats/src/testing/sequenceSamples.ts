/** Values for every field of a sequence page, its data, and the records in it, for `sweepSequence` to set one at a time. */
import { outlineRegistry, type NodeStyle, type SeqBox, type SeqFragment, type SeqMark, type SeqMessage, type SeqParticipant, type SeqSection, type SeqStep, type SequenceData } from '@weasel-js/diagram';
import { rectPath } from '@weasel-js/geom';
import type { KindFields } from '@weasel-js/registry';
import { membersOf, type Samples } from '@weasel-js/registry/testing/sweepCoverage';
import type { SequencePage } from '../document';

/** A record to start from, the sequence that holds one, and values for its fields. */
export interface SequenceSample<T extends object> {
  base: T;
  samples: Samples<T>;
  within(item: T): SequenceData;
}

const participants: readonly SeqParticipant[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const of = (...steps: SeqStep[]): SequenceData => ({ participants, steps });
const TEXT = { changes: ['go', 'Two\nlines', '# a; <b>: "c"'] } as const;
const IDS = { changes: ['z'] } as const;
const WHO = { changes: ['b', 'c', 'nobody', 'not an id'] } as const;
const note = { kind: 'note', id: 'n', over: ['a'], text: 'x' } as const;
const call: SeqMessage = { kind: 'message', id: 'm', from: 'a', to: 'b', line: 'solid', head: 'arrow' };

export const BASE_SEQUENCE_PAGE: Omit<SequencePage, 'kind'> = { id: 'p', width: 400, height: 300, data: of(call) };
export const SEQUENCE_PAGE_SAMPLES: Samples<Omit<SequencePage, 'kind'>> = {
  id: { changes: ['q'] }, name: { changes: ['Plan', 'Two\nlines', ': x'] }, width: { changes: [900] }, height: { changes: [600] }, data: { changes: [of()] },
};

export const SEQUENCE_DATA_SAMPLE: SequenceSample<SequenceData> = {
  base: of(), within: (data) => data,
  samples: {
    participants: { changes: [[], [{ id: 'b' }, { id: 'a' }, { id: 'c' }]] }, steps: { changes: [[call]] },
    boxes: { changes: [[{ id: 'k', members: ['a'] }], [{ id: 'k', members: ['a', 'c'] }]], same: [[]] }, autonumber: { changes: [1, 5, Number.NaN] },
  },
};

/** The outlines Mermaid has participant types for are among these, and a path. */
const OUTLINES = [...outlineRegistry.entries().map((e) => e.key).filter((k) => k !== 'rect'), 'nobody-drew-this', rectPath(0, 0, 1, 1)];
export const PARTICIPANT_SAMPLE: SequenceSample<SeqParticipant> = {
  base: { id: 'z' }, within: (p) => ({ participants: [p, ...participants], steps: [] }),
  samples: {
    id: { changes: ['y', 'not an id', 'title'] }, label: { changes: ['Zed', 'Two\nlines', ''], same: ['z'] }, outline: { changes: OUTLINES, same: ['rect'] },
    style: { changes: ['accent'], same: ['default'] },
    colors: { changes: [{ fill: '#123456' }, { stroke: '#123456' }, { text: '#123456' }, { strokeWidth: 3 }, { dash: [4, 4] }], same: [{}, { header: '#123456' }] },
  },
};

const MARK: SequenceSample<Omit<SeqMark, 'kind'>>['samples'] = { participant: WHO };
const marked = (kind: SeqMark['kind']): SequenceSample<Omit<SeqMark, 'kind'>> => ({ base: { participant: 'a' }, samples: MARK, within: (m) => of({ kind, ...m }) });
type Fragment = Omit<SeqFragment, 'kind'>;

export const STEP_SAMPLES: { readonly [K in SeqStep['kind']]: SequenceSample<KindFields<SeqStep, K>> } = {
  message: {
    base: call, within: (m) => of({ ...m, kind: 'message' }),
    samples: {
      id: IDS, from: WHO, to: { changes: ['a', 'c', 'nobody', 'not an id'] }, text: { ...TEXT, same: [''] }, line: { changes: ['dashed'] },
      head: { changes: membersOf<SeqMessage['head']>({ arrow: true, open: true, cross: true, none: true }).filter((h) => h !== 'arrow') },
      both: { changes: [true], same: [false] }, async: { changes: [true], same: [false] },
      activate: { changes: ['to', 'from'] }, deactivate: { changes: ['to', 'from'] },
    },
  },
  note: {
    base: note, within: (n) => of({ ...n, kind: 'note' } as SeqStep),
    samples: { id: IDS, over: { changes: [['b'], ['a', 'b'], ['a', 'b', 'c'], [] as unknown as readonly [string]] }, side: { changes: ['left', 'right'] }, text: TEXT },
  },
  activate: marked('activate'), deactivate: marked('deactivate'), create: marked('create'), destroy: marked('destroy'),
  fragment: {
    base: { id: 'f', type: 'loop', sections: [{ id: '0', steps: [] }] }, within: (f) => of({ ...f, kind: 'fragment' }),
    samples: {
      id: IDS,
      type: { changes: membersOf<SeqFragment['type']>({ loop: true, alt: true, opt: true, par: true, critical: true, break: true, region: true }).filter((t) => t !== 'loop') },
      sections: { changes: [[{ id: '0', label: 'x', steps: [] }], [{ id: '0', steps: [] }, { id: '1', steps: [call] }], [{ id: '0', steps: [note] }]] },
      colors: { changes: [{ fill: '#123456' }, { stroke: '#123456' }, { text: '#123456' }], same: [{}, { strokeWidth: 3 }] },
    },
  } satisfies SequenceSample<Fragment>,
};

/** A section of a fragment of type `type`, its second. */
export const sectionSample = (type: SeqFragment['type']): SequenceSample<SeqSection> => ({
  base: { id: '1', steps: [] }, within: (s) => of({ kind: 'fragment', id: 'f', type, sections: [{ id: '0', steps: [] }, s] }),
  samples: { id: IDS, label: { ...TEXT, same: [''] }, steps: { changes: [[call], [note]] } },
});

export const BOX_SAMPLE: SequenceSample<SeqBox> = {
  base: { id: 'k', members: ['a'] }, within: (b) => ({ participants, steps: [], boxes: [b] }),
  samples: {
    id: IDS, label: { changes: ['Team', 'red team'] }, members: { changes: [['b'], ['a', 'b'], ['a', 'c'], ['a', 'nobody'], []] },
    colors: { changes: [{ fill: '#123456' }, { fill: 'var(--x)' }, { stroke: '#123456' }], same: [{}] },
  },
};

const COLORS: Samples<Partial<NodeStyle>> = {
  fill: { changes: ['#123456', 'rgb(1, 2, 3)', 'red', 'var(--x)'] }, stroke: { changes: ['#123456'] }, text: { changes: ['#123456'] }, strokeWidth: { changes: [3] },
  dash: { changes: [[4, 4]] }, header: { changes: ['#123456'] }, headerText: { changes: ['#123456'] },
};
export const BOX_COLOR_SAMPLE: SequenceSample<Partial<NodeStyle>> = {
  base: {}, samples: COLORS, within: (colors) => ({ participants, steps: [], boxes: [{ id: 'k', members: ['a'], colors }] }),
};
export const REGION_COLOR_SAMPLE: SequenceSample<Partial<NodeStyle>> = {
  base: {}, samples: COLORS, within: (colors) => of({ kind: 'fragment', id: 'f', type: 'region', sections: [{ id: '0', steps: [] }], colors }),
};
