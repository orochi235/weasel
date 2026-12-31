import { describe, expect, it } from 'vitest';
import { _journalAccessInternal, createHistory, type CreateHistoryOptions, type History, type HistoryStep } from './history';
import type { Op } from './op';

interface Cells { x: number; y: number }

function set(key: keyof Cells, from: number, to: number, coalesceKey?: string): Op {
  return {
    name: 'test:set', args: { key, from, to }, ...(coalesceKey !== undefined ? { coalesceKey } : {}),
    apply(a) { (a as Cells)[key] = to; },
    invert: () => set(key, to, from, coalesceKey),
  };
}

/** Its inverse throws while `stuck.on`. */
function sticky(stuck: { on: boolean }): Op {
  return {
    apply(a) { (a as Cells).x = 1; },
    invert: () => ({
      apply(a) { if (stuck.on) throw new Error('stuck'); (a as Cells).x = 0; },
      invert: () => sticky(stuck),
    }),
  };
}

function open(options: CreateHistoryOptions = {}) {
  const cells: Cells = { x: 0, y: 0 };
  const h = createHistory(cells, { now: () => 0, ...options });
  const steps: HistoryStep[] = [];
  h.observe((step) => steps.push(step));
  return { cells, h, steps, labels: () => h.entries().undo.map((e) => e.label) };
}

describe('History.batch', () => {
  it('lands every apply, applyOps, and recordEntry in one entry and returns what write returns', () => {
    const { cells, h, steps, labels } = open();
    const answer = h.batch('all', () => {
      h.apply(set('x', 0, 1), 'one');
      h.applyOps([set('y', 0, 1)], 'two');
      cells.x = 2;
      h.recordEntry([set('x', 1, 2)], 'three', { coalesceKey: 'k' });
      return 'done';
    });
    expect(answer).toBe('done');
    expect(labels()).toEqual(['all']);
    expect(steps.map((s) => s.kind)).toEqual(['push']);
    h.undo();
    expect(cells).toEqual({ x: 0, y: 0 });
    h.redo();
    expect(cells).toEqual({ x: 2, y: 1 });
  });

  it('records nothing, and keeps the redo stack, when write edits nothing', () => {
    const { h, steps } = open();
    h.apply(set('x', 0, 1));
    h.undo();
    steps.length = 0;
    const version = h.getVersion();
    h.batch('empty', () => {});
    expect([steps, h.canRedo(), h.getVersion()]).toEqual([[], true, version]);
  });

  it('folds into the top entry under the same key until something ends the run', () => {
    const { cells, h, labels } = open();
    const drag = (from: number, to: number) => h.batch('drag', () => {
      h.applyOps([set('x', from, to)], 'x');
      h.applyOps([set('y', from, to)], 'y');
    }, { coalesceKey: 'k' });
    drag(0, 1);
    drag(1, 2);
    drag(2, 3);
    expect(labels()).toEqual(['drag']);
    h.seal();
    drag(3, 4);
    expect(labels()).toEqual(['drag', 'drag']);
    h.undo();
    expect(cells).toEqual({ x: 3, y: 3 });
    h.undo();
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('keeps an edit apart from the one before it that shares its op keys', () => {
    const { h } = open({ coalesceWindowMs: 1000 });
    h.applyOps([set('x', 0, 1, 'x')], 'one');
    h.batch('two', () => h.applyOps([set('x', 1, 2, 'x')], 'in'));
    h.applyOps([set('x', 2, 3, 'x')], 'three');
    expect(h.undoDepth()).toBe(3);
  });

  it('takes back what a write that throws did, telling no listener', () => {
    const { cells, h, steps } = open();
    h.apply(set('y', 0, 5));
    h.undo();
    steps.length = 0;
    expect(() => h.batch('bad', () => {
      h.apply(set('x', 0, 1));
      throw new Error('no');
    })).toThrow('no');
    expect(cells).toEqual({ x: 0, y: 0 });
    expect([steps, h.canUndo(), h.canRedo()]).toEqual([[], false, true]);
    h.apply(set('x', 0, 1));
    expect(h.undoDepth()).toBe(1);
  });

  it('keeps as an entry what a throw could not take back, and goes on taking edits', () => {
    const stuck = { on: true };
    const { cells, h, labels } = open();
    expect(() => h.batch('bad', () => {
      h.apply(sticky(stuck));
      throw new Error('no');
    })).toThrow('no');
    expect([cells.x, labels()]).toEqual([1, ['bad']]);
    stuck.on = false;
    h.apply(set('y', 0, 1));
    h.undo();
    h.undo();
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('takes its edits back when the clock throws as it lands', () => {
    let broken = false;
    let reads = 0;
    const { cells, h } = open({ now: () => {
      // The edit itself reads it first.
      if (broken && reads++ === 1) throw new Error('clock');
      return 0;
    } });
    broken = true;
    expect(() => h.batch('b', () => h.apply(set('x', 0, 1)))).toThrow('clock');
    expect([cells.x, h.canUndo()]).toEqual([0, false]);
    h.apply(set('x', 0, 1));
    expect(h.undoDepth()).toBe(1);
  });

  it('joins a batch inside it, whose throw takes back only its own edits', () => {
    const { cells, h, labels } = open();
    h.batch('outer', () => {
      h.apply(set('x', 0, 1));
      h.batch('inner', () => h.apply(set('x', 1, 2)), { coalesceKey: 'k' });
      expect(() => h.batch('bad', () => {
        h.apply(set('y', 0, 9));
        throw new Error('no');
      })).toThrow('no');
      h.apply(set('y', 0, 1));
    });
    expect([labels(), cells]).toEqual([['outer'], { x: 2, y: 1 }]);
    h.undo();
    expect(cells).toEqual({ x: 0, y: 0 });
  });

  it('refuses every step and stack change inside write, and leaves the history as it was', () => {
    const { h } = open({ branching: true });
    const held = h.beginJournal({ label: 'held' });
    held.suspend();
    const session = h.beginSession();
    h.apply(set('x', 0, 1));
    h.undo();
    const saved = createHistory({}).serialize();
    const refused: Record<string, () => unknown> = {
      undo: () => h.undo(), redo: () => h.redo(), goto: () => h.goto(1), clear: () => h.clear(), prune: () => h.prune(1),
      dropRedo: () => h.dropRedo(), dropBranch: () => h.dropBranch!(1), switchBranch: () => h.switchBranch(1),
      restore: () => h.restore(saved), beginJournal: () => h.beginJournal({ label: 'j' }), resumeJournal: () => h.resumeJournal(held),
      beginSession: () => h.beginSession(), discard: () => session.discard(),
    };
    h.batch('b', () => {
      for (const [name, step] of Object.entries(refused)) expect(step, name).toThrow('batch');
    });
    expect([h.canRedo(), h.undoDepth(), session.isOpen(), held.isActive()]).toEqual([true, 0, true, false]);
  });

  it('is refused while a journal is active, and lands beside a suspended one', () => {
    const { h, labels } = open();
    const j = h.beginJournal({ label: 'j' });
    expect(() => h.batch('b', () => {})).toThrow('journal');
    j.suspend();
    h.batch('b', () => h.apply(set('x', 0, 1)));
    expect(labels()).toEqual(['b']);
  });

  it('shows no journal open, to a reader or to observeJournal', () => {
    const { h } = open();
    let heard = 0;
    h.observeJournal!(() => heard++);
    h.batch('b', () => {
      expect(h.activeJournal!()).toBeNull();
      h.batch('in', () => expect(h.activeJournal!()).toBeNull());
    });
    expect(heard).toBe(0);
  });

  it('is an edit of the open session, which a discard takes back', () => {
    const { cells, h } = open();
    const session = h.beginSession();
    h.batch('b', () => h.apply(set('x', 0, 1)));
    expect(session.holdsEdits()).toBe(true);
    session.discard();
    expect([cells.x, h.canUndo()]).toEqual([0, false]);
  });

  it('restores the selection it opened under, on undo and on a throw', () => {
    let ids: readonly string[] = ['a'];
    const { h } = open({ selection: { get: () => ids, set: (next) => { ids = next; } } });
    const edit = (from: number) => () => {
      h.apply(set('x', from, from + 1));
      ids = ['b'];
    };
    h.batch('b', edit(0));
    h.undo();
    expect(ids).toEqual(['a']);
    expect(() => h.batch('b', () => { edit(0)(); throw new Error('no'); })).toThrow('no');
    expect(ids).toEqual(['a']);
  });

  it('is an ordinary history again for a listener its entry reaches', () => {
    const { cells, h, labels } = open();
    let once = true;
    h.subscribe(() => {
      if (!once) return;
      once = false;
      h.apply(set('y', 0, 1), 'answer');
    });
    h.batch('b', () => h.apply(set('x', 0, 1)));
    expect(labels()).toEqual(['b', 'answer']);
    h.undo();
    expect(cells).toEqual({ x: 1, y: 0 });
  });

  it('saves mid-batch as the entry it would land as, folded under its key', () => {
    const { h } = open();
    const saves: ReturnType<History['serialize']>[] = [];
    const run = (from: number) => h.batch('drag', () => {
      h.apply(set('x', from, from + 1));
      saves.push(h.serialize());
    }, { coalesceKey: 'k' });
    run(0);
    run(1);
    expect(saves.map((s) => s.undoStack.map((e) => e.label))).toEqual([['drag'], ['drag']]);
    expect(saves[1]).toEqual(h.serialize());
  });
});

describe('folding entries whose halves differ', () => {
  const differing = (from: number, mid: number, to: number) => {
    const base = [set('x', from, mid, 'x')], forward = [set('x', from, to, 'x')];
    return { forwardOps: forward, baseOps: base, runs: [{ forwardOps: forward, baseOps: base, pairs: [0] }] };
  };
  const plain = (from: number, to: number) => {
    const ops = [set('x', from, to, 'x')];
    return { forwardOps: ops, baseOps: ops };
  };

  it.each([
    ['onto a plain one', plain(0, 2), differing(2, 3, 4)],
    ['onto one that differs', differing(0, 1, 2), differing(2, 3, 4)],
    ['with a plain one onto it', differing(0, 1, 2), plain(2, 4)],
  ])('%s, undoes and redoes both', (_name, first, second) => {
    const { cells, h } = open();
    const { record } = _journalAccessInternal(h);
    cells.x = 4;
    record(first, 'a', 0, { coalesceKey: 'k' });
    record(second, 'b', 0, { coalesceKey: 'k' });
    expect(h.undoDepth()).toBe(1);
    h.undo();
    expect(cells.x).toBe(0);
    h.redo();
    expect(cells.x).toBe(4);
    h.undo();
    expect(cells.x).toBe(0);
  });
});
