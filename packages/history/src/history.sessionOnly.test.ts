import { describe, expect, it } from 'vitest';
import { createHistory, type History, type Op, type SerializedHistory } from './index';

/** A saved step that sets `cell.x`, rebuilt by name. */
function set(cell: { x: number }, from: number, to: number): Op {
  return {
    name: 'set', args: { from, to }, label: `set ${to}`,
    apply: () => { cell.x = to; },
    invert: () => set(cell, to, from),
  };
}

/** A step on something no document saves. */
function guide(log: string[] = []): Op {
  const op: Op = { label: 'guide', sessionOnly: true, apply: () => { log.push('do'); }, invert: () => ({ ...op, apply: () => { log.push('undo'); } }) };
  return op;
}

function reloaded(saved: SerializedHistory, cell: { x: number }, branching = false): History {
  const history = createHistory(null, {
    branching,
    rebuildOp: (_name, args) => {
      const { from, to } = args as { from: number; to: number };
      return set(cell, from, to);
    },
  });
  history.restore(JSON.parse(JSON.stringify(saved)));
  return history;
}

describe('a sessionOnly op', () => {
  it('is left out of a snapshot with the steps on both sides of it kept', () => {
    const cell = { x: 0 };
    const history = createHistory(null);
    history.apply(set(cell, 0, 1));
    history.apply(guide());
    history.apply(set(cell, 1, 2));
    const saved = history.serialize();
    expect(saved.undoStack.map((e) => e.label)).toEqual(['set 1', 'set 2']);
    expect(saved.droppedEntries).toBe(0);
    expect(saved.floor).toBeUndefined();

    const back = reloaded(saved, cell);
    back.undo();
    back.undo();
    expect(cell.x).toBe(0);
    expect(back.canUndo()).toBe(false);
  });

  it('is kept, by name, in a snapshot asked to keep session-only ops, and a nameless one still left out cutting nothing', () => {
    const cell = { x: 0 };
    const placed: string[] = [];
    const named = (id: string): Op => ({
      name: 'place', args: { id }, label: `place ${id}`, sessionOnly: true,
      apply: () => { placed.push(id); }, invert: () => ({ label: 'unplace', sessionOnly: true, apply: () => { placed.splice(placed.indexOf(id), 1); }, invert: () => named(id) }),
    });
    const history = createHistory(null);
    history.apply(set(cell, 0, 1));
    history.apply(named('a'));
    history.apply(guide());
    history.apply(set(cell, 1, 2));
    const saved = history.serialize({ keepSessionOnly: true });
    expect(saved.undoStack.map((e) => e.label)).toEqual(['set 1', 'place a', 'set 2']);
    expect(saved.droppedEntries).toBe(0);
    expect(history.serialize().undoStack.map((e) => e.label)).toEqual(['set 1', 'set 2']);

    const back = createHistory(null, {
      rebuildOp: (name, args) => (name === 'place' ? named((args as { id: string }).id) : set(cell, ...Object.values(args as { from: number; to: number }) as [number, number])),
    });
    back.restore(JSON.parse(JSON.stringify(saved)));
    back.undo();
    back.undo();
    expect([cell.x, placed]).toEqual([1, []]);
  });

  it('still undoes and redoes in the session that made it', () => {
    const log: string[] = [];
    const history = createHistory(null);
    history.apply(guide(log));
    history.undo();
    history.redo();
    expect(log).toEqual(['do', 'undo', 'do']);
  });

  it('is left out of the redo stack', () => {
    const cell = { x: 0 };
    const history = createHistory(null);
    history.apply(set(cell, 0, 1));
    history.apply(guide());
    history.apply(set(cell, 1, 2));
    history.goto(0);
    const back = reloaded(history.serialize(), cell);
    back.redo();
    back.redo();
    expect(cell.x).toBe(2);
    expect(back.canRedo()).toBe(false);
  });

  it('leaves the rest of an entry it shares', () => {
    const cell = { x: 0 };
    const history = createHistory(null);
    history.applyOps([guide(), set(cell, 0, 1)], 'both');
    const [entry] = history.serialize().undoStack;
    expect(entry?.forwardOps.map((o) => o.name)).toEqual(['set']);
    expect(entry?.baseOps.map((o) => o.name)).toEqual(['set']);
  });

  it('does not save a step past an op with no name', () => {
    const cell = { x: 0 };
    const history = createHistory(null);
    const nameless: Op = { label: 'nameless', apply: () => {}, invert: () => nameless };
    history.apply(set(cell, 0, 1));
    history.apply(nameless);
    history.apply(guide());
    history.apply(set(cell, 1, 2));
    const saved = history.serialize();
    expect(saved.undoStack.map((e) => e.label)).toEqual(['set 2']);
    expect(saved.droppedEntries).toBe(2);
    expect(saved.floor).toBe(history.entries().undo[1]?.id);
  });

  it('keeps a branch that forks from it, at the state beneath', () => {
    const cell = { x: 0 };
    const history = createHistory(null, { branching: true });
    history.apply(set(cell, 0, 1));
    history.apply(guide());
    history.apply(guide());
    history.apply(set(cell, 1, 2));
    history.undo();
    history.apply(set(cell, 1, 3));
    const back = reloaded(history.serialize(), cell, true);
    back.undo();
    expect(cell.x).toBe(1);
    const other = back.branches().find((b) => !b.current);
    expect(other?.label).toBe('set 2');
    back.switchBranch(other!.id);
    back.redo();
    expect(cell.x).toBe(2);
  });

  it('keeps a branch that forks from a branch of nothing else', () => {
    const cell = { x: 0 };
    const history = createHistory(null, { branching: true });
    history.apply(guide());
    history.apply(set(cell, 0, 2));
    history.undo();
    history.apply(set(cell, 0, 3));
    history.goto(0);
    history.apply(set(cell, 0, 4));
    const saved = history.serialize();
    const labels = (saved.branches ?? []).map((b) => [b.at, b.entries.map((e) => e.label)]);
    expect(labels).toEqual(expect.arrayContaining([[0, ['set 2']], [0, ['set 3']]]));
    expect(saved.droppedEntries).toBe(0);
  });
});
