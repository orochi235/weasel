import { describe, expect, it } from 'vitest';
import { createHistory, _journalAccessInternal, type CreateHistoryOptions, type HistorySession } from './history';
import type { Op } from './op';

interface Doc { values: Record<string, number>; nodes: Set<string> }

const setOp = (key: string, from: number, to: number): Op => ({
  name: 'set', args: { key, from, to }, coalesceKey: key,
  apply: (doc) => { (doc as Doc).values[key] = to; },
  invert: () => setOp(key, to, from),
});
const addOp = (by: number): Op => ({
  name: 'add', args: { by },
  apply: (doc) => { (doc as Doc).values.sum! += by; },
  invert: () => addOp(-by),
});
/** Reports 'noop' when the node is already as asked. */
const nodeOp = (id: string, there: boolean): Op => ({
  name: 'node', args: { id, there },
  apply: (doc) => {
    const { nodes } = doc as Doc;
    if (nodes.has(id) === there) return 'noop';
    if (there) nodes.add(id);
    else nodes.delete(id);
    return true;
  },
  invert: () => nodeOp(id, !there),
});

/** A history over named numbers, `set` coalescing by name inside 10 ms and `wait` stepping past that. */
function open(options: CreateHistoryOptions = {}) {
  const doc: Doc = { values: { x: 0, y: 0, sum: 0 }, nodes: new Set() };
  let now = 0;
  let selected: readonly string[] = [];
  const selection = { get: () => selected, set: (ids: readonly string[]) => { selected = [...ids]; } };
  const history = createHistory(doc, { now: () => now, coalesceWindowMs: 10, selection, ...options });
  return {
    doc, history, selection,
    set: (key: string, to: number) => history.applyOps([setOp(key, doc.values[key]!, to)], `${key}${to}`),
    add: (by: number) => history.applyOps([addOp(by)], `add${by}`),
    wait: () => { now += 100; },
    labels: () => {
      const { undo, redo } = history.entries();
      return [undo.map((e) => e.label), redo.map((e) => e.label)];
    },
  };
}

describe('History.beginSession', () => {
  it('holds edits once it records one, an undo included, and none once closed', () => {
    const t = open();
    t.add(1);
    const session = t.history.beginSession();
    expect(session.holdsEdits()).toBe(false);
    t.history.undo();
    expect(session.holdsEdits()).toBe(true);
    session.end();
    expect(session.holdsEdits()).toBe(false);
    const next = t.history.beginSession();
    t.add(2);
    expect(next.holdsEdits()).toBe(true);
    next.discard();
    expect(next.holdsEdits()).toBe(false);
  });

  it('holds no edits for what a journal opened before it wrote', () => {
    const t = open();
    const journal = t.history.beginJournal({ label: 'j' });
    journal.applyOps([addOp(1)], 'add1');
    journal.suspend();
    const session = t.history.beginSession();
    expect(session.holdsEdits()).toBe(false);
  });

  it('takes back an edit an earlier observer discards on hearing, which was logged before it heard', () => {
    const t = open();
    let session: HistorySession | undefined;
    t.history.observe((step) => {
      if (step.kind === 'push' && t.doc.values.x === 5) session?.discard();
    });
    session = t.history.beginSession();
    t.set('x', 5);
    expect(t.doc.values.x).toBe(0);
    expect(t.labels()).toEqual([[], []]);
    expect(session.isOpen()).toBe(false);
  });

  it('is done before a listener hears it, so an edit the listener makes stays', () => {
    const t = open();
    t.history.observe((step) => {
      if (step.kind === 'discard') t.add(10);
    });
    const session = t.history.beginSession();
    t.add(1);
    session.discard();
    expect(t.doc.values.sum).toBe(10);
    expect(t.labels()).toEqual([['add10'], []]);
  });

  it('does nothing when a listener asks for it again as it hears it', () => {
    const t = open();
    const session = t.history.beginSession();
    const kinds: string[] = [];
    t.history.observe((step) => {
      kinds.push(step.kind);
      session.discard();
    });
    t.wait();
    t.add(1);
    expect(t.doc.values.sum).toBe(0);
    expect(kinds).toEqual(['push', 'discard']);
    expect(t.labels()).toEqual([[], []]);
  });

  it('reports one discard step holding what it applied and the entries it took away', () => {
    const t = open();
    const steps: { kind: string; ids: number[]; applied: number }[] = [];
    t.history.observe((step) => steps.push({ kind: step.kind, ids: step.entries.map((e) => e.id), applied: step.applied?.length ?? -1 }));
    const session = t.history.beginSession();
    t.add(1);
    steps.length = 0;
    session.discard();
    expect(steps).toEqual([{ kind: 'discard', ids: [1], applied: 1 }]);
  });

  it('leaves the entries a restore put in place alone, whatever their ids, and takes back its own', () => {
    const other = open();
    other.set('y', 3);
    const t = open({
      rebuildOp: (name, args) => {
        const { key, from, to } = args as { key: string; from: number; to: number };
        return name === 'set' ? setOp(key, from, to) : null;
      },
    });
    const session = t.history.beginSession();
    t.set('x', 1);
    t.history.restore(other.history.serialize());
    expect(t.history.entries().undo.map((e) => e.id)).toEqual([1]);
    session.discard();
    expect(t.doc.values.x).toBe(0);
    expect(t.labels()).toEqual([['y3', 'Discard'], []]);
    t.history.undo();
    expect(t.doc.values.x).toBe(1);
  });

  it('puts the selection from entry back when it takes back an edit coalesced into an entry from before', () => {
    const t = open();
    t.selection.set(['a']);
    t.set('x', 1);
    t.selection.set(['b']);
    const session = t.history.beginSession();
    t.set('x', 2);
    session.discard();
    expect([t.doc.values.x, t.selection.get()]).toEqual([1, ['b']]);
    t.history.undo();
    expect([t.doc.values.x, t.selection.get()]).toEqual([0, ['a']]);
  });

  it('takes back only what changed something, so a node an undo skipped stays absent', () => {
    const t = open();
    t.history.applyOps([nodeOp('n', true)], 'add n');
    t.doc.nodes.delete('n');
    const session = t.history.beginSession();
    t.history.undo();
    t.history.clear();
    session.discard();
    expect(t.doc.nodes.has('n')).toBe(false);
    expect(t.labels()).toEqual([[], []]);
  });

  it('uses no branch room, so an unrelated alternate future survives under its own id', () => {
    const t = open({ branching: true, historyLimit: 1 });
    t.set('x', 1);
    t.history.undo();
    t.history.dropRedo();
    const [alternate] = t.history.branches();
    const session = t.history.beginSession();
    t.wait();
    t.set('y', 1);
    session.discard();
    expect(t.history.branches()).toEqual([alternate]);
    expect(t.doc.values).toEqual({ x: 0, y: 0, sum: 0 });
  });

  it('brings back a redo entry a push evicted whole, the selection it was undone from included', () => {
    const t = open();
    t.selection.set(['a']);
    t.set('x', 1);
    t.selection.set(['b']);
    t.history.undo();
    const session = t.history.beginSession();
    t.wait();
    t.set('y', 1);
    session.discard();
    expect(t.labels()).toEqual([[], ['x1']]);
    t.history.redo();
    expect([t.doc.values.x, t.selection.get()]).toEqual([1, ['b']]);
  });

  it('keeps its log bounded through a long run of edits made and undone', () => {
    const t = open({ historyLimit: 3 });
    const session = t.history.beginSession();
    const log = () => _journalAccessInternal(t.history).writes!.log.length;
    for (let i = 1; i <= 50; i++) {
      t.wait();
      t.set('x', i);
      t.history.undo();
      t.history.redo();
      t.history.undo();
    }
    expect(log()).toBe(0);
    t.set('x', 99);
    expect(log()).toBe(1);
    session.discard();
    expect(t.doc.values.x).toBe(0);
  });

  it('takes back a journal committed inside it, and refuses while one opened in it is still open', () => {
    const t = open();
    const session = t.history.beginSession();
    const journal = t.history.beginJournal({ label: 'j' });
    journal.applyOps([setOp('x', 0, 4)], 'x4');
    journal.suspend();
    expect(() => session.discard()).toThrow(/journal/);
    expect(session.isOpen()).toBe(true);
    t.history.resumeJournal(journal);
    journal.commit();
    session.discard();
    expect(t.doc.values.x).toBe(0);
    expect(t.labels()).toEqual([[], []]);
  });

  it('keeps every edit when ended, and refuses a second session while one is open', () => {
    const t = open();
    const session = t.history.beginSession();
    expect(() => t.history.beginSession()).toThrow(/already open/);
    t.set('x', 1);
    session.end();
    session.discard();
    expect(t.doc.values.x).toBe(1);
    expect(t.history.beginSession().isOpen()).toBe(true);
  });

  it('reports to onEvict the entries it took away', () => {
    const evicted: string[] = [];
    const t = open({ onEvict: (e) => evicted.push(e.label) });
    const session = t.history.beginSession();
    t.set('x', 1);
    session.discard();
    expect(evicted).toEqual(['x1']);
  });

  it('makes again what it took back when an op throws, and stays open', () => {
    const t = open();
    let fail = false;
    const flaky: Op = {
      name: 'flaky', args: {},
      apply: () => { if (fail) throw new Error('flaky'); },
      invert: () => ({ name: 'flaky', args: {}, apply: () => { if (fail) throw new Error('flaky'); }, invert: () => flaky }),
    };
    const session = t.history.beginSession();
    t.history.applyOps([flaky], 'flaky');
    t.wait();
    t.set('x', 1);
    fail = true;
    expect(() => session.discard()).toThrow('flaky');
    expect(t.doc.values.x).toBe(1);
    expect(session.isOpen()).toBe(true);
    fail = false;
    session.discard();
    expect(t.doc.values.x).toBe(0);
  });
});
