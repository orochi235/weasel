/**
 * Property test of saving a history with journals open: random pushes, undos, redos and journal edits, suspends and
 * resumes, commits, cancels, and journals inside journals, saved and restored over the document as it stands, at the end
 * and from inside every push's listeners. Walking the restored history to the bottom and back
 * must pass only through states the document held, and redoing as far as it undid must end where it was saved. Each edit adds its own power of two,
 * so a value names exactly the edits applied.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createHistory } from './history';
import { commitJournalsWithin, type Journal } from './journal';
import type { Op } from './op';
import type { RebuildOp } from './restore';

const DEEP = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
const RUNS = Number.isSafeInteger(DEEP) && DEEP > 200 ? { numRuns: DEEP, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: 200 };

interface Doc { v: number }

function addOp(by: number): Op {
  return { name: 'test:add', args: { by }, apply(a: Doc) { a.v += by; }, invert: () => addOp(-by) } as Op;
}

const rebuildOp: RebuildOp = (name, args) => (name === 'test:add' ? addOp((args as { by: number }).by) : null);

const KINDS = ['push', 'push', 'open', 'edit', 'edit', 'suspend', 'resume', 'undo', 'redo', 'journalUndo', 'journalRedo', 'clear', 'commit', 'cancel', 'openInside'] as const;

describe('History.serialize with journals open, property', () => {
  it('saves a history whose every undo lands on a state the document held', async () => {
    await fc.assert(fc.property(
      fc.array(fc.record({ kind: fc.constantFrom(...KINDS), pick: fc.nat({ max: 5 }) }), { minLength: 3, maxLength: 24 }),
      fc.boolean(), fc.option(fc.integer({ min: 1, max: 4 }), { nil: undefined }),
      (acts, branching, historyLimit) => {
        const options = { branching, ...(historyLimit !== undefined ? { historyLimit } : {}), now: () => 0 };
        const doc: Doc = { v: 0 };
        const h = createHistory(doc, options);
        const seen = new Set([0]);
        const suspended: Journal[] = [];
        let bit = 1;
        let crossed = false;
        let cleared = false;
        const enclosing = new Map<Journal, Journal>();
        const wasSuspended = new Set<Journal>();
        const check = (): void => {
          const back: Doc = { v: doc.v };
          const again = createHistory(back, { ...options, rebuildOp });
          again.restore(JSON.parse(JSON.stringify(h.serialize())));
          const values = [back.v];
          let depth = 0;
          for (; again.canUndo(); depth++) { again.undo(); values.push(back.v); }
          // Every edit still in the document is saved once, so with none evicted or cleared the bottom is the start.
          if (!cleared && historyLimit === undefined) expect(back.v).toBe(0);
          for (let i = 0; i < depth; i++) again.redo();
          // Redone as far as it was undone, it is the document saved.
          expect(back.v).toBe(doc.v);
          while (again.canRedo()) { again.redo(); values.push(back.v); }
          if (!crossed) for (const v of values) expect(seen, `${v} in ${JSON.stringify(values)}`).toContain(v);
        };
        h.observe((step) => {
          seen.add(doc.v);
          if (step.kind === 'push') check();
        });
        const next = (): number => (bit *= 2);
        for (const { kind, pick } of acts) {
          const active = h.activeJournal?.() ?? null;
          if (kind === 'push' && !active) h.applyOps([addOp(next())], 'push');
          else if (kind === 'open' && !active) h.beginJournal({ label: 'j' });
          else if (kind === 'edit' && active) active.applyOps([addOp(next())], 'edit');
          else if (kind === 'journalUndo' && active?.canUndo()) active.undo();
          else if (kind === 'journalRedo' && active?.canRedo()) active.redo();
          else if (kind === 'openInside' && active) enclosing.set(active.beginJournal({ label: 'inside' }), active);
          else if (kind === 'commit' && active) {
            // Closing on top of writes made since it wrote leaves the live history itself stepping through states the
            // document never held.
            if (wasSuspended.has(active)) crossed = true;
            commitJournalsWithin(active);
            active.commit();
          } else if (kind === 'cancel' && active) {
            if (wasSuspended.has(active)) crossed = true;
            active.cancel();
          } else if (kind === 'suspend' && active) {
            const inside = enclosing.get(active);
            active.suspend();
            wasSuspended.add(active);
            if (!inside) suspended.push(active);
          }
          else if (kind === 'resume' && !active && suspended.length > 0) h.resumeJournal(suspended.splice(pick % suspended.length, 1)[0]!);
          else if (kind === 'undo' && !active && h.canUndo()) h.undo();
          else if (kind === 'redo' && !active && h.canRedo()) h.redo();
          else if (kind === 'clear') {
            // What a clear takes off leaves a journal's earlier edits with nothing beneath them to undo across.
            if (suspended.length > 0 || active) crossed = true;
            cleared = true;
            h.clear();
          }
          seen.add(doc.v);
        }
        check();
      },
    ), RUNS);
  });
});
