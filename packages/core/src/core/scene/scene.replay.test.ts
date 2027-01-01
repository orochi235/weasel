import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HistoryStep, SerializedOp } from '@weasel-js/history';
import type { Op } from 'core/ops/types';
import { createSetDataOp } from 'core/ops/setData';
import { createOpRegistry } from 'core/ops/registry';
import { createScene } from './scene';
import { asNodeId } from './types';
import type { RectPose } from '../geometry/unionBounds';

type Data = { fill: string };
const make = () => createScene<Data, 'main' | 'top', RectPose>({
  systemLayers: [{ id: 'main' }, { id: 'top' }],
  coalesceWindowMs: 500,
});
const box = (x: number): RectPose => ({ x, y: 0, width: 5, height: 5 });

/** What a sync layer sends for one step: its applied ops, through JSON. */
const wire = (step: HistoryStep): SerializedOp[] =>
  JSON.parse(JSON.stringify(step.entries.flatMap((e) => e.applied).map((op) => ({ name: op.name!, args: op.args }))));

/** `a`'s edits replayed on `b` as they are made, and every step `b` reports. */
function linked() {
  const a = make();
  const b = make();
  const bHeard: HistoryStep[] = [];
  a.history.observe((step) => b.replay(wire(step)));
  b.history.observe((step) => bHeard.push(step));
  return { a, b, bHeard };
}

describe('Scene.replay', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('makes a peer equal across edits, undo, redo and a history jump, recording nothing there', () => {
    const { a, b, bHeard } = linked();
    const bVersion = b.history.getVersion();
    const g = a.add({ kind: 'group', layer: 'main', pose: box(0), data: { fill: 'none' } });
    const m = a.add({ kind: 'mark', layer: 'main', pose: box(1), data: { fill: 'red' }, parent: g });
    const n = a.add({ kind: 'mark', layer: 'main', pose: box(2), data: { fill: 'blue' } });
    vi.advanceTimersByTime(1000);
    a.setPose(m, box(3));
    vi.advanceTimersByTime(100);
    a.setPose(m, box(4));
    vi.advanceTimersByTime(1000);
    a.batch('Restyle', () => {
      a.update(n, { data: { fill: 'green' } });
      a.setLayer(n, 'top');
      a.move(n, g);
    });
    a.remove(m);
    expect(b.toJSON()).toEqual(a.toJSON());

    a.undo();
    a.undo();
    expect(b.toJSON()).toEqual(a.toJSON());
    expect(b.get(m)?.pose).toEqual(box(4));
    a.undo();
    expect(b.get(m)?.pose).toEqual(box(1));
    a.redo();
    expect(b.toJSON()).toEqual(a.toJSON());
    a.jumpToHistoryIndex(1);
    expect(b.toJSON()).toEqual(a.toJSON());
    a.jumpToHistoryIndex(Number.POSITIVE_INFINITY);
    expect(b.toJSON()).toEqual(a.toJSON());
    expect(b.nodes.has(m)).toBe(false);

    expect(bHeard).toEqual([]);
    expect(b.history.getVersion()).toBe(bVersion);
    expect(b.historyEntries()).toEqual([]);
    expect(b.canUndo()).toBe(false);
  });

  it('applies a kind registerOp taught, and its undo, when both scenes register it', () => {
    const { a, b } = linked();
    const seen: Record<string, string[]> = { a: [], b: [] };
    for (const [key, s] of [['a', a], ['b', b]] as const) {
      s.registerOp<string>('app:tag', {
        apply: (tag) => { seen[key]!.push(tag); },
        revert: (tag) => { seen[key]!.splice(seen[key]!.lastIndexOf(tag), 1); },
      });
    }
    a.recordOp({ kind: 'app:tag', payload: 'x' });
    expect(seen.b).toEqual(['x']);
    a.undo();
    expect(seen.b).toEqual([]);
    a.redo();
    expect(seen.b).toEqual(['x']);
  });

  it('keeps an edit made after a replay out of the entry before it', () => {
    const a = make();
    const b = make();
    const id = b.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    a.loadState(b.toJSON());
    b.setPose(id, box(1));
    a.history.observe((step) => b.replay(wire(step)));
    a.update(id, { data: { fill: 'blue' } });
    b.setPose(id, box(2));
    expect(b.historyEntries()).toHaveLength(3);
    b.undo();
    expect(b.get(id)?.pose).toEqual(box(1));
  });

  it('throws on an unknown name before applying anything', () => {
    const b = make();
    const before = b.toJSON();
    const a = make();
    const steps: HistoryStep[] = [];
    a.history.observe((s) => steps.push(s));
    a.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    expect(() => b.replay([...wire(steps[0]!), { name: 'app:unknown', args: null }])).toThrow(/app:unknown/);
    expect(b.toJSON()).toEqual(before);
  });

  it('takes back what it applied when an op does not fit the peer', () => {
    const a = make();
    const steps: HistoryStep[] = [];
    a.history.observe((s) => steps.push(s));
    a.batch('Two', () => {
      a.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' }, id: asNodeId('fresh') });
      a.add({ kind: 'mark', layer: 'main', pose: box(1), data: { fill: 'red' }, id: asNodeId('taken') });
    });
    const b = make();
    b.add({ kind: 'mark', layer: 'main', pose: box(9), data: { fill: 'gray' }, id: asNodeId('taken') });
    const before = b.toJSON();
    expect(() => b.replay(wire(steps[0]!))).toThrow(/taken/);
    expect(b.toJSON()).toEqual(before);
  });

  it('takes back an op that wrote outside the scene when a later op throws, so a retry applies it once', () => {
    const counter = { at: 0 };
    const opRegistry = createOpRegistry();
    const inc = (by: number): Op => ({ name: 'app:inc', args: by, apply: () => { counter.at += by; }, invert: () => inc(-by) });
    opRegistry.register('app:inc', (by) => inc(by as number));
    opRegistry.register('app:boom', () => ({ name: 'app:boom', args: null, apply: () => { throw new Error('boom'); }, invert: () => { throw new Error('no'); } }));
    const b = createScene<Data, 'main' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'top' }], opRegistry });
    b.setHistoryAdapter(() => ({}));
    expect(() => b.replay([{ name: 'app:inc', args: 1 }, { name: 'app:boom', args: null }])).toThrow(/boom/);
    expect(counter.at).toBe(0);
    b.replay([{ name: 'app:inc', args: 1 }]);
    expect(counter.at).toBe(1);
  });

  it('restores a removed node before taking back the outside op that read it', () => {
    const sender = make();
    const id = sender.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    let removal: SerializedOp[] = [];
    sender.history.observe((step) => { removal = wire(step); });
    sender.remove(id);
    const registry = createOpRegistry();
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }], opRegistry: registry });
    scene.add({ id, kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    scene.setHistoryAdapter(() => ({}));
    const indexed = new Set<string>();
    const index = (add: boolean): Op => ({
      apply: () => {
        const key = scene.get(id)!.data.fill;
        if (add) indexed.add(key);
        else indexed.delete(key);
      },
      invert: () => index(!add),
    });
    registry.register('app:index', () => index(true));
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    expect(() => scene.replay([{ name: 'app:index', args: null }, ...removal, { name: 'app:refuse', args: null }]))
      .toThrow('refused');
    expect(indexed.size).toBe(0);
    expect(scene.get(id)?.data.fill).toBe('red');
  });

  it('takes back a registered op once when a later op throws: one apply, one revert, one round of its notices', () => {
    const b = make();
    const heard: string[] = [];
    b.registerOp<string>('app:tag', {
      apply: (tag) => { heard.push(`+${tag}`); },
      revert: (tag) => { heard.push(`-${tag}`); },
    });
    b.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => { throw new Error('refused'); } });
    expect(() => b.replay([{ name: 'app:tag', args: 'x' }, { name: 'app:refuse', args: null }])).toThrow('refused');
    expect(heard).toEqual(['+x', '-x']);
  });

  it('leaves the scene as it was when a kit op names a parent or node the peer does not hold', () => {
    const b = make();
    const x = b.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' }, id: asNodeId('x') });
    const node = (id: string) => ({ kind: 'mark', id, layer: 'main', pose: box(0), data: { fill: 'red' }, parent: null });
    const before = b.toJSON();
    expect(() => b.replay([{ name: 'kit:add', args: { ...node('n'), parent: 'p', index: 0 } }])).toThrow(/"p"/);
    expect(b.get(asNodeId('n'))).toBeUndefined();
    expect(() => b.replay([{ name: 'kit:move', args: { id: x, fromParent: null, fromIndex: 0, toParent: 'p', toIndex: 0 } }])).toThrow(/"p"/);
    expect(() => b.replay([{ name: 'kit:remove', args: {
      nodes: [node('x'), node('y')], detached: [{ id: 'x', parent: null, index: 0 }, { id: 'y', parent: null, index: 1 }],
    } }])).toThrow(/"y"/);
    expect(b.toJSON()).toEqual(before);
    expect([...b.roots]).toEqual([x]);
    expect(b.get(x)?.parent).toBeNull();
  });

  it('replays the undo and redo of consecutive reparenting edits inside the coalescing window', () => {
    const { a, b } = linked();
    const group = { kind: 'group', layer: 'main', pose: box(0), data: { fill: 'none' } } as const;
    const first = a.add(group);
    const second = a.add(group);
    const third = a.add(group);
    const id = a.add({ ...group, kind: 'mark', parent: first });
    vi.advanceTimersByTime(1000);
    a.move(id, second);
    a.move(id, third);
    expect(b.get(id)?.parent).toBe(third);
    for (const parent of [second, first]) {
      a.undo();
      expect(a.get(id)?.parent).toBe(parent);
      expect(b.toJSON()).toEqual(a.toJSON());
    }
    for (const parent of [second, third]) {
      a.redo();
      expect(a.get(id)?.parent).toBe(parent);
      expect(b.toJSON()).toEqual(a.toJSON());
    }
  });

  it('refuses a sibling reorder of a node the peer holds under another parent', () => {
    const b = make();
    const g = b.add({ kind: 'group', layer: 'main', pose: box(0), data: { fill: 'red' }, id: asNodeId('g') } as never);
    const x = b.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' }, id: asNodeId('x') });
    const before = b.toJSON();
    expect(() => b.replay([{ name: 'kit:move', args: { id: x, fromParent: g, fromIndex: 0, toParent: g, toIndex: 1 } }]))
      .toThrow(/reordered under "g"/);
    expect(b.toJSON()).toEqual(before);
    expect(b.get(x)?.parent).toBeNull();
  });

  it("refuses a removal's undo whose node the peer already holds under that id", () => {
    const a = make();
    const steps: HistoryStep[] = [];
    const x = a.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' }, id: asNodeId('x') });
    const b = make();
    b.loadState(a.toJSON());
    a.history.observe((s) => steps.push(s));
    a.remove(x);
    b.replay(wire(steps[0]!));
    b.add({ kind: 'mark', layer: 'main', pose: box(5), data: { fill: 'blue' }, id: x });
    a.undo();
    const before = b.toJSON();
    expect(() => b.replay(wire(steps[1]!))).toThrow(/collision on "x"/);
    expect(b.toJSON()).toEqual(before);
    expect([...b.roots]).toEqual([x]);
  });

  it("takes a refused peer replay back to what the receiver held, not to the sender's preimages", () => {
    const b = make();
    const id = (s: string) => asNodeId(s);
    const g = b.add({ kind: 'group', layer: 'main', pose: box(0), data: { fill: 'none' }, id: id('g') });
    const g2 = b.add({ kind: 'group', layer: 'main', pose: box(0), data: { fill: 'none' }, id: id('g2') });
    b.add({ kind: 'mark', layer: 'main', pose: box(7), data: { fill: 'reviewed' }, id: id('a') });
    b.add({ kind: 'mark', layer: 'main', pose: box(1), data: { fill: 'x' }, id: id('c'), parent: g2 });
    b.add({ kind: 'mark', layer: 'main', pose: box(2), data: { fill: 'newer' }, id: id('r') });
    b.doc.set('app:theme', 'dusk');
    const counts = { apply: 0, revert: 0 };
    b.registerOp<string>('app:tag', { apply: () => { counts.apply++; }, revert: () => { counts.revert++; } });
    b.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => { throw new Error('refused'); } });
    const before = b.toJSON();
    const rootsBefore = [...b.roots];
    const sent = (fill: string) => ({ kind: 'mark', id: 'r', layer: 'main', pose: box(0), data: { fill }, parent: null });
    // Each `from` is the sender's, which this receiver has since moved past.
    const ops: SerializedOp[] = [
      { name: 'kit:setData', args: { id: 'a', from: { fill: 'draft' }, to: { fill: 'ready' } } },
      { name: 'kit:setPose', args: { id: 'a', from: box(0), to: box(3) } },
      { name: 'kit:move', args: { id: 'c', fromParent: g2, fromIndex: 0, toParent: g, toIndex: 0 } },
      { name: 'kit:remove', args: { nodes: [sent('old')], detached: [{ id: 'r', parent: null, index: 0 }] } },
      { name: 'kit:setDoc', args: { key: 'app:theme', from: 'day', to: 'night' } },
      { name: 'kit:setLayerVisible', args: { layer: 'top', from: false, to: false } },
      { name: 'app:tag', args: 't' },
      { name: 'app:refuse', args: null },
    ];
    expect(() => b.replay(ops)).toThrow('refused');
    expect(b.toJSON()).toEqual(before);
    expect([...b.roots]).toEqual(rootsBefore);
    expect(b.get(id('c'))?.parent).toBe(g2);
    expect(b.get(id('r'))?.data).toEqual({ fill: 'newer' });
    expect(b.doc.get('app:theme')).toBe('dusk');
    expect(counts).toEqual({ apply: 1, revert: 1 });
    expect(b.canUndo()).toBe(true);
  });

  it('restores the receiver tree and its incarnations after a refused removal', () => {
    const sender = make();
    const receiver = make();
    let ops: SerializedOp[] = [];
    sender.history.observe((step) => { ops = wire(step); });
    const a = sender.add({ kind: 'group', layer: 'main', pose: box(0), data: { fill: 'red' } });
    receiver.replay(ops);
    const b = sender.add({ kind: 'group', layer: 'main', pose: box(1), data: { fill: 'blue' } });
    receiver.replay(ops);
    receiver.move(b, a);
    const before = [receiver.incarnation(a), receiver.incarnation(b)];
    sender.removeMany([a, b]);
    receiver.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    expect(() => receiver.replay([...ops, { name: 'app:refuse', args: null }])).toThrow('refused');
    expect(receiver.childrenOf(a)).toEqual([b]);
    expect([receiver.incarnation(a), receiver.incarnation(b)]).toEqual(before);

    expect(() => receiver.batch('Remove', () => {
      receiver.remove(a);
      throw new Error('refused');
    })).toThrow('refused');
    expect(receiver.childrenOf(a)).toEqual([b]);
    expect([receiver.incarnation(a), receiver.incarnation(b)]).toEqual(before);
  });

  it('restores the current node and sibling order after a refused undo of an add', () => {
    const sender = make();
    const receiver = make();
    let ops: SerializedOp[] = [];
    sender.history.observe((step) => { ops = wire(step); });
    const id = sender.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    receiver.replay(ops);
    const other = receiver.add({ kind: 'mark', layer: 'main', pose: box(3), data: { fill: 'green' } });
    receiver.update(id, { data: { fill: 'blue' } });
    receiver.move(id, null, 1);
    sender.undo();
    receiver.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    expect(() => receiver.replay([...ops, { name: 'app:refuse', args: null }])).toThrow('refused');
    expect(receiver.get(id)?.data.fill).toBe('blue');
    expect(receiver.renderOrder()).toEqual([other, id]);
  });

  it('joins applyBatch calls to the registered edit already running', () => {
    const scene = make();
    const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    scene.history.clear();
    const set = (from: string, to: string) => scene.applyBatch([
      createSetDataOp({ id, from: { fill: from }, to: { fill: to } }),
    ], 'Set fill', { setData: (_id: string, data: Data) => { scene.update(id, { data }); } });
    scene.registerOp('app:fill', { apply: () => { set('red', 'blue'); }, revert: () => { set('blue', 'red'); } });
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    const edit = { name: 'app:fill', args: null };
    expect(() => scene.replay([edit, { name: 'app:refuse', args: null }])).toThrow('refused');
    expect(scene.get(id)?.data.fill).toBe('red');
    expect(scene.history.undoDepth()).toBe(0);
    scene.recordOp({ kind: edit.name, payload: edit.args });
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(scene.get(id)?.data.fill).toBe('red');
    expect(scene.history.redoDepth()).toBe(1);
    scene.redo();
    expect(scene.get(id)?.data.fill).toBe('blue');
    expect(scene.history.undoDepth()).toBe(1);
  });

  it('takes back a nested external op through its successful registered owner only once', () => {
    const scene = make();
    let count = 0;
    const delta = (change: number): Op => ({
      apply: () => { count += change; }, invert: () => delta(-change),
    });
    scene.registerOp('app:counter', {
      apply: () => { scene.applyBatch([delta(1)], 'Count', undefined); },
      revert: () => { scene.applyBatch([delta(-1)], 'Count', undefined); },
    });
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    expect(() => scene.replay([{ name: 'app:counter', args: null }, { name: 'app:refuse', args: null }])).toThrow('refused');
    expect(count).toBe(0);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it.each([1, 2])('reverts a registered write nested %i levels once', (depth) => {
    const scene = make();
    let count = 0;
    scene.registerOp<number>('app:count-0', {
      apply: (delta) => { count += delta; },
      revert: (delta) => { count -= delta; },
    });
    for (let level = 1; level <= depth; level++) {
      const kind = `app:count-${level - 1}`;
      scene.registerOp<number>(`app:count-${level}`, {
        apply: (payload) => { scene.recordOp({ kind, payload }); },
        revert: (payload) => { scene.recordOp({ kind, payload: -payload }); },
      });
    }
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    expect(() => scene.replay([{ name: `app:count-${depth}`, args: 1 }, { name: 'app:refuse', args: null }])).toThrow('refused');
    expect(count).toBe(0);
  });

  it('records a scene subscriber edit after a refused replay', () => {
    const scene = make();
    const id = scene.add({ kind: 'mark', layer: 'main', pose: box(0), data: { fill: 'red' } });
    scene.history.clear();
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    const off = scene.subscribe(() => {
      off();
      scene.setPose(id, box(7));
    });
    expect(() => scene.replay([
      { name: 'kit:setPose', args: { id, from: box(0), to: box(3) } },
      { name: 'app:refuse', args: null },
    ])).toThrow('refused');
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(scene.get(id)?.pose).toEqual(box(0));
  });

  it.each(['app:title', 'revert:app:title'])('restores the receiver title after a refused %s', (name) => {
    const scene = make();
    let title = 'Reviewed';
    scene.registerOp<{ from: string; to: string }>('app:title', {
      apply: ({ to }) => { title = to; },
      revert: ({ from }) => { title = from; },
      preimage: (payload, forward) => forward ? { ...payload, from: title } : { ...payload, to: title },
    });
    scene.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => {} });
    expect(() => scene.replay([
      { name, args: { from: 'Draft', to: 'Published' } },
      { name: 'app:refuse', args: null },
    ])).toThrow('refused');
    expect(title).toBe('Reviewed');
  });

  it("takes a refused peer undo back to what the receiver held, not to the payload's other half", () => {
    const b = make();
    const a = b.add({ kind: 'mark', layer: 'main', pose: box(7), data: { fill: 'reviewed' }, id: asNodeId('a') });
    b.registerOp('app:refuse', { apply: () => { throw new Error('refused'); }, revert: () => { throw new Error('refused'); } });
    const before = b.toJSON();
    expect(() => b.replay([
      { name: 'revert:kit:setData', args: { id: a, from: { fill: 'draft' }, to: { fill: 'ready' } } },
      { name: 'app:refuse', args: null },
    ])).toThrow('refused');
    expect(b.toJSON()).toEqual(before);
  });

  it('lets a peer replay that lands write over a newer value: last writer wins', () => {
    const b = make();
    const a = b.add({ kind: 'mark', layer: 'main', pose: box(7), data: { fill: 'reviewed' }, id: asNodeId('a') });
    b.replay([{ name: 'kit:setData', args: { id: a, from: { fill: 'draft' }, to: { fill: 'ready' } } }]);
    expect(b.get(a)?.data).toEqual({ fill: 'ready' });
  });

  it('refuses inside another edit', () => {
    const b = make();
    expect(() => b.batch('Outer', () => b.replay([]))).toThrow(/inside another edit/);
  });
});
