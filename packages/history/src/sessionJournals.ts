/**
 * The journals a session found suspended when it began: which of them a discard waits for, and the edits from before
 * the session that one closed since then had, which are in the document again once a discard is done.
 */
import { _journalScopeInternal, _pendingCommitInternal, type Journal, type PendingCommit } from './journal';
import type { Entry } from './serialized';
import { isInside, type Write, type WriteScope } from './writeLog';

interface Found {
  scope: WriteScope;
  /** What it would have committed when the session began; null for nothing. */
  commit: PendingCommit | null;
  /** What it had written by then. */
  writes: Write[];
}

/** The edits a journal closed since the session began had made before it. */
export interface Returning {
  commit: PendingCommit;
  /** Name `entry` as the one that holds them now. */
  heldBy(entry: Entry): void;
}

/** Take note of the journals open now; `unclosed` answers those opened on the history and not yet closed. */
export function journalsFound(unclosed: () => ReadonlySet<Journal>) {
  const found = new Map<Journal, Found>([...unclosed()].map((j) => {
    const scope = _journalScopeInternal(j);
    return [j, { scope, commit: _pendingCommitInternal(j), writes: scope.log.filter((w) => isInside(w.scope, scope)) }];
  }));
  return {
    /** Throws while a journal still open has written since the session began. */
    refuseWriters(): void {
      for (const j of unclosed()) {
        const was = found.get(j);
        if (!was) throw new Error('discard: a journal opened in this session is still open — commit or cancel it first');
        if (was.scope.log.some((w) => !w.before && isInside(w.scope, was.scope))) {
          throw new Error('discard: a journal edited in this session is still open — commit or cancel it first');
        }
      }
    },
    /** The stacks were replaced: what the closed ones had made went with the entries a clear or restore took. */
    replaced(): void {
      const open = unclosed();
      for (const j of found.keys()) if (!open.has(j)) found.delete(j);
    },
    /** What each one closed since had made before, in the order they were opened. */
    returning(): Returning[] {
      const open = unclosed();
      return [...found].flatMap(([j, { commit, writes }]) => (open.has(j) || !commit ? [] : [{
        commit,
        heldBy(entry) {
          for (const w of writes) {
            w.entry = entry;
            delete w.of;
            delete w.label;
            delete w.spent;
          }
        },
      }]));
    },
  };
}
