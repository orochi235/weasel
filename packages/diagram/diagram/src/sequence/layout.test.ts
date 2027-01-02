import { describe, expect, it } from 'vitest';
import { SEQ_FIXTURE as data } from './fixture';
import { messageReach } from './layer';
import { sequenceLayout } from './layout';
import { contentBox } from '../outline';
import { SEQ, seqMeasure } from './metrics';
import type { SeqStep, SequenceData } from './types';

const msg = (id: string, from: string, to: string, text = '') =>
  ({ kind: 'message', id, from, to, text, line: 'solid', head: 'arrow' }) as const;

describe('sequenceLayout', () => {
  const layout = sequenceLayout(data);
  const col = (id: string) => layout.columns.find((c) => c.id === id)!.x;
  const m = (id: string) => layout.messages.find((q) => q.id === id)!;

  it('spaces lifelines left to right so the widest text between neighbors fits', () => {
    expect(col('a')).toBeLessThan(col('b'));
    expect(col('b')).toBeLessThan(col('c'));
    expect(m('m1').text!.width).toBeLessThan(col('b') - col('a'));
  });

  it('gives each message a row, top to bottom in step order', () => {
    const ys = ['m1', 'm2', 'm3', 'm4', 'm5'].map((id) => m(id).y);
    expect([...ys].sort((p, q) => p - q)).toEqual(ys);
    expect(new Set(ys).size).toBe(ys.length);
  });

  it('loops a self-message and puts its text right of the lifeline', () => {
    const self = m('m4');
    expect(self.loopY).toBeGreaterThan(self.y);
    expect(self.x2).toBe(self.x1);
    expect(self.text!.x).toBeGreaterThan(col('b'));
  });

  it('ends a message at an open activation\'s edge, and closes the bar where it is deactivated', () => {
    const bar = layout.activations.find((a) => a.participant === 'b')!;
    expect(m('m1').x2).toBeCloseTo(col('b') - SEQ.barWidth / 2);
    expect(bar.box.y).toBeCloseTo(m('m1').y);
    expect(bar.box.y + bar.box.height).toBeCloseTo(m('m4').loopY!);
  });

  it('boxes a fragment over the lifelines its steps touch, with a divider per later section', () => {
    const f = layout.fragments[0]!;
    expect(f.box.x).toBeLessThan(col('a'));
    expect(f.box.x + f.box.width).toBeGreaterThan(col('b'));
    expect(f.box.x + f.box.width).toBeLessThan(col('c'));
    expect(f.sections).toHaveLength(2);
    expect(f.sections[1]!.y).toBeGreaterThan(m('m2').y);
    expect(f.sections[1]!.y).toBeLessThan(m('m3').y);
    expect(f.tab!.width).toBeGreaterThan(0);
  });

  it('lists drop slots for the top level and for each section', () => {
    expect(layout.slots.filter((s) => s.place.parent === null)).toHaveLength(data.steps.length + 1);
    expect(layout.slots.some((s) => s.place.parent?.section === 1)).toBe(true);
  });

  it('starts a created head at its row and ends a destroyed lifeline at its message', () => {
    const d: SequenceData = {
      participants: [{ id: 'a' }, { id: 'b' }],
      steps: [msg('m0', 'a', 'a', 'x'), { kind: 'create', participant: 'b' }, msg('m1', 'a', 'b', 'new'), { kind: 'destroy', participant: 'b' }, msg('m2', 'a', 'b', 'bye')],
    };
    const l = sequenceLayout(d);
    const head = l.heads.find((h) => h.id === 'b')!;
    expect(head.created).toBe(true);
    expect(head.box.y).toBeGreaterThan(l.heads.find((h) => h.id === 'a')!.box.y);
    const life = l.lifelines.find((x) => x.id === 'b')!;
    expect(life.destroyed).toBe(true);
    expect(life.y1).toBeCloseTo(l.messages.find((q) => q.id === 'm2')!.y);
  });

  it('steps a nested activation right', () => {
    const d: SequenceData = {
      participants: [{ id: 'a' }, { id: 'b' }],
      steps: [msg('m0', 'a', 'b'), { kind: 'activate', participant: 'b' }, msg('m1', 'a', 'b'), { kind: 'activate', participant: 'b' }],
    };
    const bars = sequenceLayout(d).activations.filter((a) => a.participant === 'b');
    expect(bars.map((b) => b.depth).sort()).toEqual([0, 1]);
    const [outer, inner] = [...bars].sort((p, q) => p.depth - q.depth);
    expect(inner!.box.x - outer!.box.x).toBe(SEQ.barStep);
  });

  it('numbers messages from autonumber and boxes participants', () => {
    const d: SequenceData = {
      participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], autonumber: 3,
      steps: [msg('m0', 'a', 'b'), msg('m1', 'b', 'c')],
      boxes: [{ id: 'x', label: 'Front', members: ['a', 'b'] }],
    };
    const l = sequenceLayout(d);
    expect(l.messages.map((q) => q.number?.n)).toEqual([3, 4]);
    const box = l.boxes[0]!.box;
    expect(box.x).toBeLessThan(l.columns[0]!.x);
    expect(box.x + box.width).toBeLessThan(l.columns[2]!.x);
    expect(l.boxes[0]!.label).toBeDefined();
  });

  it('widens a box to its label, keeps its neighbors clear of it, and reports it in the bounds', () => {
    const label = 'A label far wider than the one head it is drawn over';
    for (const members of [['b'], ['c'], ['a', 'b']]) {
      const l = sequenceLayout({ participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], steps: [], boxes: [{ id: 'x', label, members }] });
      const { box, label: text } = l.boxes[0]!;
      expect(text!.x).toBeGreaterThanOrEqual(box.x);
      expect(text!.x + text!.width).toBeLessThanOrEqual(box.x + box.width);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(l.width);
      for (const h of l.heads.filter((q) => !members.includes(q.id))) {
        expect(h.box.x + h.box.width <= box.x || h.box.x >= box.x + box.width).toBe(true);
      }
    }
  });

  it('reports a wide autonumber badge on the rightmost lifeline in the bounds', () => {
    const l = sequenceLayout({ participants: [{ id: 'a' }, { id: 'b' }], autonumber: 1e20, steps: [msg('m1', 'b', 'a')] });
    const badge = l.messages[0]!.number!.box;
    expect(badge.x + badge.width).toBeLessThanOrEqual(l.width);
  });

  it('widens a fragment to a later section\'s guard', () => {
    const l = sequenceLayout({
      participants: [{ id: 'a' }, { id: 'b' }],
      steps: [{ kind: 'fragment', id: 'f', type: 'alt', sections: [
        { id: '0', label: 'ok', steps: [msg('m1', 'a', 'b')] },
        { id: '1', label: 'a guard far wider than the fragment its short contents give', steps: [msg('m2', 'b', 'a')] },
      ] }],
    });
    const f = l.fragments[0]!;
    const guard = f.sections[1]!.label!;
    expect(guard.x).toBeGreaterThanOrEqual(f.box.x);
    expect(guard.x + guard.width).toBeLessThanOrEqual(f.box.x + f.box.width);
    expect(f.box.x + f.box.width).toBeLessThanOrEqual(l.width);
  });

  it('ends a bar still open at a destruction at the cross, not the foot', () => {
    const doomed: SequenceData = {
      participants: [{ id: 'a' }, { id: 'b' }],
      steps: [msg('m1', 'a', 'b', 'call'), msg('r1', 'b', 'a', 'done'), { kind: 'destroy', participant: 'b' }, msg('m2', 'a', 'a', 'later'), msg('m3', 'a', 'a', 'more')],
    };
    const opened = { ...doomed, steps: [{ ...doomed.steps[0]!, activate: 'to' as const }, ...doomed.steps.slice(1)] } as SequenceData;
    const out = sequenceLayout(opened);
    const line = out.lifelines.find((l) => l.id === 'b')!;
    const bar = out.activations.find((a) => a.participant === 'b')!;
    expect(line.destroyed).toBe(true);
    expect(bar.box.y + bar.box.height).toBeCloseTo(line.y1);
  });
});

it('measures all mandatory line breaks as separate label lines', () => {
  const measure = (text: string) => sequenceLayout({ participants: [{ id: 'a' }], steps: [msg('m', 'a', 'a', text)] }).messages[0]!.text;
  for (const separator of ['\r\n', '\r', '\v', '\f', '\u0085', '\u2028', '\u2029']) {
    expect(measure(`one${separator}two`)).toEqual(measure('one\ntwo'));
  }
});

it('contains nested fragments and activations in the root bounds', () => {
  const participants = [{ id: 'a' }];
  const fragments = sequenceLayout({
    participants,
    steps: [{ kind: 'fragment', type: 'region', id: 'outer', sections: [{ id: '0', steps: [
      { kind: 'fragment', type: 'region', id: 'inner', sections: [{ id: '0', steps: [msg('m', 'a', 'a')] }] },
    ] }] }],
  });
  const bars = sequenceLayout({
    participants,
    steps: Array.from({ length: 14 }, () => ({ kind: 'activate', participant: 'a' })),
  });
  expect.soft(Math.min(...fragments.fragments.map((f) => f.box.x))).toBeGreaterThanOrEqual(0);
  expect(Math.max(...bars.activations.map((a) => a.box.x + a.box.width))).toBeLessThanOrEqual(bars.width);
});

it('keeps two adjacent wide participant boxes clear of each other', () => {
  const layout = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    boxes: [{ id: 'one', members: ['a'], label: 'x'.repeat(30) }, { id: 'two', members: ['b'], label: 'y'.repeat(30) }],
    steps: [],
  });
  const [a, b] = layout.boxes;
  expect(a!.box.x + a!.box.width).toBeLessThanOrEqual(b!.box.x);
});

it('sizes a number badge for the height of the number', () => {
  const font = { fontFamily: 'sans-serif', fontSize: 24 };
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }], steps: [msg('m', 'a', 'b')], autonumber: 1,
  }, { font });
  const text = seqMeasure(undefined, font).text('1', { fontSize: 22 });
  expect(l.messages[0]!.number!.box.height).toBeGreaterThanOrEqual(text.height + 6);
});

it.each(['arrow', 'cross'] as const)('keeps the number above a bidirectional %s sender head', (head) => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [{ ...msg('m', 'a', 'b'), head, both: true }], autonumber: 1,
  });
  const message = l.messages[0]!;
  const badge = message.number!.box;
  expect(badge.y + badge.height).toBeLessThanOrEqual(message.y - SEQ.messageCross / 2);
});

it('keeps the number badge clear of a self-message label', () => {
  const layout = sequenceLayout({ participants: [{ id: 'a' }], autonumber: 100, steps: [msg('m', 'a', 'a', 'retry')] });
  const { number, text } = layout.messages[0]!;
  expect(text!.y + text!.height).toBeLessThanOrEqual(number!.box.y);
});

it('includes the entire autonumber badge in the message grip', () => {
  const layout = sequenceLayout({ participants: [{ id: 'a' }, { id: 'b' }], autonumber: 1, steps: [msg('m', 'a', 'b')] });
  const message = layout.messages[0]!;
  const grip = messageReach(message)!;
  const badge = message.number!.box;
  expect(grip.x).toBeLessThanOrEqual(badge.x);
  expect(grip.y).toBeLessThanOrEqual(badge.y);
  expect(grip.y + grip.height).toBeGreaterThanOrEqual(badge.y + badge.height);
});

it('starts a fragment\'s first activation inside its border, not at the message before it', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [msg('m0', 'a', 'b'), { kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', steps: [{ kind: 'activate', participant: 'b' }, msg('m1', 'a', 'b')] }] }],
  });
  const bar = l.activations.find((a) => a.participant === 'b')!;
  expect(bar.box.y).toBeGreaterThan(l.fragments[0]!.box.y);
  expect(bar.box.y).toBeGreaterThan(l.messages.find((q) => q.id === 'm0')!.y);
});

it('ends a destroyed lifeline at the next message to it, not one it sends', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    steps: [{ kind: 'destroy', participant: 'b' }, msg('m1', 'b', 'c', 'last word'), msg('m2', 'a', 'b', 'stop')],
  });
  expect(l.lifelines.find((x) => x.id === 'b')!.y1).toBeCloseTo(l.messages.find((q) => q.id === 'm2')!.y);
});

it('ends a destroyed lifeline no later message reaches at the destruction\'s own row', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    steps: [msg('m1', 'a', 'c'), { kind: 'destroy', participant: 'b' }, msg('m2', 'a', 'c'), msg('m3', 'a', 'c')],
  });
  const y1 = l.lifelines.find((x) => x.id === 'b')!.y1;
  expect(y1).toBeGreaterThan(l.messages.find((q) => q.id === 'm1')!.y);
  expect(y1).toBeLessThan(l.messages.find((q) => q.id === 'm2')!.y);
});

it('ends a bar opened by the destroying message at the cross, however short', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [{ kind: 'destroy', participant: 'b' }, { ...msg('m1', 'a', 'b'), activate: 'to' }],
  });
  const line = l.lifelines.find((x) => x.id === 'b')!;
  const bar = l.activations.find((a) => a.participant === 'b')!;
  expect(bar.box.y + bar.box.height).toBeCloseTo(line.y1);
});

it('ends activations once, even when saved steps deactivate or destroy again', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [
      { kind: 'activate', participant: 'b' },
      { kind: 'destroy', participant: 'b' },
      { ...msg('m1', 'a', 'b'), activate: 'to', deactivate: 'to' },
      { kind: 'deactivate', participant: 'b' },
      { kind: 'destroy', participant: 'b' },
      msg('m2', 'a', 'b'),
    ],
  });
  const first = l.messages[0]!;
  const line = l.lifelines.find((entry) => entry.id === 'b')!;
  expect(line.y1).toBe(first.y);
  expect(line.destroyedBy).toHaveLength(2);
  expect(l.activations).toHaveLength(2);
  for (const bar of l.activations) expect(bar.box.y + bar.box.height).toBe(first.y);
});

it('closes a lifeline at a destroy with no incoming message', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [
      { kind: 'activate', participant: 'b' },
      { kind: 'destroy', participant: 'b' },
      msg('m1', 'a', 'a'),
      { kind: 'deactivate', participant: 'b' },
      { kind: 'activate', participant: 'b' },
    ],
  });
  const line = l.lifelines.find((entry) => entry.id === 'b')!;
  expect(l.activations).toHaveLength(1);
  const bar = l.activations[0]!;
  expect(bar.box.y + bar.box.height).toBe(line.y1);
});

it('keeps a head at the top when its creation comes below a message to it', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [msg('m1', 'a', 'b', 'early'), { kind: 'create', participant: 'b' }, msg('m2', 'a', 'b')],
  });
  const head = l.heads.find((h) => h.id === 'b')!;
  expect(head.created).toBe(false);
  expect(head.box.y).toBe(l.heads.find((h) => h.id === 'a')!.box.y);
  const life = l.lifelines.find((x) => x.id === 'b')!;
  expect(life.y0).toBeLessThan(l.messages.find((q) => q.id === 'm1')!.y);
});

it('starts a created head at its row past an earlier message layout skips for its unknown sender', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [msg('m0', 'typo', 'b'), { kind: 'create', participant: 'b' }, msg('m1', 'a', 'b')],
  });
  expect(l.heads.find((h) => h.id === 'b')!.created).toBe(true);
});

it('sends a self-call that opens a nested bar from the outer bar and returns it to the new one', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [{ ...msg('m1', 'a', 'b'), activate: 'to' }, { ...msg('m2', 'b', 'b', 'self'), activate: 'to' }],
  });
  const b = l.columns.find((c) => c.id === 'b')!.x;
  const self = l.messages.find((q) => q.id === 'm2')!;
  expect(self.x1).toBeCloseTo(b + SEQ.barWidth / 2);
  expect(self.x2).toBeCloseTo(b + SEQ.barWidth / 2 + SEQ.barStep);
  expect(l.activations.find((a) => 'message' in a.opener && a.opener.message === 'm2')?.box.y).toBe(self.loopY);
});

it('sizes a tall note so the box below its fold holds its measured text', () => {
  const text = `one\ntwo\nthree\nfour\n${'w'.repeat(14)}`;
  for (const side of [undefined, 'right'] as const) {
    const l = sequenceLayout({ participants: [{ id: 'a' }, { id: 'b' }], steps: [{ kind: 'note', id: 'n', over: ['a'], ...(side ? { side } : {}), text }] });
    const box = l.notes[0]!.box;
    expect(contentBox('note', box).height).toBeGreaterThanOrEqual(seqMeasure(undefined).text(text).height + SEQ.notePad * 2);
  }
});

it('gives the slots either side of a mark their own drop positions, in order', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [msg('m0', 'a', 'b'), { kind: 'activate', participant: 'b' }, msg('m1', 'a', 'b')],
  });
  const ys = l.slots.map((s) => s.y);
  expect(l.slots.map((s) => s.place.index)).toEqual([0, 1, 2, 3]);
  expect([...ys].sort((p, q) => p - q)).toEqual(ys);
  expect(new Set(ys).size).toBe(ys.length);
});

it('lists outer activations before the bars nested in them, so a nested bar draws on top', () => {
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [
      { ...msg('m1', 'a', 'b'), activate: 'to' }, { ...msg('m2', 'a', 'b'), activate: 'to' },
      { ...msg('r2', 'b', 'a'), deactivate: 'from' }, { ...msg('r1', 'b', 'a'), deactivate: 'from' },
    ],
  });
  expect(l.activations.map((a) => a.depth)).toEqual([0, 1]);
});

it('reserves nothing for a box holding no participant of the sequence', () => {
  for (const members of [[], ['gone']]) {
    const l = sequenceLayout({ ...data, boxes: [{ id: 'x', label: 'Empty', members }] });
    expect(l).toEqual(sequenceLayout(data));
  }
});

describe('the margin at the left and right edges', () => {
  const nested = (depth: number, inner: SequenceData['steps']): SequenceData['steps'] => Array.from({ length: depth }).reduce<SequenceData['steps']>(
    (steps, _, i) => [{ kind: 'fragment', id: `f${i}`, type: 'loop', sections: [{ id: '0', steps }] }], inner,
  );
  const participants = [{ id: 'a' }, { id: 'b' }];
  const note = (side: 'left' | 'right', over: string) => ({ kind: 'note', id: `n-${side}`, over: [over], side, text: 'a note beside the lifeline' }) as const;
  const cases: [string, SequenceData][] = [
    ['one fragment', { participants, steps: nested(1, [msg('m', 'a', 'b', 'hi')]) }],
    ['nested fragments', { participants, steps: nested(4, [msg('m', 'a', 'b', 'hi')]) }],
    ['side notes', { participants, steps: [note('left', 'a'), note('right', 'b')] }],
    ['side notes in fragments', { participants, steps: nested(2, [note('left', 'a'), note('right', 'b')]) }],
    ['a box around fragments', { participants, steps: nested(3, [msg('m', 'a', 'b')]), boxes: [{ id: 'x', label: 'A box with a long label', members: ['a'] }] }],
    ['a numbered self-message in fragments', { participants, steps: nested(2, [msg('m', 'b', 'b', 'again')]), autonumber: 1 }],
  ];

  it.each(cases)('stands clear of everything drawn: %s', (_name, sequence) => {
    const l = sequenceLayout(sequence);
    const rects = [
      ...[...l.heads, ...l.activations, ...l.notes, ...l.fragments, ...l.boxes].map((p) => p.box),
      ...l.fragments.flatMap((f) => (f.tab ? [f.tab] : [])), ...l.messages.map((q) => messageReach(q)!),
    ];
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(SEQ.margin - 1e-9);
      expect(r.x + r.width).toBeLessThanOrEqual(l.width - SEQ.margin + 1e-9);
    }
    for (const h of l.heads) expect(h.box.x + h.box.width / 2).toBeCloseTo(l.columns.find((c) => c.id === h.id)!.x);
  });
});

it('fits a created head beside activations still open on its left', () => {
  const seq: SequenceData = {
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [...Array.from({ length: 16 }, () => ({ kind: 'activate', participant: 'a' }) as const),
      { kind: 'create', participant: 'b' }],
  };
  const { heads, activations } = sequenceLayout(seq);
  const head = heads.find(({ id }) => id === 'b')!.box;
  expect(head.x).toBeGreaterThan(Math.max(...activations.map(({ box }) => box.x + box.width)));
});

it('gathers interleaved box members and gives a shared member to its first box', () => {
  const seq: SequenceData = {
    participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], steps: [],
    boxes: [{ id: 'outer', members: ['a', 'c'], label: 'First' }, { id: 'inner', members: ['b', 'c'], label: 'Second' }],
  };
  const layout = sequenceLayout(seq);
  expect(layout.columns.map(({ id }) => id)).toEqual(['a', 'c', 'b']);
  const [first, second] = layout.boxes;
  expect(first!.box.x + first!.box.width).toBeLessThan(second!.box.x);
});


it.each([false, true])('contains nested activation bars, message endpoints, and a final cross (nested: %s)', (nested) => {
  const marks = (kind: 'activate' | 'deactivate', count: number): SeqStep[] =>
    Array.from({ length: count }, () => ({ kind, participant: 'b' }));
  const fragment = (id: string, steps: SeqStep[]): SeqStep => ({ kind: 'fragment', id, type: 'region', sections: [{ id: '0', steps }] });
  const within = (id: string, steps: SeqStep[]) => fragment(id, nested ? [fragment(`${id}-inner`, steps)] : steps);
  const l = sequenceLayout({
    participants: [{ id: 'a' }, { id: 'b' }],
    steps: [
      within('activations', [...marks('activate', 10), msg('inside', 'a', 'a'), ...marks('deactivate', 10)]),
      ...marks('activate', 12),
      within('incoming', [msg('deep', 'a', 'b')]),
      within('destroy', [{ kind: 'destroy', participant: 'b' }]),
      msg('after', 'a', 'a'),
    ],
  });
  const inner = nested ? '-inner' : '';
  const box = (id: string) => l.fragments.find((entry) => entry.id === id + inner)!.box;
  const bar = l.activations.find((entry) => entry.depth === 9 && entry.box.y < box('incoming').y)!;
  const incoming = l.messages.find((entry) => entry.id === 'deep')!;
  const cross = l.lifelines.find((entry) => entry.id === 'b')!.y1;
  expect(box('activations').x + box('activations').width).toBeGreaterThanOrEqual(bar.box.x + bar.box.width);
  expect(box('incoming').x + box('incoming').width).toBeGreaterThanOrEqual(incoming.x2);
  expect(box('destroy').y + box('destroy').height).toBeGreaterThanOrEqual(cross + SEQ.cross / 2);
});
