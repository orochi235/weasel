## Canceling a journal with a large repeated batch can throw after closing it
- where: packages/history/src/cancelSteps.ts:19 (cancelSteps)
- scenario: Record two large batches of edits in the same journal under one explicit coalescing key, then cancel it. The take-back has already applied both inverses and closed the journal when grouping the two writes spreads an entire batch into one call. Above the engine's argument limit this throws and skips the cancel notifications. Both batches should be reported in the cancel step.
- evidence: read
- severity: low
- fix: packages/history/src/cancelSteps.ts
- size: line
- cause: argument spread over an unbounded batch
- confidence: sure

## Applying a large batch with a no-op can leave its edits outside undo
- where: packages/history/src/entryOps.ts:69 (recordedOps)
- scenario: Apply a composite op whose documented caused() method returns the individual edits for a large import, together with an op that reports a no-op. The import has already changed the adapter when the partial-move path spreads all its child ops into one call. Above the argument limit this throws before the batch has an undo entry or a write-log record. The child edits should all be recorded, as on the all-moved path.
- evidence: read
- severity: low
- fix: packages/history/src/entryOps.ts
- size: line
- cause: argument spread over an unbounded expansion
- confidence: sure

## Ending a session before its journal closes leaves a stale write scope in the log
- where: packages/history/src/history.ts:202 (_createHistoryInternal, currentWrites)
- scenario: Keep one suspended journal open, begin a history session, and open a second journal. Edit through the second journal, end the session, then commit the journal. The journal was opened under the former session scope, so its commit moves its writes into that closed scope. The write log's cleanup only considers writes in the outermost scope settled, so a stale write can pin the entire following log. Repeating this sequence while the first journal stays open retains the committed ops even with a small history limit. Closing the second journal should hand its writes to the live base history or session.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/writeLog.ts
- size: design
- cause: journal scope permanently parented to a session that can end first
- confidence: sure

## Committing nested journals can try to resume a sibling a listener already closed
- where: packages/history/src/journal.ts:80 (commitJournalsWithin)
- scenario: Open two child journals, suspend the first and make an edit in the second. Have an observer on their parent resume and cancel the first when it sees the second's commit. commitJournalsWithin still tries to resume the first from its captured child list and throws that it is no longer resumable, even though there are no open children left and the outer journal can commit.
- evidence: read
- severity: low
- fix: packages/history/src/journal.ts
- size: function
- cause: child list goes stale across commit notifications
- confidence: sure

## A selection read that fails during session startup leaves a session scope installed
- where: packages/history/src/history.ts:293 (beginSession)
- scenario: Open, edit, and suspend a journal, then start a history session with a selection provider whose read throws during a temporary adapter failure. openSessionScope has already marked the journal's writes as predating a session and registered its scope when the selection read throws. No session handle is returned and no close runs. Resuming the journal, editing, and committing can now hand its later writes to the failed session's scope while another suspended journal keeps the base log alive. A failed start should leave the existing log and scope ownership as they were.
- evidence: read
- severity: low
- fix: packages/history/src/history.ts, packages/history/src/session.ts
- size: function
- cause: session logging is installed before fallible initialization
- confidence: sure

## Saving an open journal and committing it can use different default labels
- where: packages/history/src/journal.ts:305 (createJournalInternal, commit)
- scenario: Reuse a mutable BeginJournalOptions object for multiple editing modes. Open a journal with its label set to "Rename", make an edit, then set the options object's label to "Move" for the next journal. Serialization still projects the open journal as "Rename" because it uses the captured label, while commit() reads the options object again and records "Move". Both should use the label the journal opened with.
- evidence: read
- severity: low
- fix: packages/history/src/journal.ts
- size: line
- cause: default commit label reads mutable options after opening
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

<!-- done: 6 findings, files read: 15 -->
