import { describe, expect, it, vi } from 'vitest';
import { createHistory, type CreateHistoryOptions } from './history';
import type { Op } from './op';

interface Cell { x: number }

function setX(cell: Cell, from: number, to: number): Op {
  return {
    name: 'test:setX',
    args: { id: 'a', from, to },
    apply: () => { cell.x = to; },
    invert: () => setX(cell, to, from),
  };
}

/** Writes `to` to the cell as one entry, stamped at `at`. */
function setup(options: CreateHistoryOptions = {}) {
  const cell: Cell = { x: 0 };
  let t = 0;
  const history = createHistory(null, { now: () => t, branching: true, ...options });
  const write = (to: number, at: number) => {
    t = at;
    history.applyOps([setX(cell, cell.x, to)], `to ${to}`);
  };
  return { cell, history, write };
}

describe('branching off', () => {
  it('drops the branches of a snapshot restored into it, with a warning', () => {
    const { history, write } = setup();
    write(1, 1);
    history.undo();
    write(2, 2);
    expect(history.serialize().branches).toHaveLength(1);

    const warn = vi.fn();
    const plain = createHistory(null, {
      branching: false, debug: { log: () => {}, warn }, rebuildOp: (_, args) => setX({ x: 0 }, 0, (args as { to: number }).to),
    });
    plain.restore(history.serialize());
    expect(plain.undoDepth()).toBe(1);
    plain.undo();
    expect(plain.branches().map((b) => b.current)).toEqual([true]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/branch/));
  });

  it('restores strictly when only a dropped branch holds an op it cannot rebuild', () => {
    const { history, write } = setup();
    write(1, 1);
    history.undo();
    write(2, 2);
    const snap = history.serialize();
    const branchOnly = snap.branches![0]!.entries[0]!.forwardOps[0]!;
    const rebuildOp = vi.fn((_: string, args: unknown) =>
      args === branchOnly.args ? null : setX({ x: 0 }, 0, (args as { to: number }).to));
    const plain = createHistory(null, { branching: false, debug: { log: () => {}, warn: () => {} }, rebuildOp });
    const report = plain.restore(snap);
    expect(report).toEqual({ restored: true, unresolved: [] });
    expect(plain.undoDepth()).toBe(1);
    expect(rebuildOp.mock.calls.some(([, args]) => args === branchOnly.args)).toBe(false);
  });

  it('drops the redo future on a push, as before', () => {
    const { history, write } = setup({ branching: false });
    write(1, 10);
    write(2, 20);
    history.undo();
    write(3, 30);
    expect(history.branches()).toEqual([]);
    expect(history.redoDepth()).toBe(0);
  });
});

describe('branching on', () => {
  it('keeps no more branch entries than historyLimit, evicting the oldest branch first', () => {
    const evicted: number[] = [];
    const { history, write } = setup({ historyLimit: 3, onEvict: (e) => evicted.push(e.id) });
    write(1, 1);
    for (let i = 2; i <= 12; i++) {
      history.undo();
      write(i, i);
    }
    const kept = history.serialize().branches!.flatMap((b) => b.entries.map((e) => e.id));
    expect(kept).toEqual([9, 10, 11]);
    expect(evicted).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('counts the branch cap after dropping the branches the undo limit strands', () => {
    const rebuildOp: CreateHistoryOptions['rebuildOp'] = (_name, args) => {
      const { from, to } = args as { from: number; to: number };
      return setX(cell, from, to);
    };
    const { cell, history, write } = setup({ historyLimit: 2, rebuildOp });
    const entry = (id: number, label: string, from: number, to: number) => {
      const ops = [{ name: 'test:setX', args: { id: 'a', from, to } }];
      return { id, label, timestamp: 0, forwardOps: ops, baseOps: ops };
    };
    history.restore({
      version: 1, undoStack: [entry(1, 'a', 0, 1), entry(2, 'b', 1, 2), entry(3, 'c', 2, 3)], redoStack: [entry(4, 'd', 3, 4)],
      branches: [{ at: 3, entries: [entry(5, 'e', 3, 5)] }, { at: 1, entries: [entry(6, 'f', 1, 6)] }], nextEntryId: 7,
    } as never);
    cell.x = 3;
    write(7, 1);
    history.undo();
    expect(history.branches().map((b) => b.label)).toEqual(['d', 'e', 'to 7']);
  });

  it('keeps the redo future as a branch when a push is made while rewound', () => {
    const onEvict = vi.fn();
    const { history, write } = setup({ onEvict });
    write(1, 10);
    write(2, 20);
    history.undo();
    write(3, 15);
    expect(onEvict).not.toHaveBeenCalled();
    expect(history.redoDepth()).toBe(0);
    history.undo();
    const branches = history.branches();
    expect(branches.map((b) => [b.label, b.length, b.current])).toEqual([
      ['to 2', 1, false],
      ['to 3', 1, true],
    ]);
  });

  it('switches to a branch and redoes along it', () => {
    const { cell, history, write } = setup();
    write(1, 10);
    write(2, 20);
    history.undo();
    write(3, 15);
    history.undo();
    const old = history.branches().find((b) => !b.current)!;
    history.switchBranch(old.id);
    expect(cell.x).toBe(1);
    expect(history.branches().map((b) => [b.label, b.current])).toEqual([
      ['to 2', true],
      ['to 3', false],
    ]);
    history.redo();
    expect(cell.x).toBe(2);
  });

  it('keeps the current branch in time order for depthAt', () => {
    const { cell, history, write } = setup();
    write(1, 10);
    write(2, 20);
    write(3, 30);
    history.goto(1);
    write(4, 12);
    write(5, 14);
    history.goto(history.depthAt(13));
    expect(cell.x).toBe(4);
    expect([0, 1, 2].map((i) => history.timestampAt(i))).toEqual([10, 12, 14]);
  });

  it('keeps a branch nested inside another across switches', () => {
    const { cell, history, write } = setup();
    write(1, 10);
    write(2, 20);
    write(3, 30);
    history.goto(2);
    write(4, 25); // forks at 'to 2': [to 3] kept
    history.goto(1);
    write(5, 15); // forks at 'to 1': [to 2, to 4] kept, with its own fork inside
    history.undo();
    history.switchBranch(history.branches().find((b) => b.label === 'to 2')!.id);
    history.redo();
    expect(history.branches().map((b) => b.label)).toEqual(['to 3', 'to 4']);
    history.switchBranch(history.branches().find((b) => b.label === 'to 3')!.id);
    history.redo();
    expect(cell.x).toBe(3);
  });

  it('lists only the current future where nothing forked', () => {
    const { history, write } = setup();
    write(1, 10);
    history.undo();
    expect(history.branches().map((b) => [b.label, b.current])).toEqual([['to 1', true]]);
  });

  it('throws on a branch that does not fork from here', () => {
    const { history, write } = setup();
    write(1, 10);
    expect(() => history.switchBranch(999)).toThrow();
  });

  it('notifies on a switch', () => {
    const { history, write } = setup();
    write(1, 10);
    history.undo();
    write(2, 15);
    history.undo();
    const listener = vi.fn();
    history.subscribe(listener);
    history.switchBranch(history.branches().find((b) => !b.current)!.id);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('evicts the branches forking from the state historyLimit leaves behind', () => {
    const onEvict = vi.fn();
    const { history, write } = setup({ historyLimit: 2, onEvict });
    write(1, 10);
    history.undo();
    write(2, 15); // 'to 1' kept as a branch at the start
    write(3, 20);
    write(4, 30); // overflows: 'to 2' evicted, and the start with it
    expect(onEvict.mock.calls.map(([e]) => e.label).sort()).toEqual(['to 1', 'to 2']);
    history.undo();
    history.undo();
    expect(history.branches().map((b) => b.label)).toEqual(['to 3']);
  });

  it('keeps the branches forking from the entry historyLimit evicts', () => {
    const onEvict = vi.fn();
    const { cell, history, write } = setup({ historyLimit: 2, onEvict });
    write(1, 10);
    write(2, 20);
    history.undo();
    write(3, 15); // 'to 2' kept as a branch at 'to 1'
    write(4, 30); // overflows: 'to 1' evicted, and the state after it is the floor
    expect(onEvict.mock.calls.map(([e]) => e.label)).toEqual(['to 1']);
    history.undo();
    history.undo();
    expect(history.branches().map((b) => [b.label, b.current])).toEqual([
      ['to 2', false],
      ['to 3', true],
    ]);
    history.switchBranch(history.branches()[0]!.id);
    history.redo();
    expect(cell.x).toBe(2);
  });

  it('files a future set aside at the floor where the floor can find it', () => {
    const { history, write } = setup({ historyLimit: 1 });
    write(1, 10);
    write(2, 20); // 'to 1' evicted
    history.undo();
    write(3, 25); // 'to 2' kept as a branch at the floor
    write(4, 30); // 'to 3' evicted: the floor moved, and 'to 2' went with the old one
    history.undo();
    expect(history.branches().map((b) => b.label)).toEqual(['to 4']);
  });

  it('evicts the branches forking from the state prune leaves behind', () => {
    const onEvict = vi.fn();
    const { history, write } = setup({ onEvict });
    write(1, 10);
    history.undo();
    write(2, 11);
    write(3, 20);
    history.prune(12);
    expect(onEvict.mock.calls.map(([e]) => e.label).sort()).toEqual(['to 1', 'to 2']);
  });

  it('round-trips the floor through serialize and restore', () => {
    const { history, write } = setup({ historyLimit: 2 });
    write(1, 10);
    write(2, 20);
    history.undo();
    write(3, 15);
    write(4, 30);
    history.undo();
    history.undo();
    const restored = createHistory(null, { branching: true, rebuildOp: () => { const op: Op = { apply() {}, invert: () => op }; return op; } });
    restored.restore(history.serialize());
    expect(restored.branches().map((b) => [b.label, b.current])).toEqual([
      ['to 2', false],
      ['to 3', true],
    ]);
  });

  it('keeps branches forked from the very start', () => {
    const { history, write } = setup();
    write(1, 10);
    history.undo();
    write(2, 5);
    history.undo();
    expect(history.branches().map((b) => b.label)).toEqual(['to 1', 'to 2']);
  });

  it('round-trips branches through serialize and restore', () => {
    const { history, write } = setup();
    write(1, 10);
    write(2, 20);
    history.undo();
    write(3, 15);
    history.undo();
    const restored = createHistory(null, { branching: true, rebuildOp: () => { const op: Op = { apply() {}, invert: () => op }; return op; } });
    restored.restore(history.serialize());
    expect(restored.branches().map((b) => [b.label, b.current])).toEqual([
      ['to 2', false],
      ['to 3', true],
    ]);
  });

  it('restores branches though the options object it was made with has since changed', () => {
    const options: CreateHistoryOptions = {
      branching: true, rebuildOp: () => { const op: Op = { apply() {}, invert: () => op }; return op; },
    };
    const { history, write } = setup();
    write(1, 10);
    history.undo();
    write(2, 20);
    const restored = createHistory(null, options);
    options.branching = false;
    restored.restore(history.serialize());
    restored.undo();
    expect(restored.branches().map((b) => b.label)).toEqual(['to 1', 'to 2']);
  });

  it('drops branches on clear', () => {
    const { history, write } = setup();
    write(1, 10);
    history.undo();
    write(2, 5);
    history.clear();
    expect(history.branches()).toEqual([]);
  });
});
