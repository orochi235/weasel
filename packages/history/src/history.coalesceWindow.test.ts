import { describe, expect, it, vi } from 'vitest';
import { createHistory } from './history';
import type { Op } from './op';

interface Box { v: number }

function setOp(from: number, to: number): Op {
  return {
    name: 'test:set',
    args: { from, to },
    coalesceKey: 'v',
    apply(a: Box) { a.v = to; },
    invert: () => setOp(to, from),
  } as Op;
}

/** A history whose window is whatever `windowMs` holds at each push. */
function open(windowMs: number) {
  let t = 0;
  const live = { windowMs };
  const history = createHistory({ v: 0 }, { coalesceWindowMs: () => live.windowMs, now: () => t });
  return { history, live, tick: (ms: number) => { t += ms; } };
}

describe('coalesceWindowMs as a function', () => {
  it('reads the window at each push, so a change after creation applies to the next one', () => {
    const { history, live, tick } = open(100);
    history.applyOps([setOp(0, 1)], 'set');
    tick(50);
    history.applyOps([setOp(1, 2)], 'set');
    expect(history.undoDepth()).toBe(1);
    live.windowMs = 10;
    tick(50);
    history.applyOps([setOp(2, 3)], 'set');
    expect(history.undoDepth()).toBe(2);
  });

  it('hands the live window to a journal it begins', () => {
    const { history, live, tick } = open(0);
    const journal = history.beginJournal({ label: 'session' });
    live.windowMs = 100;
    journal.applyOps([setOp(0, 1)], 'set');
    tick(50);
    journal.applyOps([setOp(1, 2)], 'set');
    expect(journal.entries().undo).toHaveLength(1);
  });

  it('takes a clock set back between two pushes as outside the window', () => {
    const { history, tick } = open(100);
    history.applyOps([setOp(0, 1)], 'set');
    tick(-3_600_000);
    history.applyOps([setOp(1, 2)], 'set');
    expect(history.undoDepth()).toBe(2);
  });

  describe('a window that throws', () => {
    function throwing() {
      let t = 0;
      const doc = { v: 0 };
      const warn = vi.fn();
      const live = { fail: false };
      const history = createHistory(doc, {
        coalesceWindowMs: () => { if (live.fail) throw new Error('setting gone'); return 100; },
        now: () => t, debug: { log: () => {}, warn },
      });
      return { doc, history, live, warn, tick: (ms: number) => { t += ms; } };
    }

    it('records the edit as an entry of its own on applyOps', () => {
      const { doc, history, live, warn, tick } = throwing();
      history.applyOps([setOp(0, 1)], 'set');
      live.fail = true;
      tick(10);
      expect(() => history.applyOps([setOp(1, 2)], 'set')).not.toThrow();
      expect([doc.v, history.undoDepth()]).toEqual([2, 2]);
      expect(warn).toHaveBeenCalled();
      history.undo();
      expect(doc.v).toBe(1);
    });

    it('records the edit on recordEntry with coalesceByOpKeys', () => {
      const { doc, history, live, tick } = throwing();
      history.applyOps([setOp(0, 1)], 'set');
      live.fail = true;
      tick(10);
      doc.v = 2;
      history.recordEntry([setOp(1, 2)], 'set', { coalesceByOpKeys: true });
      expect(history.undoDepth()).toBe(2);
      history.undo();
      expect(doc.v).toBe(1);
    });

    it('leaves a journal whose cancel takes the edit back', () => {
      const { doc, history, live, tick } = throwing();
      const journal = history.beginJournal({ label: 'j' });
      journal.applyOps([setOp(0, 1)], 'set');
      live.fail = true;
      tick(10);
      journal.applyOps([setOp(1, 2)], 'set');
      expect(journal.entries().undo).toHaveLength(2);
      journal.cancel();
      expect(doc.v).toBe(0);
    });
  });

  it('writes nothing when the clock throws', () => {
    const doc = { v: 0 };
    const history = createHistory(doc, { now: () => { throw new Error('no clock'); } });
    expect(() => history.applyOps([setOp(0, 1)], 'set')).toThrow(/no clock/);
    expect([doc.v, history.undoDepth()]).toEqual([0, 0]);
  });
});
