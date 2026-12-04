## A journal commit's parent entry gets `touchedIds` from its forward half only, where every other path takes the union of both halves
- where: packages/history/src/recording.ts:99 (record)
- scenario: the history has a coalesce window, and its ops share one key that does not name a node (e.g. every op keyed `'nudge'`, which `sameCoalesceKeys` matches as a multiset). Inside a journal, a batch moves nodes a and b, then a coalesced batch moves c and d. The journal's entry, built by `coalesceEntry`, has `touchedIds` {a,b,c,d}. `commit` hands the parent `forwardOps` (c, d) and `baseOps` (a, b), and `record` sets `touchedIds: touchedIdsOf(forwardOps)` = {c,d}. Undoing that parent entry resets a and b, but `HistoryEntry.touchedIds` leaves them out. A serialize/restore round trip of the same entry gives {a,b,c,d} (`serialToEntry` reads both halves), so the field changes across a reload. It should be the union of both halves, as `coalesceEntry` and `serialToEntry` compute it.
- evidence: read
- severity: low
- fix: packages/history/src/recording.ts
- size: line
- cause: one decision, the ids an entry touches, answered two ways
- confidence: sure

## `onSkip` fires for unwinding replays and a goto's walk back, which are not a step past the op
- where: packages/history/src/restore.ts:111 (placeholderOp)
- scenario: a best-effort restore leaves a placeholder in entry E. When a later op in the same undo throws, `applyAllOrNothing` unwinds by calling `applyUnwinding`, which runs the placeholder's inverse (the placeholder itself). The same happens when `goto` throws partway and `walkOrReturn` walks back over E. Each run calls `skip()` → `onSkip`, so a caller counting or surfacing skips sees E's op reported two or three times for one user action, including for a step that, per `goto`'s contract, left the history where it started. `RestoreOptions.onSkip` says it is "called each time an undo, redo or goto steps past a restored op it cannot apply". Rollback replays should not count, or the docs should say they do.
- evidence: read
- severity: low
- fix: packages/history/src/restore.ts, packages/history/src/entryOps.ts
- size: function
- cause: the placeholder reports on every apply, with no way to tell a rollback apply from a step
- confidence: likely

## A suspended child resumed by `Journal.cancel` bypasses its owner's journal slot, so a throw mid-cancel leaves it active while that slot thinks no journal is open
- where: packages/history/src/journal.ts:243 (cancel)
- scenario: an outer journal J has a suspended child C (so the slot on J's inner history has `active = null`). `J.cancel()` calls `RESUMERS.get(C)!()` directly, which sets C to active without going through `journalSlot.resume`, so the slot's `active` stays null. If `C.cancel()` then throws (an inverse op in C's `inner.goto(0)` throws, after the walk back), C stays active, but J's inner `refuse()` passes and `activeJournal()` returns null. J's inner history then takes `applyOps`/`undo` underneath a live child, which is exactly the state the slot exists to prevent. Resuming through the owner (`PARTS.get(C).owner.resumeJournal(C)`) would keep the slot in step.
- evidence: read
- severity: low
- size: line
- cause: resume done outside the slot that tracks the active journal
- confidence: likely

## Files read
packages/history/src/createSwapOp.ts
packages/history/src/entryOps.ts
packages/history/src/forks.ts
packages/history/src/history.ts
packages/history/src/historyTypes.ts
packages/history/src/index.ts
packages/history/src/journal.ts
packages/history/src/journalSlot.ts
packages/history/src/op.ts
packages/history/src/recording.ts
packages/history/src/restore.ts
packages/history/src/serialized.ts
packages/history/src/snapshotShape.ts
packages/history/src/stackTime.ts
packages/history/src/stackView.ts
packages/history/src/textOf.ts
packages/history/src/versionClock.ts
packages/history/src/walk.ts

<!-- done: 3 findings, files read: 18 -->
