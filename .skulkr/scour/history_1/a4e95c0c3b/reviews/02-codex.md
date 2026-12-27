## Saving two suspended journals can reverse the order of their edits
- where: packages/history/src/history.ts:261 (serialize)
- scenario: Open journal A, write a named swap from 0 to 1, suspend it, and open journal B. Write a named swap from 1 to 2, suspend B, resume A, and write a swap from 2 to 3. Serialize at 3. The save takes its fast path because every write belongs to a pending journal, and stacks all of A below B in opening order. The first undo of the restored snapshot changes 3 to 1 by undoing B, even though the last write was A's and should undo to 2. Redoing all the saved entries can end at 2 even though the document was saved at 3.
- evidence: read
- severity: high
- fix: packages/history/src/saveOrder.ts
- size: function
- cause: save ordering detects parent writes only
- confidence: sure

## Saving from a journal commit observer can record the committed edits twice
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Journal A writes a named edit and suspends. Journal B writes a second named edit and commits. A parent push observer synchronously saves while A remains suspended. The parent already holds B's commit, but B's writes have no committed entry association yet. The save keeps B's entry in its reconstructed prefix and adds B's logged write again above A. A later undo across the prefix repeats B's inverse.
- evidence: read
- severity: high
- fix: packages/history/src/recording.ts, packages/history/src/saveOrder.ts
- size: design
- cause: write ownership assigned after publishing
- confidence: sure

## Saving from a recordEntry observer can duplicate its edit
- where: packages/history/src/recording.ts:130 (recordRan)
- scenario: A journal writes and suspends. The host makes a named edit externally and calls recordEntry, with a push observer that saves synchronously. The undo stack already holds the host entry, but the log still holds an unnamed write for it. The save keeps the entry below the journal and records its write again above it. After reopening, undo can run the host inverse twice and in the wrong order.
- evidence: read
- severity: high
- fix: packages/history/src/saveOrder.ts
- size: function
- cause: log record named after publishing
- confidence: sure

## A throwing clock closes a journal without recording its applied edits
- where: packages/history/src/journal.ts:355 (commit)
- scenario: Use the supported injected clock and allow it to stamp a journal's edits, then have it throw on its next call. Commit closes the journal and clears its inner stacks before the parent recorder calls the clock. The document retains the edits, the parent has no entry for them, and both retry and cancel are refused.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts
- size: function
- cause: terminal cleanup precedes fallible recording
- confidence: sure

## A closed journal handle retains its evicted parent entry
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Keep a committed journal handle to read its closed state. Push until the parent evicts the commit under historyLimit. The handle retains its write scope, which retains the committed entry and both op halves, even after the shared log has been cleared. Repeating this with retained handles keeps the edits that the undo cap already evicted.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: design
- cause: closed handle retains write ownership
- confidence: sure

## Canceling a journal after clear can hide newer writes from save ordering
- where: packages/history/src/history.ts:236 (clear)
- scenario: Keep journal B suspended and empty. Journal A makes two separate edits, then the host clears history. Cancel A, which pops its two writes off the shared log. Resume B, write a named swap from 0 to 1, suspend it, and make a host swap from 1 to 2. The stale clear offset puts both new writes on the old side of the cutoff and filters out the host write. Saving projects B above the host entry. The first restored undo goes from 2 to 0 instead of 1.
- evidence: read
- severity: high
- fix: packages/history/src/saveOrder.ts, packages/history/src/writeLog.ts
- size: design
- cause: clear boundary stored as mutable log offset
- confidence: sure

## A journal commit observer misses inverses that its recorded entry includes
- where: packages/history/src/journal.ts:353 (commit)
- scenario: In an outer journal set x from 0 to 1. A child sets x from 1 to 2 and suspends. Undo the outer entry, setting x back to 0, then push an independent edit that sets y to 1. Resume and commit the child, then commit the outer journal. Its chronological forward half includes the undo of x from the log, but the identity filter uses only forward writes. A parent observer replaying the reported applied ops on a copy ends with x = 2 and y = 1 instead of x = 0 and y = 1.
- evidence: read
- severity: medium
- fix: packages/history/src/writeOrder.ts, packages/history/src/writeLog.ts
- size: function
- cause: forward-op membership omits logged inverses
- confidence: sure

## Interleaved saves can put newer timestamps before older ones
- where: packages/history/src/projectCommits.ts:52 (projectCommits)
- scenario: With a steadily increasing clock, write in a journal at t=2, suspend it, and push a host edit at t=3. Save at t=4. The restored line has the journal first stamped 4, then the host edit still stamped 3. From the tip, depthAt(3) returns the full depth because the host edit meets the cutoff, so goto(depthAt(3)) leaves the entry stamped 4 applied too. The timestamp ordering required by depthAt has been lost even though the clock never decreased.
- evidence: read
- severity: medium
- fix: packages/history/src/saveOrder.ts, packages/history/src/stackTime.ts
- size: design
- cause: projected writes stamped at save time
- confidence: sure

## A push can evict a reachable branch to make room for a branch it is about to strand
- where: packages/history/src/forks.ts:147 (retireRedo)
- scenario: Restore a history with limit 2, undo entries A, B, C, redo entry D, and kept futures E at C and F at A. Their ids are in letter order. This restored shape is allowed and the kept futures fit the cap. Push G from C. Retiring D briefly puts three entries in kept futures and evicts D as oldest. Trimming the undo stack then raises the floor past A and strands F. D and E both fork from C, which remains reachable, so the two would have fit after F left.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts, packages/history/src/history.ts
- size: function
- cause: branch cap applied before floor eviction
- confidence: sure

## A save can duplicate a committed journal even after its push has settled
- where: packages/history/src/history.ts:261 (serialize)
- scenario: Journal A adds 1 and suspends. Journal B adds 10 and commits, then the host saves at 11 with A still open. Even though B's scope now names the parent entry, the save reconstructs its prefix using B's original child entry identity and leaves the parent entry below A. It also saves B's write above A. Undoing all three saved entries reaches −10 instead of 0.
- evidence: read
- severity: high
- fix: packages/history/src/saveOrder.ts
- size: function
- cause: prefix reconstruction uses child entry identity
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
