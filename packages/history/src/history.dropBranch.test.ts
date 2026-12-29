import { describe, expect, it, vi } from 'vitest';
import { createHistory } from './history';
import type { HistoryStep } from './historyTypes';
import type { Op } from './op';

interface Box { v: number }

function setOp(from: number, to: number): Op {
  return { apply(a: Box) { a.v = to; }, invert: () => setOp(to, from) };
}

/** A branching history whose entry `one` was undone and replaced by `uno`, keeping `one` as a branch. */
function replaced(onEvict?: (e: { label: string }) => void) {
  const box: Box = { v: 0 };
  const history = createHistory(box, { branching: true, ...(onEvict ? { onEvict } : {}) });
  history.applyOps([setOp(0, 1)], 'one');
  const one = history.entries().undo[0]!.id;
  history.undo();
  history.applyOps([setOp(0, 2)], 'uno');
  return { box, history, one };
}

describe('History.dropBranch', () => {
  it('evicts the kept branch starting at the entry, reporting it as a drop step, and leaves the stacks alone', () => {
    const onEvict = vi.fn();
    const { box, history, one } = replaced(onEvict);
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    history.undo();
    expect(history.branches()).toHaveLength(2);
    history.redo();
    history.dropBranch!(one);
    expect(onEvict.mock.calls.map(([e]) => e.label)).toEqual(['one']);
    expect(steps.at(-1)).toMatchObject({ kind: 'drop', entries: [{ label: 'one' }] });
    expect(box.v).toBe(2);
    expect(history.undoDepth()).toBe(1);
    history.undo();
    expect(history.branches().map((b) => b.label)).toEqual(['uno']);
  });

  it('does nothing for an id no kept branch holds', () => {
    const { history } = replaced();
    const version = history.getVersion();
    history.dropBranch!(9999);
    expect(history.getVersion()).toBe(version);
  });

  it('cuts a kept branch at an entry partway along it', () => {
    const history = createHistory({ v: 0 }, { branching: true });
    for (const [i, label] of ['a', 'b', 'c'].entries()) history.applyOps([setOp(i, i + 1)], label);
    const [, b] = history.entries().undo.map((e) => e.id);
    history.goto(0);
    history.applyOps([setOp(0, 9)], 'd');
    const steps: HistoryStep[] = [];
    history.observe((s) => steps.push(s));
    history.dropBranch!(b!);
    expect(steps.at(-1)).toMatchObject({ kind: 'drop', entries: [{ label: 'b' }, { label: 'c' }] });
    history.undo();
    expect(history.branches()).toMatchObject([{ label: 'a', length: 1 }, { label: 'd' }]);
  });
});

it('reports eviction when the final branch limit deferral is released', () => {
  const onEvict = vi.fn();
  const history = createHistory({ v: 0 }, { branching: true, historyLimit: 1, onEvict });
  const release = history.deferBranchLimit!();
  const nested = history.deferBranchLimit!();
  history.applyOps([setOp(0, 1)], 'one');
  history.undo();
  history.applyOps([setOp(0, 2)], 'two');
  history.undo();
  history.applyOps([setOp(0, 3)], 'three');
  history.undo();
  const heard = vi.fn();
  history.subscribe(heard);
  expect(history.branches()).toHaveLength(3);
  release();
  release();
  expect(heard).not.toHaveBeenCalled();
  nested();
  expect(history.branches()).toHaveLength(2);
  expect(heard).toHaveBeenCalledTimes(1);
  expect(onEvict).toHaveBeenCalledTimes(1);
  nested();
  history.deferBranchLimit!()();
  expect(heard).toHaveBeenCalledTimes(1);
});
