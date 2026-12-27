/** Discarding a session that a journal opened before it wrote in, or closed in: every edit made since the session began is
 *  taken back, and what the journal had made before stays undoable. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createHistory, type CreateHistoryOptions } from './history';
import type { Journal } from './journal';
import type { Op } from './op';

interface Doc { v: number }

/** Adds `by`: relative, so an edit taken back twice or not at all shows in the value. */
const addOp = (by: number): Op => ({
  name: 'add', args: { by },
  apply(doc: Doc) { doc.v += by; },
  invert: () => addOp(-by),
});
const setOp = (from: number, to: number): Op => ({
  name: 'set', args: { from, to }, coalesceKey: 'v',
  apply(doc: Doc) { doc.v = to; },
  invert: () => setOp(to, from),
});

/** A history with 1 pushed, a journal holding 2 suspended over it, and a session begun after both. */
function open(options: CreateHistoryOptions = {}, beforeSession?: (h: ReturnType<typeof createHistory>) => void) {
  const doc: Doc = { v: 0 };
  const h = createHistory(doc, { now: () => 0, ...options });
  h.applyOps([addOp(1)], 'one');
  beforeSession?.(h);
  const journal = h.beginJournal({ label: 'journal' });
  journal.applyOps([addOp(2)], 'two');
  journal.suspend();
  const start = doc.v;
  const session = h.beginSession();
  return {
    doc, h, journal, session, start,
    resume: () => { h.resumeJournal(journal); return journal; },
    labels: () => [h.entries().undo.map((e) => e.label), h.entries().redo.map((e) => e.label)],
  };
}

describe('HistorySession.discard with a journal opened before the session', () => {
  for (const [name, close] of [
    ['committed', (j: Journal) => j.commit('Renamed')], ['canceled', (j: Journal) => j.cancel()],
  ] as const) {
    it(`takes back what it wrote since and keeps what it wrote before undoable, once it is ${name}`, () => {
      const t = open();
      t.h.applyOps([addOp(8)], 'eight');
      const j = t.resume();
      j.applyOps([addOp(4)], 'four');
      close(j);
      expect(t.session.holdsEdits()).toBe(true);
      t.session.discard();
      expect(t.doc.v).toBe(3);
      expect(t.labels()).toEqual([['one', 'journal'], []]);
      t.h.undo();
      expect(t.doc.v).toBe(1);
      t.h.redo();
      expect(t.doc.v).toBe(3);
    });
  }

  it('throws while it is suspended with an edit made since, and takes that back once it closes', () => {
    const t = open();
    t.resume().applyOps([addOp(4)], 'four');
    t.journal.suspend();
    expect(() => t.session.discard()).toThrow(/still open/);
    expect([t.session.isOpen(), t.doc.v]).toEqual([true, 7]);
    t.resume().commit();
    t.session.discard();
    expect(t.doc.v).toBe(3);
  });

  it('leaves it alone while it is suspended with nothing written since', () => {
    const t = open();
    t.h.applyOps([addOp(8)], 'eight');
    const j = t.resume();
    j.applyOps([addOp(4)], 'four');
    j.undo();
    j.suspend();
    t.session.discard();
    expect([t.doc.v, t.labels()]).toEqual([3, [['one'], []]]);
    t.resume().commit();
    expect(t.labels()).toEqual([['one', 'journal'], []]);
  });

  it('takes back its undo of an edit from before', () => {
    const t = open();
    const j = t.resume();
    j.undo();
    j.commit();
    expect([t.doc.v, t.session.holdsEdits()]).toEqual([1, true]);
    t.session.discard();
    expect([t.doc.v, t.labels()]).toEqual([3, [['one', 'journal'], []]]);
  });

  it('takes back an edit that coalesced into one from before', () => {
    const doc: Doc = { v: 0 };
    const h = createHistory(doc, { now: () => 0, coalesceWindowMs: 10 });
    const outer = h.beginJournal({ label: 'outer' });
    outer.applyOps([setOp(0, 1)], 'set');
    outer.suspend();
    h.applyOps([setOp(1, 2)], 'set');
    const session = h.beginSession();
    h.applyOps([setOp(2, 3)], 'set');
    session.discard();
    expect([doc.v, h.undoDepth()]).toEqual([2, 1]);
  });

  for (const branching of [false, true]) {
    it(`${branching ? 'keeps the redo stack as a branch' : 'drops the redo stack, reported once,'} under the entry it puts back`, () => {
      const evicted: string[] = [];
      const t = open({ branching, onEvict: (e) => evicted.push(e.label) }, (h) => {
        h.applyOps([addOp(16)], 'sixteen');
        h.undo();
      });
      t.resume().commit();
      t.session.discard();
      expect(t.labels()).toEqual([['one', 'journal'], []]);
      t.h.undo();
      expect(t.h.branches().map((b) => b.label)).toEqual(branching ? ['sixteen', 'journal'] : ['journal']);
      expect(evicted.filter((l) => l === 'sixteen')).toHaveLength(branching ? 0 : 1);
    });
  }

  it('puts no entry back for one committed before the host cleared the history', () => {
    const t = open();
    t.resume().commit();
    t.h.clear();
    t.h.applyOps([addOp(8)], 'eight');
    t.session.discard();
    expect([t.doc.v, t.labels()]).toEqual([3, [['Discard'], []]]);
  });

  it('changes nothing when the clock throws', () => {
    let down = false;
    const t = open({ now: () => { if (down) throw new Error('no clock'); return 0; } });
    const j = t.resume();
    j.applyOps([addOp(4)], 'four');
    j.commit();
    down = true;
    expect(() => t.session.discard()).toThrow('no clock');
    expect([t.session.isOpen(), t.doc.v]).toEqual([true, 7]);
    down = false;
    t.session.discard();
    expect(t.doc.v).toBe(3);
  });

  it('leaves a history that undoes to its start and redoes to where the session began, whatever ran before and in it', async () => {
    const kinds = ['push', 'push', 'open', 'edit', 'edit', 'suspend', 'resume', 'undo', 'redo', 'journalUndo', 'journalRedo', 'commit', 'cancel', 'clear'] as const;
    const acts = fc.array(fc.record({ kind: fc.constantFrom(...kinds), pick: fc.nat({ max: 5 }) }), { minLength: 2, maxLength: 16 });
    await fc.assert(fc.property(acts, acts, fc.boolean(), fc.option(fc.integer({ min: 1, max: 3 }), { nil: undefined }), (first, then, branching, historyLimit) => {
      const doc: Doc = { v: 0 };
      const h = createHistory(doc, { branching, ...(historyLimit !== undefined ? { historyLimit } : {}), now: () => 0 });
      const suspended: Journal[] = [];
      let bit = 1, cleared = false;
      const run = (list: typeof first): void => {
        for (const { kind, pick } of list) {
          const active = h.activeJournal!();
          if (active) {
            if (kind === 'edit') active.applyOps([addOp(bit *= 2)], 'edit');
            else if (kind === 'journalUndo') active.undo();
            else if (kind === 'journalRedo') active.redo();
            else if (kind === 'commit') active.commit();
            else if (kind === 'cancel') active.cancel();
            else if (kind === 'suspend') { active.suspend(); suspended.push(active); }
          } else if (kind === 'push') h.applyOps([addOp(bit *= 2)], 'push');
          else if (kind === 'open') h.beginJournal({ label: 'j' });
          else if (kind === 'resume' && suspended.length > 0) h.resumeJournal(suspended.splice(pick % suspended.length, 1)[0]!);
          else if (kind === 'undo') h.undo();
          else if (kind === 'redo') h.redo();
          else if (kind === 'clear') { cleared = true; h.clear(); }
        }
        const left = h.activeJournal!();
        if (left) { left.suspend(); suspended.push(left); }
      };
      run(first);
      const start = doc.v;
      const session = h.beginSession();
      run(then);
      try {
        session.discard();
      } catch (err) {
        expect(String(err)).toContain('still open');
        return;
      }
      expect(doc.v).toBe(start);
      // A save then holds every edit left in the document once, a journal's still suspended included.
      if (!cleared && historyLimit === undefined) {
        const back: Doc = { v: doc.v };
        const again = createHistory(back, { rebuildOp: (_, args) => addOp((args as { by: number }).by) });
        again.restore(h.serialize());
        while (again.canUndo()) again.undo();
        expect(back.v).toBe(0);
      }
      while (h.canUndo()) h.undo();
      // With no journal left holding edits of its own and none evicted or cleared, nothing is left beneath the stack.
      if (!cleared && historyLimit === undefined && suspended.length === 0) expect(doc.v).toBe(0);
      const depth = h.redoDepth();
      for (let i = 0; i < depth; i++) h.redo();
      for (let i = 0; i < depth; i++) h.undo();
      expect(h.undoDepth()).toBe(0);
    }), { numRuns: 300 });
  });
});
