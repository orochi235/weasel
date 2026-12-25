/**
 * Property test of discarding a soft mode that records straight to the history: over random edits before and during
 * the mode, a discard returns the document to where it stood at entry, leaves no edit of the mode's to undo, redo, or
 * branch to, and, where nothing left the history, leaves every state it could reach at entry where it was.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createHistory, type History, type Op } from '@weasel-js/history';
import { beginHistorySession } from './historySession';

interface Doc { values: Record<string, number>; nodes: Set<number> }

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

type Step =
  | { kind: 'set' | 'journal'; key: 'a' | 'b'; to: number }
  | { kind: 'add' | 'fold'; to: number }
  | { kind: 'undo' | 'redo' | 'node' | 'wait' | 'clear' | 'dropRedo' }
  | { kind: 'goto' | 'prune' | 'branch'; at: number };

const value = fc.integer({ min: 1, max: 9 });
const at = fc.nat({ max: 5 });
const moving: fc.WeightedArbitrary<Step>[] = [
  { weight: 5, arbitrary: fc.record({ kind: fc.constantFrom('set' as const, 'journal' as const), key: fc.constantFrom('a' as const, 'b' as const), to: value }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constantFrom('add' as const, 'fold' as const), to: value }) },
  { weight: 8, arbitrary: fc.record({ kind: fc.constantFrom('undo' as const, 'undo' as const, 'redo' as const, 'node' as const, 'wait' as const) }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constantFrom('goto' as const, 'branch' as const), at }) },
];
const losing: fc.WeightedArbitrary<Step>[] = [
  ...moving,
  { weight: 1, arbitrary: fc.record({ kind: fc.constantFrom('clear' as const, 'dropRedo' as const) }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('prune' as const), at }) },
];
const steps = (of: fc.WeightedArbitrary<Step>[]): fc.Arbitrary<Step[]> => fc.array(fc.oneof(...of), { maxLength: 9 });

interface World { doc: Doc; history: History; run(steps: readonly Step[], label: string): void }

function world(branching: boolean, historyLimit?: number): World {
  const doc: Doc = { values: { a: 0, b: 0, sum: 0 }, nodes: new Set() };
  let now = 0, node = 0;
  const history = createHistory(doc, {
    now: () => now, coalesceWindowMs: 10, branching, ...(historyLimit !== undefined ? { historyLimit } : {}),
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
      }
    }
  };
  return { doc, history, run: (all, label) => { for (const s of all) step(s, label); } };
}

const stateOf = ({ doc }: World): unknown => ({ values: { ...doc.values }, nodes: [...doc.nodes].sort((a, b) => a - b) });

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
const RUNS = { numRuns: Number.isSafeInteger(DEEP) && DEEP > 400 ? DEEP : 400 };

describe('discarding a soft mode without a journal', () => {
  it('returns the document to entry whatever left the history, with no edit of the mode reachable', async () => {
    await fc.assert(fc.property(
      steps(losing), steps(losing), fc.boolean(), fc.constantFrom(undefined, 0, 1, 2, 3),
      (before, during, branching, limit) => {
        const w = world(branching, limit);
        w.run(before, 'before');
        const entry = stateOf(w);
        const session = beginHistorySession(w.history);
        w.run(during, 'mode');
        session.discard();
        session.stop();
        expect(stateOf(w)).toEqual(entry);
        expect(JSON.stringify(w.history.serialize())).not.toContain('"label":"mode"');
        line(w);
        expect(stateOf(w)).toEqual(entry);
      },
    ), RUNS);
  });

  it('leaves every undo and redo as it was at entry when nothing left the history', async () => {
    await fc.assert(fc.property(steps(losing), steps(moving), fc.boolean(), (before, during, branching) => {
      const [w, untouched] = [world(branching), world(branching)];
      w.run(before, 'before');
      untouched.run(before, 'before');
      const session = beginHistorySession(w.history);
      w.run(during, 'mode');
      session.discard();
      session.stop();
      expect(line(w)).toEqual(line(untouched));
    }), RUNS);
  });
});
