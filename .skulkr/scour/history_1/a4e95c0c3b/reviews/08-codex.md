## A save stamps an uninterrupted open journal with the save time
- where: packages/history/src/history.ts:270 (serialize)
- scenario: With an injected clock, apply a named edit in a journal at 100 and save at 500 without touching the parent. The projected entry is stamped 500, so a restored history's depthAt(100) excludes the edit. The serialize contract says to stamp it with the time of its last edit. If the clock throws after the journal's last edit, the same save throws.
- evidence: read
- severity: medium
- fix: packages/history/src/projectCommits.ts, packages/history/src/journal.ts
- size: function
- cause: ordinary projection passes no journal edit timestamp and reads the live clock
- confidence: sure

## A journal with an empty undo stack can hide interleaved writes from a save
- where: packages/history/src/history.ts:270 (serialize)
- scenario: Start at 0. Open a journal and apply a named swap from 0 to 1. Suspend it, apply a parent swap from 1 to 2, resume it, and undo its swap. The value is now 0. Saving writes only the parent's swap from 1 to 2 because the journal has no pending commit. Restoring the snapshot with the saved value, then undoing and redoing, leaves 2. The documented interleaved save should record the journal undo after the parent swap so replay returns to 0.
- evidence: read
- severity: medium
- fix: packages/history/src/journalSlot.ts, packages/history/src/saveOrder.ts
- size: design
- cause: interleaved save detection requires a nonempty pending commit
- confidence: sure

## Committing sibling journals can put the earliest edit on top of the undo stack
- where: packages/history/src/journal.ts:80 (commitJournalsWithin)
- scenario: In an outer journal, child A swaps a value from 0 to 1 and suspends. Child B then swaps it from 1 to 2. Call commitJournalsWithin(outer). B commits first and A commits second. The outer journal is still active, and its next undo restores 0. Undoing the latest edit should restore 1. The log can still reorder writes at the eventual outer commit, but outer.undo walks the live commit order.
- evidence: read
- severity: medium
- fix: packages/history/src/journalSlot.ts, packages/history/src/recording.ts
- size: design
- cause: children are flushed in active-first order directly onto the live stack
- confidence: sure

## Reusing a journal options object can change the label of an existing journal's commit
- where: packages/history/src/journal.ts:305 (commit)
- scenario: Open a journal with a mutable options object whose label is "Edit title", then reuse that options object with label "Edit body". A save while the first journal is open uses "Edit title", which the journal captured at open. Its subsequent commit with no label uses "Edit body", although the contract says it uses the label it opened with.
- evidence: read
- severity: low
- fix:
- size: line
- cause: commit rereads the caller's options object
- confidence: sure

## Cancel observers can publish a new edit between reports of already-completed inverse writes
- where: packages/history/src/journal.ts:338 (cancel)
- scenario: An outer journal swaps x from 0 to 1 and its child swaps x from 1 to 2. An observer of the child's cancel step applies a new parent swap from 0 to 3. Both cancellations have already run and all journals are closed when the observer runs, so the live value is 3. A mirror replaying the reported applied ops in delivery order sees 2 to 1, then 0 to 3, then 1 to 0, and ends at 0.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/versionClock.ts
- size: design
- cause: cancellation reports drain separately after a single mutation
- confidence: sure

## Discarding a session restores the redo future the host explicitly retired
- where: packages/history/src/history.ts:110 (dropRedo)
- scenario: In a branching history, apply A, undo it, begin a session, and call dropRedo because an external edit made that future unsuitable for automatic redo. The future becomes a kept branch. Discard the session. A is back on the redo stack, even though session discard promises to preserve explicit host drops.
- evidence: read
- severity: medium
- fix: packages/history/src/session.ts, packages/history/src/forks.ts
- size: design
- cause: session drop tracking hears evictions but branching retirement does not evict
- confidence: sure

## Restoring an evicted branch after session discard changes which branch counts as oldest
- where: packages/history/src/forks.ts:40 (evictBranchesPast)
- scenario: With branching, a limit of two, and onEvict, create one-entry floor branches A and B in that order with C applied. In a session, undo C and push D, retiring C and evicting A. Discard restores A with a fresh id as required. Undo C and push E. The cap now evicts B because A has a higher id, although A is still the oldest branch.
- evidence: read
- severity: low
- fix: packages/history/src/session.ts, packages/history/src/serialized.ts
- size: design
- cause: branch age is inferred from a reassignable entry id
- confidence: sure

## Failure to read selection while opening a session leaves a recording scope installed
- where: packages/history/src/history.ts:293 (beginSession)
- scenario: Open and suspend a journal after editing. If the host selection getter throws when beginSession samples the selection, beginSession throws after installing the scope and marking the existing writes as predating it. The caller receives no session to close. Subsequent journal commits can move writes into that abandoned scope through the base's recording pointer.
- evidence: read
- severity: low
- fix: packages/history/src/session.ts, packages/history/src/writeLog.ts
- size: function
- cause: session setup mutates the shared log before reading the host selection
- confidence: sure

## Files read

packages/history/src/branchReachability.ts
packages/history/src/cancelSteps.ts
packages/history/src/createSwapOp.ts
packages/history/src/entryOps.ts
packages/history/src/forks.ts
packages/history/src/heldSkips.ts
packages/history/src/history.ts
packages/history/src/historyTypes.ts
packages/history/src/index.ts
packages/history/src/journal.ts
packages/history/src/journalEntries.ts
packages/history/src/journalSlot.ts
packages/history/src/op.ts
packages/history/src/projectCommits.ts
packages/history/src/recording.ts

<!-- done: 8 findings, files read: 15 -->
