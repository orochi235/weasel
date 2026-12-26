import { describe, expect, it } from 'vitest';
import { createHistory } from './history';
import type { HistoryStep } from './historyTypes';
import type { Op } from './op';

interface Box { v: number }

function setOp(from: number, to: number): Op {
  return {
    name: 'test:set',
    args: { id: 'box', from, to },
    coalesceKey: 'v',
    apply(a: Box) { a.v = to; },
    invert: () => setOp(to, from),
  } as Op;
}

function open(opts: { coalesceWindowMs?: number; branching?: boolean } = {}) {
  const box = { v: 0 };
  const history = createHistory(box, opts);
  const steps: HistoryStep[] = [];
  const off = history.observe((s) => steps.push(s));
  const summary = () => steps.map((s) => [s.kind, s.entries.map((e) => `${e.id}:${e.label}:${e.ops.length}`)]);
  return { box, history, steps, off, summary };
}

describe('History.observe', () => {
  it('reports each push with the entry it made and the ops it holds', () => {
    const t = open();
    const op = setOp(0, 1);
    t.history.applyOps([op], 'Nudge');
    t.history.recordEntry([setOp(1, 2)], 'Commit');
    expect(t.summary()).toEqual([['push', ['1:Nudge:1']], ['push', ['2:Commit:1']]]);
    expect(t.steps[0]!.entries[0]!.ops[0]).toBe(op);
  });

  it('reports a coalesce as a merge into the entry already on top', () => {
    let now = 0;
    const box = { v: 0 };
    const history = createHistory(box, { coalesceWindowMs: 100, now: () => now });
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    history.applyOps([setOp(0, 1)], 'Nudge');
    now = 10;
    history.applyOps([setOp(1, 2)], 'Nudge');
    expect(steps.map((s) => [s.kind, s.entries[0]!.id])).toEqual([['push', 1], ['coalesce', 1]]);
  });

  it('reports undo, redo and goto with the entries each walked across, in the order walked', () => {
    const t = open();
    t.history.applyOps([setOp(0, 1)], 'a');
    t.history.applyOps([setOp(1, 2)], 'b');
    t.history.applyOps([setOp(2, 3)], 'c');
    t.steps.length = 0;
    t.history.undo();
    t.history.redo();
    t.history.goto(0);
    t.history.goto(0);
    expect(t.summary()).toEqual([
      ['undo', ['3:c:1']],
      ['redo', ['3:c:1']],
      ['goto', ['3:c:1', '2:b:1', '1:a:1']],
    ]);
  });

  it('reports clear, restore, prune and a branch switch, and nothing for a step that moved nothing', () => {
    const t = open({ branching: true });
    t.history.undo();
    t.history.clear();
    expect(t.steps).toEqual([]);
    t.history.applyOps([setOp(0, 1)], 'a');
    const snap = t.history.serialize();
    t.history.undo();
    t.history.applyOps([setOp(0, 2)], 'b');
    t.history.undo();
    t.history.switchBranch(1);
    t.history.redo();
    t.history.prune(Number.POSITIVE_INFINITY);
    t.history.restore(snap, { recovery: 'best-effort' });
    t.history.clear();
    expect(t.steps.map((s) => s.kind)).toEqual(['push', 'undo', 'push', 'undo', 'branch', 'redo', 'prune', 'restore', 'clear']);
  });

  it('reports what each step applied: the pushed ops, a redo\'s forward ops, an undo\'s inverses', () => {
    let now = 0;
    const box = { v: 0 };
    const history = createHistory(box, { coalesceWindowMs: 100, now: () => now });
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    const applied = () => steps.map((s) => [s.kind, s.entries.map((e) => e.applied.map((op) => (op.args as { to: number }).to))]);
    history.applyOps([setOp(0, 1)], 'a');
    now = 10;
    history.applyOps([setOp(1, 2)], 'a');
    now = 500;
    history.applyOps([setOp(2, 3)], 'b');
    history.undo();
    history.undo();
    history.redo();
    history.goto(2);
    history.goto(0);
    history.dropRedo();
    expect(applied()).toEqual([
      ['push', [[1]]], ['coalesce', [[2]]], ['push', [[3]]],
      ['undo', [[2]]], ['undo', [[0]]], ['redo', [[2]]],
      ['goto', [[3]]], ['goto', [[2], [0]]], ['drop', [[], []]],
    ]);
    expect(box.v).toBe(0);
  });

  it('reports a folded entry\'s whole redo as its ops', () => {
    const box = { v: 0 };
    const history = createHistory(box);
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    const first = setOp(0, 1), second = setOp(1, 2);
    history.recordEntry([first], 'r', { coalesceKey: 'run' });
    history.recordEntry([second], 'r', { coalesceKey: 'run' });
    expect(steps[1]!.kind).toBe('coalesce');
    expect(steps[1]!.entries[0]!.ops).toEqual([first, second]);
  });

  it('reports a coalesced entry\'s base ops beside its forward ones', () => {
    let now = 0;
    const history = createHistory({ v: 0 }, { coalesceWindowMs: 100, now: () => now });
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    const first = setOp(0, 1), second = setOp(1, 2);
    history.applyOps([first], 'Nudge');
    now = 10;
    history.applyOps([second], 'Nudge');
    history.undo();
    expect(steps.map((s) => [s.entries[0]!.ops, s.entries[0]!.baseOps])).toEqual([
      [[first], [first]], [[second], [first]], [[second], [first]],
    ]);
  });

  it('reports the redo entries a push retired, kept as a branch or not', () => {
    for (const branching of [false, true]) {
      const t = open({ branching });
      t.history.applyOps([setOp(0, 1)], 'a');
      t.history.applyOps([setOp(1, 2)], 'b');
      t.history.goto(0);
      t.history.applyOps([setOp(0, 3)], 'c');
      t.history.applyOps([setOp(3, 4)], 'd');
      expect(t.steps.map((s) => s.retired?.map((e) => e.label))).toEqual([undefined, undefined, undefined, ['a', 'b'], undefined]);
    }
  });

  it('stops reporting once released', () => {
    const t = open();
    t.off();
    t.history.applyOps([setOp(0, 1)], 'a');
    expect(t.steps).toEqual([]);
  });
});

it('delivers a reentrant undo after the push to every observer', () => {
  const history = createHistory({ v: 0 });
  const kinds: string[] = [];
  history.observe((step) => { if (step.kind === 'push') history.undo(); });
  history.observe((step) => kinds.push(step.kind));
  history.applyOps([setOp(0, 1)], 'set');
  expect(kinds).toEqual(['push', 'undo']);
});

describe('History.observe and ops that report a no-op', () => {
  interface Pair { x: number; y: number }
  /** Writes `key` to `to` only when it holds `from`, reporting a no-op otherwise. */
  const guarded = (key: keyof Pair, from: number, to: number): Op => ({
    name: `set:${key}`, args: { key, from, to }, coalesceKey: key,
    apply(a: Pair) { if (a[key] !== from) return 'noop'; a[key] = to; return undefined; },
    invert: () => guarded(key, to, from),
  } as Op);

  function open(coalesceWindowMs = 0) {
    let t = 0;
    const pair: Pair = { x: 5, y: 0 };
    const history = createHistory(pair, { coalesceWindowMs, now: () => t });
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    return { pair, history, steps, tick: () => { t += 1; } };
  }

  it('leaves them out of a push\'s applied, though the entry keeps them for replay', () => {
    const { history, steps } = open();
    const y = guarded('y', 0, 1), x = guarded('x', 0, 1);
    history.applyOps([y, x], 'two');
    expect(steps[0]!.entries[0]!.ops).toEqual([y, x]);
    expect(steps[0]!.entries[0]!.applied).toEqual([y]);
  });

  it('leaves them out of a coalesce\'s applied', () => {
    const { history, steps, tick } = open(100);
    history.applyOps([guarded('y', 0, 1), guarded('x', 5, 6)], 'two');
    tick();
    const y = guarded('y', 1, 2), x = guarded('x', 0, 1);
    history.applyOps([y, x], 'two');
    expect(steps[1]!.kind).toBe('coalesce');
    expect(steps[1]!.entries[0]!.applied).toEqual([y]);
  });

  it('leaves them out of what a journal\'s commit reports on its parent', () => {
    const { history, steps } = open();
    const journal = history.beginJournal({ label: 'session' });
    const y = guarded('y', 0, 1), x = guarded('x', 0, 1);
    journal.applyOps([y, x], 'two');
    journal.commit();
    expect(steps[0]!.entries[0]!.ops).toEqual([y, x]);
    expect(steps[0]!.entries[0]!.applied).toEqual([y]);
  });
});
