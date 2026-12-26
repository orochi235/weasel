/**
 * The order a save puts a base history's entries and its open journals' edits in: the order they were written, read
 * from the log the history keeps while a journal is open.
 */
import { reachableBranches } from './branchReachability';
import type { PendingCommit } from './journal';
import type { SaveStep } from './projectCommits';
import type { Halves } from './runs';
import type { Entry, Stacks } from './serialized';
import { asSteps } from './writeOrder';
import { appliedAs, isBase, isInside, labelOf, namedBy, settledBefore, type Write } from './writeLog';

/** What one write is, for a save: the open journal it belongs to, an entry on the undo stack it made, or a write no
 *  entry stands for whole (an undo or redo across a journal's edits, one whose entry has since left the history, or
 *  one of a journal that has since taken it back). */
type Owner = { journal: number } | { entry: Entry } | 'write';

const isJournals = (o: Owner): o is { journal: number } => o !== 'write' && 'journal' in o;

function ownerOf(w: Write, pending: readonly PendingCommit[], undo: ReadonlySet<Entry>): Owner {
  const k = pending.findIndex((p) => p.scope !== undefined && isInside(w.scope, p.scope));
  if (k >= 0) return { journal: k };
  const entry = isBase(w.scope) ? appliedAs(w) : undefined;
  return entry && undo.has(entry) ? { entry } : 'write';
}

/** The undo stack as it stood before `writes`, worked back from `undoStack`: an undo had its entry on top, a push or
 *  redo put its entry there. */
function undoStackBefore(undoStack: readonly Entry[], writes: readonly Write[]): Entry[] {
  const stack = [...undoStack];
  for (const w of [...writes].reverse()) {
    const named = isBase(w.scope) ? namedBy(w) : undefined;
    if (!named) continue;
    if (!appliedAs(w)) { if (stack[stack.length - 1] !== named) stack.push(named); continue; }
    const at = stack.lastIndexOf(named);
    if (at >= 0) stack.splice(at, 1);
  }
  return stack;
}

const sameOwner = (a: Owner, b: Owner): boolean => {
  if (a === 'write' || b === 'write') return a === b;
  if ('journal' in a) return 'journal' in b && a.journal === b.journal;
  return 'entry' in b && a.entry === b.entry;
};

/** `writes` as one entry's halves: each as the step it was. */
function halvesOf(writes: readonly Write[]): Halves {
  const runs = writes.flatMap((w) => asSteps(w.runs, w.back));
  return { forwardOps: runs.flatMap((r) => r.forwardOps), baseOps: runs.flatMap((r) => r.baseOps), runs };
}

/** `steps` over `below`, stamped so that times never decrease going up: a commit at the time given for it, held
 *  between the step under it and the next entry over it, and an entry recorded after one saved over it (a journal's
 *  commit, whose edits came first) at that one's time. */
function inTimeOrder(steps: readonly SaveStep[], below: readonly Entry[]): SaveStep[] {
  const caps: number[] = [];
  let cap = Infinity;
  for (const step of [...steps].reverse()) {
    caps.push(cap);
    if ('entry' in step) cap = Math.min(cap, step.entry.timestamp);
  }
  caps.reverse();
  let under = below[below.length - 1]?.timestamp ?? -Infinity;
  return steps.map((step, i) => {
    if ('entry' in step) {
      under = Math.min(step.entry.timestamp, caps[i]!);
      return under === step.entry.timestamp ? step : { entry: { ...step.entry, timestamp: under } };
    }
    const at = Math.min(Math.max(step.at ?? under, under), caps[i]!);
    if (!Number.isFinite(at)) return { commit: step.commit };
    under = at;
    return { commit: step.commit, at };
  });
}

/** Whether putting the open journals' commits on top in the order the journals were opened keeps the order of the
 *  writes: each journal's are one stretch, in that order, with no other write after the first. */
function commitsInOrder(owners: readonly Owner[]): boolean {
  let last = -1;
  return owners.slice(owners.findIndex(isJournals)).every((o) => {
    if (!isJournals(o) || o.journal < last) return false;
    last = o.journal;
    return true;
  });
}

/** The stacks a save starts from and the steps it records on them when another write came between or after the open
 *  journals' writes, so that undoing the saved history lands on states the document was in: entries in the order their
 *  writes were made, a journal that wrote on both sides of another write split in one entry per stretch, and an undo or
 *  redo across a journal's edits, or a canceled journal's, saved as the write it was. Undefined when no such write did,
 *  where the journals' commits go on top as they would be recorded. `log` is the history's. */
export function interleavedSave(
  log: readonly Write[], stacks: Stacks, pending: readonly PendingCommit[],
): { stacks: Stacks; steps: SaveStep[] } | undefined {
  const undo = new Set(stacks.undoStack);
  const all = log.filter((w) => !w.cleared);
  const allOwners = all.map((w) => ownerOf(w, pending, undo));
  if (!allOwners.some(isJournals) || commitsInOrder(allOwners)) return undefined;
  const from = settledBefore(all, (w) => isBase(w.scope));
  const writes = all.slice(from), owners = allOwners.slice(from);
  // What the history did from there on goes in as writes, over the undo stack as it stood then.
  const below = undoStackBefore(stacks.undoStack, writes);
  const before = new Set(below);
  const stretches: { owner: Owner; writes: Write[] }[] = [];
  owners.forEach((found, i) => {
    // An entry that stays below takes none of its later writes with it: those go in as the writes they were.
    const owner: Owner = found !== 'write' && 'entry' in found && before.has(found.entry) ? 'write' : found;
    const last = stretches[stretches.length - 1];
    if (last && sameOwner(last.owner, owner)) last.writes.push(writes[i]!);
    else stretches.push({ owner, writes: [writes[i]!] });
  });
  const steps = inTimeOrder(stretches.map(({ owner, writes: run }): SaveStep => {
    const whole = stretches.filter((s) => sameOwner(s.owner, owner)).length === 1;
    const at = run.map((w) => namedBy(w)?.timestamp).filter((t) => t !== undefined).at(-1);
    const time = at !== undefined ? { at } : {};
    if (owner === 'write') return { commit: { halves: halvesOf(run), label: labelOf(run[0]!) ?? '' }, ...time };
    if (whole && 'entry' in owner) return { entry: owner.entry };
    const from = 'entry' in owner ? owner.entry : pending[owner.journal]!;
    if (whole && 'halves' in from) return { commit: from, ...time };
    const { label, selectionBefore } = from;
    return { commit: { halves: halvesOf(run), label, ...(selectionBefore ? { selectionBefore } : {}) }, ...time };
  }), below);
  // A journal with no write left in the log goes on top, as its commit would.
  pending.forEach((commit, k) => { if (!owners.some((o) => isJournals(o) && o.journal === k)) steps.push({ commit }); });
  // With none of the history's own writes among them, its stacks are what the journals' commits would find.
  if (!writes.some((w) => isBase(w.scope) && namedBy(w))) return { stacks, steps };
  // The redo stack, and a branch forking from an entry that moved, would step from states the saved line leaves out.
  const branches = [...stacks.forks].flatMap(([at, kept]) => kept.map((entries) => ({ at, entries })));
  const reached = reachableBranches([stacks.floorId, ...below.map((e) => e.id)], branches);
  const forks = new Map<number, Entry[][]>();
  for (const { at, entries } of branches.filter((b) => reached.has(b))) forks.set(at, [...(forks.get(at) ?? []), entries]);
  return { stacks: { ...stacks, undoStack: below, redoStack: [], forks }, steps };
}
