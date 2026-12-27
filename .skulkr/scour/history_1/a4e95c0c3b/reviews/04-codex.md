## A child commit publishes before its writes are linked to the parent's entry
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Begin an outer journal and an inner journal. The inner changes a value from 0 to 1, suspends, and the outer changes it from 1 to 2. Resume the inner and commit it. An outer observer that commits the outer when it hears the inner push runs before the inner scope is linked to its entry. The root entry is built in stack order, so undo ends at 1 and redo ends at 1, instead of restoring 0 and 2.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts
- size: function
- cause: scope-to-entry link assigned after synchronous push notification
- confidence: sure

## A throwing clock can close a journal and lose its undo entry
- where: packages/history/src/journal.ts:355 (commit)
- scenario: Supply a clock that throws on demand, apply an edit successfully in a journal, then enable the throw and commit. The journal closes and releases its stacks before the parent's recorder calls the clock. The edit stays applied, the parent has no entry for it, and the journal cannot retry or cancel.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts
- size: function
- cause: destructive close precedes fallible timestamp acquisition
- confidence: sure

## A journal commit omits reordered undo writes from the observer's applied ops
- where: packages/history/src/journal.ts:353 (commit)
- scenario: In an inner journal change X, suspend it, change an independent Y in the outer journal, then resume the inner, undo X, and commit the inner (which has no applied entries). Commit the outer. Its reordered entry replays X, Y, and the inverse of X. The observer's applied list omits the inverse because changedIn only includes forward writes. Replaying the notification against the pre-session state leaves X changed.
- evidence: read
- severity: medium
- fix: packages/history/src/writeOrder.ts, packages/history/src/writeLog.ts
- size: function
- cause: forward-only identity filter applied to reordered write history
- confidence: sure

## Saving with an open nested journal drops its explicit coalesce key
- where: packages/history/src/history.ts:325 (pendingOps)
- scenario: Record a keyed edit on the root, open an outer journal, and record another edit under that key in its only child. Saving while both journals are open produces two root entries. Committing the child and then the outer produces one root entry, since the shared key is carried upward at both live commits. The saved history takes a different number of undos for the same edits.
- evidence: read
- severity: medium
- size: line
- cause: pending child part retains halves and scope but discards the key
- confidence: sure

## Saving from a recordEntry observer duplicates the new entry's edit
- where: packages/history/src/recording.ts:130 (recordRan)
- scenario: Apply an edit in a journal and suspend it. Apply an independent named edit directly, then record it on the root with default options, using an observer to save immediately on push. The save's interleaving pass sees the new root entry on the undo stack and its write as unnamed. It leaves the entry below the journal and projects the unnamed write again above it. A restored undo stack contains two steps for one root edit.
- evidence: read
- severity: medium
- size: function
- cause: write receives its entry only after the push observer can serialize
- confidence: sure

## Saving sibling journals uses their opening order even when their edits ran in the opposite order
- where: packages/history/src/history.ts:260 (serialize)
- scenario: Open and suspend journal A before it edits anything. Open journal B, add 1 to a value initially at 0, and suspend B. Resume A and add 10 to the value. Save while both journals are open. There are no root writes, so the interleaving pass declines and the snapshot saves A then B. The first undo lands at 10, a state the document never held, instead of returning to 1.
- evidence: read
- severity: medium
- fix: packages/history/src/saveOrder.ts, packages/history/src/journalSlot.ts
- size: function
- cause: write-order detection only recognizes interleaving with root writes
- confidence: sure

## A save folds a resumed journal into a keyed entry that its live commit seals
- where: packages/history/src/history.ts:259 (serialize)
- scenario: Open an empty journal and suspend it. Record a keyed edit on the root, resume the journal, and record an edit under the same key there. Saving with the journal active folds its edit into the root entry because the root's anchor is open and no root write followed the journal edit. A live commit seals the parent because the journal previously suspended, then pushes a separate entry. The two histories undo different amounts in one step.
- evidence: read
- severity: medium
- fix: packages/history/src/journalSlot.ts, packages/history/src/projectCommits.ts
- size: function
- cause: projected commit omits the seal performed by the journal slot on close
- confidence: sure

## A retained closed journal keeps its committed entry alive after history evicts it
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Keep a journal handle to read its closed state, commit a large edit, and push enough new edits to evict the committed entry under historyLimit. The closed handle's methods retain writes, which retains committedAs and both op halves even after the history releases them. Keeping closed handles pins their committed edit payloads regardless of the retention cap.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: function
- cause: closed handle holds the entry backreference used for live write ordering
- confidence: sure

## An empty suspended journal can pin every subsequent base edit indefinitely
- where: packages/history/src/history.ts:181 (_createHistoryInternal)
- scenario: Suspend a freshly opened journal, then keep editing the base history with a finite historyLimit. The undo stack evicts older entries, but the base write log holds each write and its entry until the suspended journal eventually closes. With no journal writes, the earlier root edits do not contribute to a journal cancel or to serialization. The history's retained edit payloads grow for as long as the journal is suspended.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: design
- cause: base log lifetime depends on open handles, with no cutoff for writes unrelated to any pending edit
- confidence: sure

## Serialization reads the clock even when it has no edit to timestamp
- where: packages/history/src/history.ts:259 (serialize)
- scenario: Use an injected clock that becomes unavailable after several successful edits, as exercised for push failures in history.coalesceWindow.test.ts. Saving the existing stacks with no journals open throws from the clock even though every entry already has a timestamp and there are no projected commits.
- evidence: read
- severity: low
- size: line
- cause: timestamp is sampled unconditionally before the empty-projection check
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
