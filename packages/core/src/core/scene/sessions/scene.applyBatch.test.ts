import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene } from '../scene';
import type { Op } from '@weasel-js/history';
import { POSE, makeScene, type Data, type Layer } from '../testing/makeScene';
import { createEditingSession } from './editingSession';
import type { NodeId } from '@weasel-js/routing';

describe('untracked', () => {
  it('refuses applyBatch, which exists to record', () => {
    const s = makeScene();
    expect(() => s.untracked(() => s.applyBatch([], 'x', undefined))).toThrow(/untracked/);
  });

  it('refuses applyOps on a journal opened on scene.history, as history.applyOps does', () => {
    const s = makeScene();
    const j = s.history.beginJournal({ label: 'j' });
    const op: Op = { apply: () => {}, invert: () => op };
    expect(() => s.untracked(() => j.applyOps([op], 'x'))).toThrow(/untracked/);
    expect(j.entries().undo).toHaveLength(0);
  });
});

describe('applyBatch (no journal)', () => {
  it('records one entry; undo replays inverted ops, redo replays forward ops', () => {
    const s = makeScene();
    const cell = { x: 0 };
    const mk = (from: number, to: number): Op => ({
      apply: () => { cell.x = to; },
      invert: () => mk(to, from),
    });
    s.applyBatch([mk(0, 5)], 'set x', null);
    expect(cell.x).toBe(5);
    expect(s.historyEntries()).toHaveLength(1);
    expect(s.undo()).toBe(true);
    expect(cell.x).toBe(0);
    s.redo();
    expect(cell.x).toBe(5);
  });

  it('ops are applied against the adapter passed at the call site', () => {
    const s = makeScene();
    const seen: unknown[] = [];
    const op: Op = {
      apply: (adapter) => { seen.push(adapter); },
      invert: () => op,
    };
    const adapter = { marker: true };
    s.applyBatch([op], 'probe', adapter);
    expect(seen).toEqual([adapter]);
  });

  it('ops that re-enter scene mutation methods do not double-record', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const P2 = { x: 9, y: 9, width: 10, height: 10 };
    const mk = (from: typeof POSE, to: typeof POSE): Op => ({
      apply: (adapter) => { (adapter as typeof s).setPose(id, to); },
      invert: () => mk(to, from),
    });
    // The op mutates via the "adapter" (here: the scene itself, standing in
    // for a SceneCanvasAdapter that forwards to scene.setPose).
    s.applyBatch([mk(POSE, P2)], 'move', s);
    // Exactly two entries: the add and the applyBatch — the inner setPose
    // must not have recorded a third.
    expect(s.historyEntries()).toHaveLength(2);
    expect(s.get(id)?.pose).toEqual(P2);
    s.undo();
    expect(s.get(id)?.pose).toEqual(POSE);
    s.redo();
    expect(s.get(id)?.pose).toEqual(P2);
  });

  it('a throwing op mid-batch reverts the ops before it and still notifies', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    let notified = 0;
    s.subscribe(() => { notified++; });
    const P2 = { x: 9, y: 9, width: 10, height: 10 };
    // A wrong inverse on purpose: the rollback must not depend on it.
    const mutate: Op = {
      apply: (adapter) => { (adapter as typeof s).setPose(id, P2); },
      invert: () => mutate,
    };
    const boom: Op = {
      apply: () => { throw new Error('boom'); },
      invert: () => boom,
    };
    const depth = s.historyIndex();
    expect(() => s.applyBatch([mutate, boom], 'partial', s)).toThrow('boom');
    expect(s.get(id)?.pose).toEqual(POSE);
    expect(s.historyIndex()).toBe(depth);
    expect(notified).toBe(1);
  });

  it('applyBatch nested in a batch does not swallow the outer batch dirt', () => {
    const s = makeScene();
    let notified = 0;
    s.subscribe(() => { notified++; });
    const cell = { x: 0 };
    const ext: Op = {
      apply: () => { cell.x = 1; },
      invert: () => ext,
    };
    s.batch('outer', () => {
      s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
      s.applyBatch([ext], 'inner', null);
    });
    expect(notified).toBe(1);
  });

  it('all-noop batches push no entry', () => {
    const s = makeScene();
    const op: Op = {
      apply: () => 'noop' as const,
      invert: () => op,
    };
    s.applyBatch([op], 'nothing', null);
    expect(s.canUndo()).toBe(false);
  });
});

describe('coalescing (coalesceWindowMs)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function timedScene() {
    return createScene<Data, Layer>({
      systemLayers: [
        { id: 'background' },
        { id: 'structures' },
        { id: 'plantings' },
      ],
      coalesceWindowMs: 500,
    });
  }

  it('applyBatch entries coalesce on matching key multisets, order-independent', () => {
    const s = timedScene();
    const cell = { a: 0, b: 0 };
    const mk = (k: 'a' | 'b', from: number, to: number): Op => ({
      coalesceKey: `set:${k}`,
      apply: () => { cell[k] = to; },
      invert: () => mk(k, to, from),
    });
    s.applyBatch([mk('a', 0, 1), mk('b', 0, 1)], 'drag', null);
    vi.advanceTimersByTime(100);
    s.applyBatch([mk('b', 1, 2), mk('a', 1, 2)], 'drag', null); // reordered — multiset match
    expect(cell).toEqual({ a: 2, b: 2 });
    expect(s.historyEntries()).toHaveLength(1);
    s.undo();
    expect(cell).toEqual({ a: 0, b: 0 });
    s.redo();
    expect(cell).toEqual({ a: 2, b: 2 });
  });
});

describe('applyBatch with an op that names what it caused', () => {
  it('applies the op and replays its caused ops against the call-site adapter', () => {
    const s = makeScene();
    const adapter = { cell: 0 };
    const seen: unknown[] = [];
    const set = (to: number, from: number): Op => ({
      apply: (a) => { seen.push(a); (a as typeof adapter).cell = to; },
      invert: () => set(from, to),
    });
    const deciding: Op = {
      apply: (a) => { seen.push(a); (a as typeof adapter).cell = 7; },
      invert: () => set(0, 7),
      caused: () => [set(7, 0)],
    };
    s.applyBatch([deciding], 'decide', adapter);
    expect(adapter.cell).toBe(7);
    s.undo();
    expect(adapter.cell).toBe(0);
    s.redo();
    expect(adapter.cell).toBe(7);
    expect(seen).toEqual([adapter, adapter, adapter]);
  });

  it('keeps caused when the op joins an open batch', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const adapter = { cell: 0 };
    let replays = 0;
    const set = (to: number, from: number): Op => ({
      apply: (a) => { replays++; (a as typeof adapter).cell = to; },
      invert: () => set(from, to),
    });
    const deciding: Op = {
      apply: (a) => { (a as typeof adapter).cell = 7; },
      invert: () => { throw new Error('the entry should invert what the op caused'); },
      caused: () => [set(7, 0)],
    };
    s.batch('both', () => {
      s.setPose(id, { ...POSE, x: 3 });
      s.applyBatch([deciding], 'decide', adapter);
    });
    s.undo();
    expect(adapter.cell).toBe(0);
    expect(replays).toBe(1);
  });
});

describe('applyBatch tells the scene subscribers of an entry of adapter ops alone', () => {
  const cellOps = () => {
    const cell = { x: 0 };
    const mk = (from: number, to: number): Op => ({ apply: () => { cell.x = to; }, invert: () => mk(to, from) });
    return { cell, mk };
  };

  it('notifies once, with canUndo already true, on its own and on an open journal', () => {
    for (const journaled of [false, true]) {
      const s = makeScene();
      if (journaled) s.history.beginJournal({ label: 'session' });
      const { mk } = cellOps();
      const heard: boolean[] = [];
      s.subscribe(() => heard.push(s.canUndo()));
      s.applyBatch([mk(0, 5)], 'set x', null);
      expect(heard).toEqual([true]);
    }
  });

  it('notifies once for a batch whose entry holds only joined adapter ops', () => {
    const s = makeScene();
    const { mk } = cellOps();
    const heard: boolean[] = [];
    s.subscribe(() => heard.push(s.canUndo()));
    s.batch('Edit', () => { s.applyBatch([mk(0, 5)], 'set x', null); });
    expect(heard).toEqual([true]);
  });

  it('still notifies once when it also wrote the scene', () => {
    const s = makeScene();
    const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const { mk } = cellOps();
    const write: Op = { apply: () => { s.setPose(id, { ...POSE, x: 3 }); }, invert: () => write };
    let notified = 0;
    s.subscribe(() => { notified++; });
    s.applyBatch([mk(0, 5), write], 'both', null);
    expect(notified).toBe(1);
  });

  it('stays silent for an all-noop batch, alone or inside scene.batch', () => {
    const s = makeScene();
    const op: Op = { apply: () => 'noop' as const, invert: () => op };
    let notified = 0;
    s.subscribe(() => { notified++; });
    s.applyBatch([op], 'nothing', null);
    s.batch('Edit', () => { s.applyBatch([op], 'nothing', null); });
    expect(notified).toBe(0);
  });
});

describe('an entry of adapter ops that also select, heard through an editing session', () => {
  const selecting = (s: ReturnType<typeof makeScene>, id: NodeId) => {
    const cell = { x: 0 };
    const mk = (to: number, ids: readonly NodeId[]): Op => {
      const was = { x: cell.x, ids: s.getSelection() };
      return {
        apply: () => { cell.x = to; s.setSelection(ids); },
        invert: () => mk(was.x, was.ids),
      };
    };
    return mk(5, [id]);
  };

  it('tells the session the shared undo is available, and the scene subscribers once', () => {
    for (const inBatch of [false, true]) {
      const s = makeScene();
      const id = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
      s.history.clear();
      const session = createEditingSession(s);
      const sessionHeard: boolean[] = [];
      session.subscribe(() => sessionHeard.push(s.canUndo()));
      let sceneHeard = 0;
      s.subscribe(() => { sceneHeard++; });
      const op = selecting(s, id);
      if (inBatch) s.batch('Edit', () => { s.applyBatch([op], 'select', null); });
      else s.applyBatch([op], 'select', null);
      expect(s.getSelection()).toEqual([id]);
      expect(sessionHeard).toEqual([true]);
      expect(sceneHeard).toBe(1);
    }
  });
});
