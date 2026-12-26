/**
 * The order a save puts a base history's entries and its open journals' edits in: the order they were written, read
 * from the log the history keeps while a journal is open.
 */
import type { PendingCommit } from './journal';
import type { SaveStep } from './projectCommits';
import type { Halves } from './runs';
import type { Entry, Stacks } from './serialized';
import { asSteps } from './writeOrder';
import { isInside, type Write, type WriteScope } from './writeLog';

/** What one write is, for a save: the open journal it belongs to, an entry on the undo stack it made, or a write of
 *  the history's own no entry stands for whole (an undo or redo across a journal's edits, or one whose entry has
 *  since left the history). */
type Owner = { journal: number } | { entry: Entry } | { write: Entry | undefined } | null;

/** The undo entry the history recorded `w` in: its own, or the one the journal that made it committed as. */
function entryOf(w: Write, undo: ReadonlySet<Entry>): Entry | undefined {
  let committed: Entry | undefined;
  for (let at: WriteScope | undefined = w.scope; at; at = at.within) if (at.committedAs && undo.has(at.committedAs)) committed = at.committedAs;
  return committed ?? (w.back ? undefined : w.entry ?? w.of);
}

function ownerOf(w: Write, pending: readonly PendingCommit[], undo: ReadonlySet<Entry>): Owner {
  const k = pending.findIndex((p) => p.scope !== undefined && isInside(w.scope, p.scope));
  if (k >= 0) return { journal: k };
  const entry = entryOf(w, undo);
  if (entry && undo.has(entry)) return { entry };
  return { write: w.entry ?? w.of };
}

/** The undo stack as it stood before `writes`, worked back from `undoStack`: an undo had its entry on top, a push or
 *  redo put its entry there. */
function undoStackBefore(undoStack: readonly Entry[], writes: readonly Write[], owners: readonly Owner[]): Entry[] {
  const stack = [...undoStack];
  for (let i = writes.length - 1; i >= 0; i--) {
    const w = writes[i]!, named = w.entry ?? w.of;
    if (!named || (owners[i] && 'journal' in owners[i]!)) continue;
    if (w.back) { if (stack[stack.length - 1] !== named) stack.push(named); continue; }
    const at = stack.lastIndexOf(named);
    if (at >= 0) stack.splice(at, 1);
  }
  return stack;
}

const sameOwner = (a: Owner, b: Owner): boolean => {
  if (!a || !b) return false;
  if ('journal' in a) return 'journal' in b && a.journal === b.journal;
  if ('entry' in a) return 'entry' in b && a.entry === b.entry;
  return 'write' in b;
};

/** `writes` as one entry's halves: each as the step it was. */
function halvesOf(writes: readonly Write[]): Halves {
  const runs = writes.flatMap((w) => asSteps(w.runs, w.back));
  return { forwardOps: runs.flatMap((r) => r.forwardOps), baseOps: runs.flatMap((r) => r.baseOps), runs };
}

/** The stacks a save starts from and the steps it records on them when a write of the history's own came after an
 *  open journal's write, so that undoing the saved history lands on states the document was in: entries in the order
 *  their writes were made, a journal that wrote on both sides of the history's write split in one entry per stretch,
 *  and an undo or redo across a journal's edits saved as the write it was. Undefined when no such write came after
 *  one, where the journals' commits go on top as they would be recorded. `log` is the history's, `horizon` how much
 *  of it the last clear or restore left behind. */
export function interleavedSave(
  log: readonly Write[], horizon: number, stacks: Stacks, pending: readonly PendingCommit[],
): { stacks: Stacks; steps: SaveStep[] } | undefined {
  const undo = new Set(stacks.undoStack);
  // A journal's writes from before the last clear stay with it, as the first of what it wrote; the history's own went
  // with the clear.
  const inJournal = (w: Write): boolean => pending.some((p) => p.scope !== undefined && isInside(w.scope, p.scope));
  const writes = [...log.slice(0, horizon).filter(inJournal), ...log.slice(horizon)];
  const owners = writes.map((w) => ownerOf(w, pending, undo));
  const first = owners.findIndex((o) => o !== null && 'journal' in o);
  if (first < 0 || !owners.slice(first).some((o) => o !== null && !('journal' in o))) return undefined;
  // The undo stack as the first journal write found it stays below; what the history did to it since goes in as writes.
  const below = undoStackBefore(stacks.undoStack, writes.slice(first), owners.slice(first));
  const before = new Set(below);
  const stretches: { owner: Owner; writes: Write[] }[] = [];
  owners.forEach((found, i) => {
    if (i < first || found === null) return;
    // An entry that stays below takes none of its later writes with it: those go in as the writes they were.
    const owner: Owner = 'entry' in found && before.has(found.entry) ? { write: found.entry } : found;
    const last = stretches[stretches.length - 1];
    if (last && sameOwner(last.owner, owner)) last.writes.push(writes[i]!);
    else stretches.push({ owner, writes: [writes[i]!] });
  });
  const count = (owner: Owner): number => stretches.filter((s) => sameOwner(s.owner, owner)).length;
  const steps: SaveStep[] = [];
  for (const { owner, writes: run } of stretches) {
    if (!owner) continue;
    if ('journal' in owner) {
      const commit = pending[owner.journal]!;
      if (count(owner) === 1) { steps.push({ commit }); continue; }
      steps.push({ commit: { halves: halvesOf(run), label: commit.label, ...(commit.selectionBefore ? { selectionBefore: commit.selectionBefore } : {}) } });
    } else if ('entry' in owner) {
      const { entry } = owner;
      if (count(owner) === 1) steps.push({ entry });
      else steps.push({ commit: { halves: halvesOf(run), label: entry.label, ...(entry.selectionBefore ? { selectionBefore: entry.selectionBefore } : {}) } });
    } else {
      steps.push({ commit: { halves: halvesOf(run), label: owner.write?.label ?? '' } });
    }
  }
  // A journal with no write left in the log goes on top, as its commit would.
  pending.forEach((commit, k) => { if (!owners.some((o) => o && 'journal' in o && o.journal === k)) steps.push({ commit }); });
  const kept = new Set([stacks.floorId, ...below.map((e) => e.id)]);
  // The redo stack, and a branch forking from an entry that moved, would step from states the saved line leaves out.
  const forks = new Map([...stacks.forks].filter(([from]) => kept.has(from)));
  return { stacks: { ...stacks, undoStack: below, redoStack: [], forks }, steps };
}
