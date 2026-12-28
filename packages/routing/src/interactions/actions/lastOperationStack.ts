/** The stack a last operation's entry lands on, and watching what a run pushes there. */
import type { History } from '@weasel-js/history';

/** Where an edit lands: the history, or the journal open on it. */
export type EditStack = Pick<History, 'seal' | 'observe' | 'subscribe' | 'entries' | 'undo' | 'redo' | 'dropRedo' | 'observeJournal'>;

/** The stack edits on `history` land on now: its active journal while one is open, which takes the entries an
 *  edit makes until it commits them to `history` as one. */
export function editStackOf(history: History): EditStack {
  const journal = history.activeJournal?.();
  return journal?.isActive() ? journal : history;
}

/** What a {@link watchEntry} saw: the id of the entry pushed meanwhile when exactly one was, later pushes having
 *  coalesced into it, and `clean` unless the history changed any other way or did not keep that entry. */
export interface Watched { entry: number | null; clean: boolean }

/** Watch `stack` from now until `stop`. Seals first, so the entry stands alone rather than coalescing into the
 *  one before it. A change made while `owns` says no is someone else's, and leaves the watch unclean. */
export function watchEntry(stack: EditStack, owns: () => boolean = () => true): { stop(): Watched } {
  stack.seal();
  let entry: number | null = null;
  let clean = true;
  const off = stack.observe((step) => {
    if (!owns()) clean = false;
    else if (step.kind === 'push' && entry === null && step.entries.length === 1) entry = step.entries[0]!.id;
    else if (!(step.kind === 'coalesce' && step.entries[0]?.id === entry && entry !== null)) clean = false;
  });
  return {
    stop: () => {
      off();
      // A push past the history's limit is evicted as it lands, or as a later one does: nothing is left to undo.
      if (entry !== null && stack.entries().undo.at(-1)?.id !== entry) clean = false;
      return clean ? { entry, clean } : { entry: null, clean };
    },
  };
}

/** Run `run`, and what {@link watchEntry} saw it do. */
export function soleEntry<T>(stack: EditStack, run: () => T): Watched & { out: T } {
  const watch = watchEntry(stack);
  let out: T;
  try {
    out = run();
  } catch (err) {
    watch.stop();
    throw err;
  }
  return { out, ...watch.stop() };
}

/** Cancel each journal a failed rerun left open on `history` over `stack`, the innermost first: its edits reached no
 *  entry of `stack`, and `stack` refuses to move under it. Says whether edits land on `stack` again. */
export function cancelBackTo(stack: EditStack, history: History): boolean {
  for (let open = history.activeJournal?.(); open?.isActive() && open !== stack; open = history.activeJournal?.()) open.cancel();
  return editStackOf(history) === stack;
}

/** Put `replaced`, the entry an adjustment undid and ran again in place of, out of reach once the rerun succeeded:
 *  off the redo stack when the rerun pushed nothing, and out of the branches a branching history kept it in when the
 *  rerun's push retired it, so neither Redo nor a branch switch brings back the value the panel replaced. */
export function retireReplaced(stack: EditStack, history: History, replaced: number, watched: Watched): void {
  if (watched.entry === null && watched.clean) stack.dropRedo();
  if (stack === history) history.dropBranch?.(replaced);
}
