/** The stack a last operation's entry lands on, and watching what a run pushes there. */
import type { History } from '@weasel-js/history';

/** Where an edit lands: the history, or the journal open on it. */
export type EditStack = Pick<History, 'getVersion' | 'seal' | 'observe' | 'subscribe' | 'entries' | 'undo' | 'redo' | 'dropRedo' | 'observeJournal'>;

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
 *  one before it. Each invocation callback runs inside `within`, so changes between callbacks invalidate the watch. */
export function watchEntry(stack: EditStack): { stop(): Watched; within<T>(run: () => T): T } {
  stack.seal();
  const before = stack.entries();
  const initialVersion = stack.getVersion();
  let version = initialVersion;
  let depth = 0;
  let entry: number | null = null;
  let clean = true;
  const off = stack.observe((step) => {
    if (depth === 0) return;
    if (step.kind === 'push' && entry === null && step.entries.length === 1) entry = step.entries[0]!.id;
    else if (!(step.kind === 'coalesce' && step.entries[0]?.id === entry && entry !== null)) clean = false;
  });
  return {
    within: (run) => {
      if (depth++ === 0 && stack.getVersion() !== version) clean = false;
      try {
        return run();
      } finally {
        if (--depth === 0) version = stack.getVersion();
      }
    },
    stop: () => {
      off();
      const after = stack.entries();
      const current = stack.getVersion();
      if (current !== version || !clean) return { entry: null, clean: false };
      if (current === initialVersion) return { entry: null, clean: true };
      const top = after.undo.at(-1)?.id;
      const appended = top !== undefined && after.undo.length === before.undo.length + 1
        && before.undo.every((old, i) => after.undo.at(i)?.id === old.id)
        && after.redo.length === 0;
      const onlyPush = appended && (entry === top || (entry === null && current === initialVersion + 1));
      return onlyPush ? { entry: top, clean: true } : { entry: null, clean: false };
    },
  };
}

/** Run `run`, and what {@link watchEntry} saw it do. */
export function soleEntry<T>(stack: EditStack, run: () => T): Watched & { out: T } {
  const watch = watchEntry(stack);
  let out: T;
  try {
    out = watch.within(run);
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
