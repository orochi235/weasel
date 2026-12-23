/** Random edits to random git graphs: each cherry-pick that named a command's commit names that command's after, or an
 *  id marked `(removed)`. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { gitCommitIds } from './replay';
import { GIT_COMMAND_KINDS, insertGitCommand, moveGitCommand, removeGitCommand, setGitCommandField, setGitCommandKind } from './structure';
import type { GitCommand, GitGraphData } from './types';

const RUNS = 600;
const id = fc.constantFrom('#0', '#1', '#2', '#3', '#4', 'a', 'b');
const givenOrNot = fc.option(id, { nil: undefined });
const command: fc.Arbitrary<GitCommand> = fc.oneof(
  { weight: 4, arbitrary: givenOrNot.map((i): GitCommand => ({ kind: 'commit', ...(i !== undefined ? { id: i } : {}) })) },
  { weight: 1, arbitrary: fc.constantFrom<GitCommand>({ kind: 'branch', name: 'dev' }, { kind: 'checkout', name: 'dev' }, { kind: 'checkout', name: 'main' }) },
  { weight: 1, arbitrary: givenOrNot.map((i): GitCommand => ({ kind: 'merge', branch: 'dev', ...(i !== undefined ? { id: i } : {}) })) },
  { weight: 3, arbitrary: fc.tuple(id, givenOrNot).map(([i, parent]): GitCommand => ({ kind: 'cherry-pick', id: i, ...(parent !== undefined ? { parent } : {}) })) },
);
/** Graphs whose given ids are each given once: one given twice names no single command. */
const graph: fc.Arbitrary<GitGraphData> = fc.array(command, { minLength: 2, maxLength: 12 }).map((commands) => {
  const seen = new Set<string>();
  return { kind: 'gitgraph', commands: commands.map((c): GitCommand => {
    if ((c.kind !== 'commit' && c.kind !== 'merge') || c.id === undefined) return c;
    if (!seen.has(c.id)) { seen.add(c.id); return c; }
    const { id: _, ...rest } = c;
    return rest;
  }) };
});

interface Edit { after: GitGraphData; placeOf: (k: number) => number | undefined; at: number }

function edited(d: GitGraphData, op: number, x: number, y: number, newId: string | undefined): Edit | null {
  const n = d.commands.length;
  const at = x % n;
  const makes = (g: GitGraphData) => !['branch', 'checkout'].includes(g.commands[at]!.kind);
  if (op === 0) return { at: -1, after: insertGitCommand(d, at, { kind: 'commit', ...(newId !== undefined && !gitCommitIds(d).includes(newId) ? { id: newId } : {}) }), placeOf: (k) => (k < at ? k : k + 1) };
  if (op === 1) return { at, after: removeGitCommand(d, at), placeOf: (k) => (k === at ? undefined : k < at ? k : k - 1) };
  if (op === 2) {
    const order = d.commands.map((_, k) => k).filter((k) => k !== at);
    order.splice(y % n, 0, at);
    return { at: -1, after: moveGitCommand(d, at, y % n), placeOf: (k) => order.indexOf(k) };
  }
  if (op === 3) {
    const after = setGitCommandKind(d, at, GIT_COMMAND_KINDS[y % GIT_COMMAND_KINDS.length]!);
    return { at, after, placeOf: (k) => (k === at && !makes(after) ? undefined : k) };
  }
  const c = d.commands[at]!;
  if ((c.kind !== 'commit' && c.kind !== 'merge') || (newId !== undefined && gitCommitIds(d).some((i, k) => k !== at && i === newId))) return null;
  return { at: -1, after: setGitCommandField(d, at, 'id', newId), placeOf: (k) => k };
}

describe('git graph edits', () => {
  it('keep every cherry-pick on the command it named, or mark it removed', async () => {
    const seen = tally();
    await fc.assert(fc.property(graph, fc.nat(4), fc.nat(), fc.nat(), givenOrNot, (before, op, x, y, newId) => {
      const edit = edited(before, op, x, y, newId);
      if (edit === null) return;
      const was = gitCommitIds(before);
      const now = gitCommitIds(edit.after);
      before.commands.forEach((c, k) => {
        const p = edit.placeOf(k);
        if (c.kind !== 'cherry-pick' || k === edit.at || p === undefined) return;
        const pick = edit.after.commands[p] as typeof c;
        for (const field of ['id', 'parent'] as const) {
          const named = c[field] === undefined ? -1 : was.indexOf(c[field]);
          if (named < 0) { expect(pick[field]).toBe(c[field]); continue; }
          const place = edit.placeOf(named);
          seen.count(place === undefined ? 'removed' : c[field] === pick[field] ? 'kept' : 'renamed');
          if (place === undefined) {
            expect(pick[field]).toMatch(/\(removed\)$/);
            expect(now).not.toContain(pick[field]);
          } else expect(now.indexOf(pick[field])).toBe(place);
        }
      });
    }), runs(RUNS));
    for (const outcome of ['removed', 'kept', 'renamed']) seen.atLeast(outcome, RUNS / 40);
  }, timeoutFor(RUNS, 1));
});
