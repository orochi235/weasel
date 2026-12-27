## A session cannot discard edits made through a journal that predates it
- where: packages/history/src/history.ts:271 (beginJournal)
- scenario: Open a journal, suspend it, then begin a session on the same history. Resume the journal, make an edit, and commit it. Discard removes the commit entry while leaving the edit applied. The journal's scope hangs from the base scope it was opened under, so the session's take-back never sees the write. The session promises to record every edit made on the history from its start.
- evidence: read
- severity: high
- fix: packages/history/src/session.ts, packages/history/src/writeLog.ts
- size: design
- cause: write ownership fixed at journal creation
- confidence: sure

## A save can reorder edits from two open journals
- where: packages/history/src/history.ts:260 (serialize)
- scenario: Journal A writes x from 0 to 1 and suspends. Journal B writes x from 1 to 2 and stays active. Resume A after suspending B and write x from 2 to 3 in A, capturing the actual prior value. Save at x=3. The projection places A's two edits together before B, since the different journal owners alone do not trigger chronological reconstruction. The first restored undo writes x=1 instead of x=2, and replaying the saved stack ends at x=2 instead of x=3.
- evidence: read
- severity: high
- fix: packages/history/src/saveOrder.ts
- size: function
- cause: interleaving detection only looks for base writes
- confidence: sure

## A save from a recordEntry observer can record the same edit twice
- where: packages/history/src/recording.ts:130 (recordRan)
- scenario: A suspended journal has an edit to x. The parent records a just-applied increment to y with recordEntry, and its push observer serializes. The increment is already on the undo stack, but the log write has no entry yet. The chronological save leaves the original increment below the journal and adds a second increment above it as an anonymous write. Undoing to the bottom subtracts twice.
- evidence: read
- severity: high
- fix: packages/history/src/writeLog.ts
- size: function
- cause: log entry named after observer notification
- confidence: sure

## A save from a journal commit observer can record its edits twice
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Journal A edits x and suspends. Journal B increments y and commits. A parent push observer saves while A remains suspended. B's entry is already on the undo stack, but B's scope has no committedAs pointer yet. The chronological save leaves B's entry below A and records its increment again above A. Undoing both entries subtracts twice.
- evidence: read
- severity: high
- fix: packages/history/src/recording.ts
- size: function
- cause: commit scope linked after observer notification
- confidence: sure

## Journal commit observation can omit an inverse that changed the document
- where: packages/history/src/journal.ts:353 (commit)
- scenario: Outer journal sets x to 1. Its child sets y to 1 and suspends. Outer undoes x and pushes an edit to z, then commits the child and itself. The ordered commit retains the x write and its later undo to preserve the chronology, but the applied list filters out the inverse because changedIn only collects forward writes. A parent observer applying the reported ops to the pre-journal document gets x=1 even though the actual x is 0.
- evidence: read
- severity: medium
- size: design
- cause: forward-op identity filter drops logged inverse steps
- confidence: sure

## Chronological journal saves can produce decreasing timestamps
- where: packages/history/src/projectCommits.ts:44 (projectCommits)
- scenario: A journal writes at t=10 and suspends, the parent pushes at t=20, then the document is saved at t=30. Projection puts the journal entry before the parent's entry, stamps the journal with 30, and retains the parent's stamp of 20. After restore, depthAt(20) returns 2, including the entry stamped 30, even though the supplied clock only moved forward.
- evidence: read
- severity: medium
- fix: packages/history/src/saveOrder.ts, packages/history/src/writeLog.ts
- size: design
- cause: reconstructed entries stamped at save time
- confidence: sure

## A clock failure during commit closes the journal and strands its edits
- where: packages/history/src/journal.ts:355 (commit)
- scenario: Use the documented injected clock, let the journal apply a successful edit, then have the clock throw when commit tries to timestamp the parent entry. Commit has already closed the journal and cleared its inner entries and, for a lone journal, the write log. The edit remains applied with no parent entry, and the caller cannot retry or cancel after the clock recovers.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts
- size: function
- cause: terminal cleanup precedes fallible entry preparation
- confidence: sure

## Cancel observers miss recovered writes if the failed push never produced an entry
- where: packages/history/src/journal.ts:155 (cancelSteps)
- scenario: Reuse the case in journal.cancelAfterFailedUnwind.test.ts where a batch pushes 1 and 2, push 3 throws, and rollback leaves 1 on the adapter. After the failure clears, subscribe an observer and cancel. Cancel removes 1, but the goto step has no entries or applied ops because the take-back group was unnamed. An observer starting with the actual pre-cancel state cannot apply the reported change.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts
- size: design
- cause: cancel reporting filters out unnamed write groups
- confidence: sure

## Commit drops the history of edits left by a failed rollback
- where: packages/history/src/journal.ts:350 (commit)
- scenario: Reuse the partial push in journal.cancelAfterFailedUnwind.test.ts that leaves 1 on the adapter and nothing on the undo stack. Recover from the underlying op failure and commit instead of canceling. The journal's log can take the edit back, but commit sees empty halves and closes it without an entry. Saving with the journal still open also omits the edit from history.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/writeOrder.ts
- size: design
- cause: commit and projection require stacked entries despite surviving logged writes
- confidence: sure

## Changing a reused options object can make restore silently drop branches
- where: packages/history/src/history.ts:308 (restore)
- scenario: Create a history with an options object whose branching flag is true, create a kept branch, and save it. Reuse the options object to create a linear history by setting branching to false. Restore the snapshot into the original history. Restore drops its branches because it rereads the changed flag, while subsequent pushes on the original still create branches because its fork manager kept the original flag. Open-journal serialization also uses the changed flag when projecting redo retirement.
- evidence: read
- severity: low
- size: line
- cause: branching read from mutable options after initialization
- confidence: sure

## Files read

packages/history/src/branchReachability.ts
packages/history/src/createSwapOp.ts
packages/history/src/entryOps.ts
packages/history/src/forks.ts
packages/history/src/heldSkips.ts
packages/history/src/history.ts
packages/history/src/historyTypes.ts
packages/history/src/index.ts
packages/history/src/journal.ts
packages/history/src/journalSlot.ts
packages/history/src/op.ts
packages/history/src/projectCommits.ts
packages/history/src/recording.ts

<!-- done: 10 findings, files read: 13 -->
