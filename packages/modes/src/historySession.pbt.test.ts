/**
 * Property test of discarding a soft mode that records straight to the history: over random edits before and during
 * the mode, a discard returns the document and the selection to where they stood at entry, leaves no edit of the
 * mode's to undo, redo, or branch to, and, where nothing left the history, leaves every state it could reach at entry
 * where it was, its kept branches included. Listeners that edit, undo, or discard as they hear it change none of that.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createHistory, type History, type Op } from '@weasel-js/history';

interface Doc { values: Record<string, number>; nodes: Set<number>; soft: Set<number> }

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
/** Throws when the node is already there, or already gone, so a step made twice fails. */
const nodeOp = (id: number, there: boolean): Op => ({
  name: 'node', args: { id, there },
  apply: (doc) => {
    const { nodes } = doc as Doc;
    if (nodes.has(id) === there) throw new Error(`node ${id} twice`);
    if (there) nodes.add(id);
    else nodes.delete(id);
  },
  invert: () => nodeOp(id, !there),
});

/** Reports 'noop' when the node is already as asked, so a step over it may move nothing. */
const softOp = (id: number, there: boolean): Op => ({
  name: 'soft', args: { id, there },
  apply: (doc) => {
    const { soft } = doc as Doc;
    if (soft.has(id) === there) return 'noop';
    if (there) soft.add(id);
    else soft.delete(id);
    return true;
  },
  invert: () => softOp(id, !there),
});

type Step =
  | { kind: 'set' | 'journal'; key: 'a' | 'b'; to: number }
  | { kind: 'add' | 'fold'; to: number }
  | { kind: 'undo' | 'redo' | 'node' | 'wait' | 'clear' | 'dropRedo' | 'restore' | 'untracked' }
  | { kind: 'goto' | 'prune' | 'branch' | 'select' | 'soft'; at: number };

const value = fc.integer({ min: 1, max: 9 });
const at = fc.nat({ max: 5 });
const moving: fc.WeightedArbitrary<Step>[] = [
  { weight: 5, arbitrary: fc.record({ kind: fc.constantFrom('set' as const, 'journal' as const), key: fc.constantFrom('a' as const, 'b' as const), to: value }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constantFrom('add' as const, 'fold' as const), to: value }) },
  { weight: 8, arbitrary: fc.record({ kind: fc.constantFrom('undo' as const, 'undo' as const, 'redo' as const, 'node' as const, 'wait' as const) }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constantFrom('goto' as const, 'branch' as const), at }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constantFrom('select' as const, 'soft' as const), at }) },
];
/** Edits that only push, which a branching history's cap can still make room for by evicting a kept branch. */
const pushing: fc.WeightedArbitrary<Step>[] = moving.slice(0, 2);
const losing: fc.WeightedArbitrary<Step>[] = [
  ...moving,
  { weight: 1, arbitrary: fc.record({ kind: fc.constantFrom('clear' as const, 'dropRedo' as const) }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('prune' as const), at }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('restore' as const) }) },
];
/** Before the mode, a node an entry added may also go outside the history, so the mode's undo of it moves nothing. */
const ahead: fc.WeightedArbitrary<Step>[] = [...losing, { weight: 1, arbitrary: fc.record({ kind: fc.constant('untracked' as const) }) }];
const steps = (of: fc.WeightedArbitrary<Step>[]): fc.Arbitrary<Step[]> => fc.array(fc.oneof(...of), { maxLength: 9 });

interface World {
  doc: Doc;
  history: History;
  selection: { get(): readonly string[]; set(ids: readonly string[]): void };
  run(steps: readonly Step[], label: string): void;
}

/** Rebuilds each op of the world's from what a snapshot saved of it. */
function rebuildOp(name: string, args: unknown): Op | null {
  const a = args as { key: 'a' | 'b'; from: number; to: number; by: number; id: number; there: boolean };
  switch (name) {
    case 'set': return setOp(a.key, a.from, a.to);
    case 'add': return addOp(a.by);
    case 'node': return nodeOp(a.id, a.there);
    case 'soft': return softOp(a.id, a.there);
    default: return null;
  }
}

function world(branching: boolean, historyLimit?: number): World {
  const doc: Doc = { values: { a: 0, b: 0, sum: 0 }, nodes: new Set(), soft: new Set() };
  let now = 0, node = 0, selected: readonly string[] = [];
  const selection = { get: () => selected, set: (ids: readonly string[]) => { selected = [...ids]; } };
  const history = createHistory(doc, {
    now: () => now, coalesceWindowMs: 10, branching, selection, rebuildOp,
    ...(historyLimit !== undefined ? { historyLimit } : {}),
  });
  const step = (s: Step, label: string): void => {
    now++;
    switch (s.kind) {
      case 'set': history.applyOps([setOp(s.key, doc.values[s.key]!, s.to)], label); return;
      case 'journal': {
        const journal = history.beginJournal({ label });
        journal.applyOps([setOp(s.key, doc.values[s.key]!, s.to)], label);
        journal.applyOps([setOp(s.key, s.to, s.to + 10)], label);
        journal.applyOps([nodeOp(node++, true)], label);
        journal.commit();
        return;
      }
      case 'add': history.applyOps([addOp(s.to)], label); return;
      case 'fold': {
        const op = addOp(s.to);
        op.apply(doc);
        history.recordEntry([op], label, { coalesceKey: 'fold' });
        return;
      }
      case 'node': history.applyOps([nodeOp(node++, true)], label); return;
      case 'undo': history.undo(); return;
      case 'redo': history.redo(); return;
      case 'wait': now += 100; return;
      case 'clear': history.clear(); return;
      case 'dropRedo': history.dropRedo(); return;
      case 'goto': history.goto(Math.min(s.at, history.undoDepth() + history.redoDepth())); return;
      case 'prune': history.prune(history.timestampAt(Math.min(s.at, history.undoDepth())) ?? 0); return;
      case 'branch': {
        const others = history.branches().filter((b) => !b.current);
        if (others.length > 0) history.switchBranch(others[s.at % others.length]!.id);
        return;
      }
      case 'select': selection.set([`n${s.at}`]); return;
      case 'soft': history.applyOps([softOp(s.at, !doc.soft.has(s.at))], label); return;
      case 'untracked': doc.soft.clear(); return;
      case 'restore': history.restore(history.serialize()); return;
    }
  };
  return { doc, history, selection, run: (all, label) => { for (const s of all) step(s, label); } };
}

const sorted = (xs: Iterable<number>): number[] => [...xs].sort((a, b) => a - b);
const stateOf = ({ doc, selection }: World): unknown => ({
  values: { ...doc.values }, nodes: sorted(doc.nodes), soft: sorted(doc.soft), selection: [...selection.get()],
});

/** The label and state of every depth the history reaches along its current line. */
function line(w: World): unknown[] {
  const { history } = w;
  const depth = history.undoDepth();
  const { undo, redo } = history.entries();
  const labels = [...undo, ...redo].map((e) => e.label);
  const states = Array.from({ length: labels.length + 1 }, (_, n) => { history.goto(n); return stateOf(w); });
  history.goto(depth);
  return [depth, labels, states];
}

const DEEP = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
const RUNS = Number.isSafeInteger(DEEP) && DEEP > 400 ? { numRuns: DEEP, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: 400 };

describe('discarding a soft mode without a journal', () => {
  it('returns the document to entry whatever left the history, with no edit of the mode reachable', async () => {
    await fc.assert(fc.property(
      steps(ahead), steps(losing), fc.boolean(), fc.constantFrom(undefined, 0, 1, 2, 3),
      (before, during, branching, limit) => {
        const w = world(branching, limit);
        w.run(before, 'before');
        const entry = stateOf(w);
        const session = w.history.beginSession();
        w.run(during, 'mode');
        session.discard();
        session.end();
        expect(stateOf(w)).toEqual(entry);
        // A restore's entries are the host's, whatever they hold, and stay.
        if (!during.some((s) => s.kind === 'restore')) expect(JSON.stringify(w.history.serialize())).not.toContain('"label":"mode"');
        line(w);
        expect(stateOf(w)).toEqual(entry);
      },
    ), RUNS);
  });

  it('leaves every undo and redo as it was at entry when nothing left the history', async () => {
    await fc.assert(fc.property(steps(ahead), steps(moving), fc.boolean(), (before, during, branching) => {
      const [w, untouched] = [world(branching), world(branching)];
      w.run(before, 'before');
      untouched.run(before, 'before');
      const session = w.history.beginSession();
      w.run(during, 'mode');
      session.discard();
      session.end();
      expect(line(w)).toEqual(line(untouched));
    }), RUNS);
  });

  it('keeps every branch it could reach at entry where a capped history made room for the mode\'s edits', async () => {
    await fc.assert(fc.property(steps(moving), steps(pushing), fc.constantFrom(1, 2, 3, 4), (before, during, limit) => {
      const [w, untouched] = [world(true, limit), world(true, limit)];
      w.run(before, 'before');
      untouched.run(before, 'before');
      // The undo stack's own cap would evict entries from before the mode, which no discard can bring back.
      fc.pre(w.history.undoDepth() + during.length <= limit);
      const session = w.history.beginSession();
      w.run(during, 'mode');
      session.discard();
      const shape = (x: World): unknown => [line(x), x.history.branches().map((b) => [b.label, b.length, b.current])];
      expect(shape(w)).toEqual(shape(untouched));
    }), RUNS);
  });

  it('leaves listeners that edit, undo, or discard as they hear it with a history as an untouched one would have', async () => {
    const reactions = ['edit', 'undo', 'discard', 'discard on push'] as const;
    await fc.assert(fc.property(
      steps(ahead), steps(moving), fc.boolean(), fc.constantFrom(...reactions),
      (before, during, branching, reaction) => {
        const [w, untouched] = [world(branching), world(branching)];
        w.run(before, 'before');
        untouched.run(before, 'before');
        const entry = stateOf(w);
        const session = w.history.beginSession();
        let heard = false;
        const react = (x: World): void => {
          if (reaction === 'edit') x.history.applyOps([addOp(10)], 'listener');
          else if (reaction === 'undo') x.history.undo();
        };
        w.history.observe((step) => {
          if (heard) return;
          if (reaction === 'discard on push') {
            if (step.kind !== 'push') return;
            heard = true;
            session.discard();
            expect(stateOf(w)).toEqual(entry);
            return;
          }
          if (step.kind !== 'discard') return;
          heard = true;
          if (reaction === 'discard') session.discard();
          else react(w);
        });
        w.run(during, 'mode');
        session.discard();
        session.end();
        // Heard on the mode's first push, the discard took back everything to then and the rest was kept.
        if (reaction === 'discard on push') return;
        if (heard) react(untouched);
        expect(line(w)).toEqual(line(untouched));
      },
    ), RUNS);
  });
});
