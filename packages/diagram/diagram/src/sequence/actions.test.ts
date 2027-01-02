import { createScene, type RectPose } from '@weasel-js/core';
import type { ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { createSequenceDragAction } from './actions';
import { findStep } from './edit';
import { SEQ_FIXTURE as data } from './fixture';
import { SEQUENCE_AFFORDANCE_KIND, placedSequences, type SequenceScratch } from './layer';
import { commitSequence, type SequenceEdit } from './commit';
import { sequenceSpecs } from './specs';
import { sequenceRootOf } from './trait';
import type { SeqMessage, SequenceData } from './types';

const AT = { x: 40, y: 30 };
const KEYS = { alt: false, shift: false, meta: false, ctrl: false };

const message = (id: string, from: string, to: string, more: Partial<SeqMessage> = {}): SeqMessage =>
  ({ kind: 'message', id, from, to, line: 'solid', head: 'arrow', ...more });

const sceneOf = (seq: SequenceData = data) => createScene<unknown, 'main', RectPose>({
  systemLayers: [{ id: 'main' }], initial: sequenceSpecs(seq, { id: 'seq', at: AT }) as never, registry: withDiagramRegistry(),
});

type Scene = ReturnType<typeof sceneOf>;

function drag(scene: Scene, press: Vec2, scratch: Omit<SequenceScratch, 'targetId' | 'root'>, commit?: (edit: SequenceEdit) => void) {
  const deps = { scene } as unknown as ActionDeps;
  const ctxAt = (p: Vec2) => ({
    world: p, screen: p, modifiers: KEYS, deps,
    drag: {
      start: press, current: p, delta: { x: p.x - press.x, y: p.y - press.y },
      affordance: { kind: SEQUENCE_AFFORDANCE_KIND, payload: { targetId: 'seq', root: 'seq', ...scratch } },
    },
  }) as unknown as InvocationCtx;
  const invoker = createSequenceDragAction(commit ? { commit } : {}).invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = invoker.start(ctxAt(press), undefined) as OngoingHandle;
  const to = (p: Vec2, reason: 'commit' | 'cancel' = 'commit') => {
    handle.onMove!(ctxAt(p));
    handle.onEnd!(ctxAt(p), reason);
  };
  return { handle, ctxAt, to };
}

const geometry = (scene: Scene) => placedSequences(scene as never)[0]!.geometry;
const dataOf = (scene: Scene) => sequenceRootOf(scene.get('seq' as never)!)!.sequence;

describe('createSequenceDragAction', () => {
  it('hands a host commit the deps the drag started with, when its end carries none', () => {
    const scene = sceneOf();
    const m5 = geometry(scene).messages.find((m) => m.id === 'm5')!;
    const press = { x: AT.x + (m5.x1 + m5.x2) / 2, y: AT.y + m5.y };
    const applyOps = () => {};
    const seen: unknown[] = [];
    const invoker = createSequenceDragAction({ commit: (_edit, ctx) => seen.push(ctx.deps.applyOps) }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const ctxAt = (p: Vec2, deps: unknown) => ({
      world: p, screen: p, modifiers: KEYS, deps,
      drag: { start: press, current: p, delta: { x: p.x - press.x, y: p.y - press.y },
        affordance: { kind: SEQUENCE_AFFORDANCE_KIND, payload: { targetId: 'seq', root: 'seq', part: 'step', id: 'm5' } } },
    }) as unknown as InvocationCtx;
    const handle = invoker.start(ctxAt(press, { scene, applyOps }), undefined) as OngoingHandle;
    const slot = geometry(scene).slots.find((s) => s.place.parent?.fragment === 'f1' && s.place.parent.section === 1 && s.place.index === 1)!;
    const to = { x: press.x, y: AT.y + slot.y };
    handle.onMove!(ctxAt(to, {}));
    handle.onEnd!(ctxAt(to, {}), 'commit');
    expect(seen).toEqual([applyOps]);
  });

  it('drags a message into a fragment section as one undo entry, previewing it along the way', () => {
    const scene = sceneOf();
    const g = geometry(scene);
    const m5 = g.messages.find((m) => m.id === 'm5')!;
    const slot = g.slots.find((s) => s.place.parent?.fragment === 'f1' && s.place.parent.section === 1 && s.place.index === 1)!;
    const press = { x: AT.x + (m5.x1 + m5.x2) / 2, y: AT.y + m5.y };
    const { handle, ctxAt, to } = drag(scene, press, { part: 'step', id: 'm5' });
    handle.onMove!(ctxAt({ x: press.x, y: AT.y + slot.y }));
    expect([...handle.previewIds!()!]).toContain('seq/msg:m5');
    expect((handle.previewPose!('seq/msg:m5') as RectPose).y).toBeLessThan((scene.get('seq/msg:m5' as never)!.pose as RectPose).y);
    const before = scene.historyIndex();
    to({ x: press.x, y: AT.y + slot.y });
    const frag = findStep(dataOf(scene).steps, 'f1');
    expect(frag?.kind === 'fragment' && frag.sections[1]!.steps.map((s) => ('id' in s ? s.id : s.kind))).toEqual(['m3', 'm5']);
    expect(scene.historyIndex()).toBe(before + 1);
    scene.undo();
    expect(dataOf(scene)).toEqual(data);
  });

  it('carries a numbered message\'s digit, and a fragment\'s type label and every step inside it', () => {
    const numbered = { ...data, autonumber: 1 };
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: sequenceSpecs(numbered, { id: 'seq', at: AT }) as never, registry: withDiagramRegistry(),
    });
    const g = geometry(scene);
    const m1 = g.messages.find((m) => m.id === 'm1')!;
    const press = { x: AT.x + (m1.x1 + m1.x2) / 2, y: AT.y + m1.y };
    const msg = drag(scene, press, { part: 'step', id: 'm1' });
    msg.handle.onMove!(msg.ctxAt({ x: press.x, y: press.y + 40 }));
    expect(msg.handle.previewIds!()).toEqual(expect.arrayContaining(['seq/msg:m1/number', 'seq/msg:m1/number/text']));
    const tab = g.fragments!.find((f) => f.id === 'f1')!.grip;
    const grip = { x: AT.x + tab.x + 2, y: AT.y + tab.y + 2 };
    const frag = drag(scene, grip, { part: 'step', id: 'f1' });
    frag.handle.onMove!(frag.ctxAt({ x: grip.x, y: grip.y + 40 }));
    expect(frag.handle.previewIds!()).toEqual(expect.arrayContaining([
      'seq/frag:f1/tab', 'seq/frag:f1/type', 'seq/msg:m2', 'seq/msg:m2/text', 'seq/msg:m3/number/text',
    ]));
  });

  it('drags a head past its neighbor to reorder participants', () => {
    const scene = sceneOf();
    const g = geometry(scene);
    const head = g.heads.find((h) => h.id === 'a')!;
    const press = { x: AT.x + head.box.x + head.box.width / 2, y: AT.y + head.box.y + 5 };
    drag(scene, press, { part: 'head', id: 'a' }).to({ x: AT.x + g.columns[1]!.x + 10, y: press.y });
    expect(dataOf(scene).participants.map((p) => p.id)).toEqual(['b', 'a', 'c']);
  });

  it('uses the carried center when a participant head is grabbed off-center', () => {
    const scene = sceneOf();
    const [first, second] = geometry(scene).columns;
    const press = { x: AT.x + first!.x + 20, y: AT.y + geometry(scene).heads[0]!.box.y + 5 };
    drag(scene, press, { part: 'head', id: 'a' }).to({ ...press, x: AT.x + second!.x + 5 });
    expect(dataOf(scene).participants.map((participant) => participant.id)).toEqual(['a', 'b', 'c']);
  });

  it('preserves an intervening label edit when reconnecting a message', () => {
    const scene = sceneOf();
    const m = geometry(scene).messages.find((message) => message.id === 'm2')!;
    const y = AT.y + m.y;
    const { to } = drag(scene, { x: AT.x + m.x2, y }, { part: 'end', id: m.id, end: 'to' });
    commitSequence(scene as never, 'seq', {
      ...data, participants: data.participants.map((p) => p.id === 'c' ? { ...p, label: 'Casey' } : p),
    }, 'Rename participant');
    to({ x: AT.x + geometry(scene).columns[2]!.x, y });
    expect(dataOf(scene).participants[2]?.label).toBe('Casey');
    expect(findStep(dataOf(scene).steps, 'm2')).toMatchObject({ to: 'c' });
  });

  it('drags a message end onto another lifeline', () => {
    const scene = sceneOf();
    const g = geometry(scene);
    const m2 = g.messages.find((m) => m.id === 'm2')!;
    drag(scene, { x: AT.x + m2.x2, y: AT.y + m2.y }, { part: 'end', id: 'm2', end: 'to' }).to({ x: AT.x + g.columns[2]!.x - 4, y: AT.y + m2.y });
    const m = findStep(dataOf(scene).steps, 'm2');
    expect(m?.kind === 'message' && m.to).toBe('c');
  });

  describe('what an end drag previews', () => {
    /** Drags message `id`'s destination to participant `to`, and checks each part's preview against where the drop draws it. */
    const reconnected = (seq: SequenceData, id: string, to: string, parts: string[]) => {
      const scene = sceneOf(seq);
      const m = geometry(scene).messages.find((q) => q.id === id)!;
      const column = (p: string) => geometry(scene).columns.find((c) => c.id === p)!.x;
      const own = seq.steps.find((s): s is SeqMessage => s.kind === 'message' && s.id === id)!.to;
      const press = { x: AT.x + m.x2, y: AT.y + (m.loopY ?? m.y) };
      const { handle, ctxAt } = drag(scene, press, { part: 'end', id, end: 'to' });
      const at = ctxAt({ ...press, x: press.x + column(to) - column(own) });
      handle.onMove!(at);
      const seen = parts.map((part) => ({ pose: handle.previewPose!(`seq/${part}`) as RectPose, data: handle.previewData!(`seq/${part}`) }));
      handle.onEnd!(at, 'commit');
      expect(findStep(dataOf(scene).steps, id)).toMatchObject({ to });
      parts.forEach((part, i) => {
        const node = scene.get(`seq/${part}` as never)!;
        const pose = node.pose as RectPose;
        for (const k of ['x', 'y', 'width', 'height'] as const) expect(seen[i]!.pose[k]).toBeCloseTo(pose[k]);
        expect(seen[i]!.data).toEqual(node.data);
      });
      return seen[0]!.pose;
    };

    it('draws the line the drop commits, either way round, and its cross', () => {
      const seq = { ...data, steps: [message('m1', 'b', 'a'), message('m5', 'b', 'c', { head: 'cross' })] };
      reconnected(seq, 'm1', 'c', ['msg:m1']);
      reconnected(seq, 'm5', 'a', ['msg:m5', 'msg:m5/cross']);
      const both = { ...data, steps: [message('m5', 'b', 'c', { head: 'cross', both: true })] };
      for (const to of ['a', 'b']) reconnected(both, 'm5', to, ['msg:m5', 'msg:m5/cross', 'msg:m5/cross:from']);
    });

    it('draws a loop where the drop closes one, and a line where it opens one', () => {
      expect(reconnected(data, 'm1', 'a', ['msg:m1']).height).toBeGreaterThan(0);
      expect(reconnected(data, 'm4', 'c', ['msg:m4']).height).toBe(0);
    });

    it('leaves the message as it stands while the end is nearest its own lifeline', () => {
      const scene = sceneOf();
      const m = geometry(scene).messages.find((q) => q.id === 'm5')!;
      const press = { x: AT.x + m.x2, y: AT.y + m.y };
      const { handle, ctxAt } = drag(scene, press, { part: 'end', id: m.id, end: 'to' });
      handle.onMove!(ctxAt({ ...press, x: press.x - 20 }));
      for (const id of ['seq/msg:m5', 'seq/msg:m5/cross']) expect(handle.previewPose!(id)).toEqual(scene.get(id as never)!.pose);
    });
  });

  it('commits nothing for a still press or a cancel, and hands a host commit the edit instead of writing it', () => {
    const scene = sceneOf();
    const edits: SequenceEdit[] = [];
    const g = geometry(scene);
    const head = g.heads.find((h) => h.id === 'c')!;
    const press = { x: AT.x + head.box.x + 4, y: AT.y + head.box.y + 4 };
    const still = drag(scene, press, { part: 'head', id: 'c' }, (e) => edits.push(e));
    still.handle.onEnd!(still.ctxAt(press), 'commit');
    drag(scene, press, { part: 'head', id: 'c' }, (e) => edits.push(e)).to({ x: AT.x, y: press.y }, 'cancel');
    expect(edits).toHaveLength(0);
    drag(scene, press, { part: 'head', id: 'c' }, (e) => edits.push(e)).to({ x: AT.x, y: press.y });
    expect(edits.map((e) => [e.id, e.label, e.data.participants[0]!.id])).toEqual([['seq', 'Move participant', 'c']]);
    expect(dataOf(scene)).toBe(data);
  });

  describe('what a row carries', () => {
    const carry = (seq: SequenceData, id: string, dy: number) => {
      const scene = sceneOf(seq);
      const press = { x: AT.x + 60, y: AT.y + 60 };
      const { handle, ctxAt } = drag(scene, press, { part: 'step', id });
      handle.onMove!(ctxAt({ x: press.x, y: press.y + dy }));
      const pose = (part: string) => scene.get(`seq/${part}` as never)!.pose as RectPose;
      return { ids: handle.previewIds!()!, was: pose, now: (part: string) => handle.previewPose!(`seq/${part}`) as RectPose | null };
    };
    const call = message('m1', 'a', 'b', { activate: 'to' });
    const reply = message('m2', 'b', 'a', { deactivate: 'from' });
    const inFragment = (steps: SequenceData['steps']): SequenceData =>
      ({ ...data, steps: [{ kind: 'fragment', id: 'f1', type: 'loop', sections: [{ steps }] }] });

    it('moves a bar whole with a fragment holding both its ends, flags or marks, nested or not', () => {
      const marks = inFragment([{ kind: 'activate', participant: 'b' }, message('m1', 'a', 'b'), { kind: 'deactivate', participant: 'b' }]);
      const nested = inFragment(inFragment([call, reply]).steps.map((s) => ({ ...s, id: 'f2' }) as typeof s));
      for (const seq of [inFragment([call, reply]), marks, nested]) {
        const { was, now } = carry(seq, 'f1', 30);
        expect(now('act:0')).toEqual({ ...was('act:0'), y: was('act:0').y + 30 });
      }
    });

    it('moves only the end of a bar the row draws, never past the other', () => {
      const seq = { ...data, steps: [call, reply] };
      const top = carry(seq, 'm1', 5);
      const bar = top.was('act:0');
      expect(top.now('act:0')).toEqual({ ...bar, y: bar.y + 5, height: bar.height - 5 });
      expect(carry(seq, 'm1', 500).now('act:0')).toEqual({ ...bar, y: bar.y + bar.height, height: 0 });
      expect(carry(seq, 'm2', 20).now('act:0')).toEqual({ ...bar, height: bar.height + 20 });
      expect(carry(seq, 'm2', -500).now('act:0')).toEqual({ ...bar, height: 0 });
    });

    it('keeps the foot of a bar nothing closes', () => {
      const { was, now } = carry({ ...data, steps: [call] }, 'm1', 5);
      expect(now('act:0')).toEqual({ ...was('act:0'), y: was('act:0').y + 5, height: was('act:0').height - 5 });
    });

    it('leaves a participant and a box that share the row\'s id', () => {
      const { ids } = carry({ ...data, steps: [message('a', 'a', 'b', { text: 'hi', activate: 'from' })], boxes: [{ id: 'a', label: 'Box', members: ['a'] }] }, 'a', 20);
      expect([...ids].sort()).toEqual(['seq/act:0', 'seq/msg:a', 'seq/msg:a/text']);
    });
  });

  describe('where a drop lands', () => {
    const stepIds = (scene: Scene) => dataOf(scene).steps.map((s) => ('id' in s ? s.id : s.kind));

    it('keeps an end on its lifeline through a vertical drag, however far out its bars draw it', () => {
      const nested = Array.from({ length: 30 }, () => ({ kind: 'activate' as const, participant: 'a' }));
      const scene = sceneOf({ participants: [{ id: 'a' }, { id: 'b' }], steps: [...nested, message('m1', 'a', 'b')] });
      const { columns, messages } = geometry(scene);
      const m = messages[0]!;
      expect(m.x1 - columns[0]!.x).toBeGreaterThan(columns[1]!.x - m.x1);
      const press = { x: AT.x + m.x1, y: AT.y + m.y };
      drag(scene, press, { part: 'end', id: 'm1', end: 'from' }).to({ x: press.x, y: press.y + 6 });
      expect(dataOf(scene).steps.at(-1)).toMatchObject({ from: 'a', to: 'b' });
    });

    it('leaves a row dragged out and back where it was, trailing marks included', () => {
      const scene = sceneOf({ ...data, steps: [message('m1', 'a', 'b'), { kind: 'activate', participant: 'a' }, { kind: 'activate', participant: 'b' }] });
      const m = geometry(scene).messages[0]!;
      const press = { x: AT.x + (m.x1 + m.x2) / 2, y: AT.y + m.y };
      const { handle, ctxAt, to } = drag(scene, press, { part: 'step', id: 'm1' });
      handle.onMove!(ctxAt({ x: press.x, y: press.y + 90 }));
      to(press);
      expect(stepIds(scene)).toEqual(['m1', 'activate', 'activate']);
      drag(scene, press, { part: 'step', id: 'm1' }).to({ x: press.x, y: press.y + 90 });
      expect(stepIds(scene)).toEqual(['activate', 'activate', 'm1']);
    });

    it('never aims a fragment at a slot inside itself or one nested in it', () => {
      const rows = (n: string) => [1, 2, 3].map((k) => message(`${n}${k}`, 'a', 'b', { text: 'row' }));
      const scene = sceneOf({ ...data, steps: [
        message('m0', 'a', 'b'),
        { kind: 'fragment', id: 'f1', type: 'loop', sections: [{ steps: [...rows('p'), { kind: 'fragment', id: 'f2', type: 'opt', sections: [{ steps: rows('q') }] }] }] },
        { kind: 'activate', participant: 'a' }, { kind: 'activate', participant: 'b' }, message('m9', 'a', 'b'),
      ] });
      const g = geometry(scene);
      const grip = g.fragments!.find((f) => f.id === 'f1')!.grip;
      const press = { x: AT.x + grip.x + 2, y: AT.y + grip.y + 2 };
      // Its own last slot stands closer to this point than any slot it can go to.
      const inner = g.slots.filter((s) => s.place.parent?.fragment === 'f1').at(-1)!;
      drag(scene, press, { part: 'step', id: 'f1' }).to({ x: press.x, y: AT.y + inner.y });
      expect(stepIds(scene)).toEqual(['m0', 'activate', 'activate', 'f1', 'm9']);
    });
  });

  it.each([
    ['a row', { part: 'step', id: 'm5' }],
    ['a head', { part: 'head', id: 'a' }],
    ['an end', { part: 'end', id: 'm5', end: 'from' }],
  ] as const)('edits nothing where another sequence takes the root\'s id while %s is dragged', (_name, scratch) => {
    const scene = sceneOf();
    const m = geometry(scene).messages.find((q) => q.id === 'm5')!;
    const press = { x: AT.x + (scratch.part === 'head' ? geometry(scene).columns[0]!.x : m.x1), y: AT.y + (scratch.part === 'head' ? 20 : m.y) };
    const far = { x: scratch.part === 'end' ? AT.x : press.x + 400, y: scratch.part === 'step' ? AT.y : press.y };
    const { handle, ctxAt, to } = drag(scene, press, scratch);
    handle.onMove!(ctxAt(far));
    expect(handle.previewIds!()).not.toBeNull();
    scene.remove('seq' as never);
    for (const spec of sequenceSpecs(data, { id: 'seq', at: AT })) scene.add(spec as never);
    handle.onMove!(ctxAt(far));
    expect(handle.previewIds!()).toBeNull();
    to(far);
    expect(dataOf(scene)).toBe(data);
    drag(scene, press, scratch).to(far);
    expect(dataOf(scene)).not.toBe(data);
  });
});
