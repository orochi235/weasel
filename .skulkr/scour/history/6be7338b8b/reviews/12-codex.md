## Cancelling an outer journal can temporarily leave two siblings active and lose the active slot
- where: packages/history/src/journal.ts:182 (cancelInside)
- scenario: Suspend edited child A, then open, edit, and suspend B on a different value. Resume A without editing and cancel the outer journal. B sorts first and is resumed directly while A still reports active. When B closes it clears the slot. An observer of B's close can now edit the outer history even though A is active, and if B's cancellation throws before close, the outer journal instead retains two active children.
- evidence: read
- severity: medium
- fix: packages/history/src/journalSlot.ts
- size: function
- cause: cancellation resumes children outside the active-slot guard
- confidence: sure

## A nested journal cancellation loses the baseline when one child edits on both sides of an outer edit
- where: packages/history/src/journal.ts:146 (createChildren)
- scenario: Start x at 0. A child writes x=1 and suspends, the outer journal writes x=2, and the resumed child writes x=3. Cancel the outer journal. The last child edit replaces its saved depth with 1, so cancellation first undoes the child to x=0, then inverts the outer write to x=1. The outer session is closed with its first edit still visible. There is only one child, so the documented caveat about interleaved siblings does not cover this sequence.
- evidence: read
- severity: medium
- size: design
- cause: one depth per child loses ordering across suspend and resume
- confidence: sure

## Failed redo can apply the inverse of a later journal edit to a value it never touched
- where: packages/history/src/entryOps.ts:72 (settleApart)
- scenario: Commit a journal containing a coalesced x edit, an unkeyed op that can throw before writing on redo, an unkeyed write y=1 from y=0, and a coalesced y edit from y=1 to y=3. Undo the session, then redo while the second op throws. Once the x forward op runs, settleApart replays the base inverse of the later coalesced y edit even though neither y entry ran. The shared y=1 write is filtered out, leaving y=1 instead of y=0 with the session still on redo.
- evidence: read
- severity: high
- fix: packages/history/src/walk.ts
- size: design
- cause: rollback replays the far half without the original entry boundaries
- confidence: sure

## A valid rebuild hook can lose replay-memory pairing after reload
- where: packages/history/src/restore.ts:187 (serialToEntry)
- scenario: Coalesce two batches of absolute edits to x and y, with separate keys and replay memory for each. Save, then restore with a hook that reconstructs the named edits and their memory from the serialized args but omits their recording-only keys. Undo skips x and remembers that skip. With two unkeyed ops the restored halves are neither aligned nor matchable by key, so the subsequent redo does not know x was skipped. The same undo and redo before serialization pass the memory between the two x ops.
- evidence: read
- severity: medium
- fix: packages/history/src/serialized.ts, packages/history/src/walk.ts
- size: design
- cause: wire form discards the keys that pair the replay halves
- confidence: sure

## A throwing replay-memory handoff leaves a completed edit on its old stack
- where: packages/history/src/walk.ts:109 (stepBack)
- scenario: Supply a replay memory whose pass callback can fail when its backing store is unavailable. Undo a coalesced absolute edit after that store goes away. The base inverse successfully writes the old value, then pass throws before walkTo moves the entry. Undo depth and the history version still describe the edit as applied, so even goto at the original depth cannot put it back. The redo path has the same ordering.
- evidence: read
- severity: medium
- size: function
- cause: fallible memory handoff sits between mutation and stack move
- confidence: sure

## A failed goto can return to the original depth with a different value and no notification
- where: packages/history/src/walk.ts:181 (reported)
- scenario: Start at depth two with a restored entry that skips a replay when its target is missing. On goto(0), undo the top entry successfully and let the next undo throw before writing. If the return redo takes a best-effort skip, walkTo still moves the top entry onto undo, reaching depth two while its effect remains undone. The engine emits no step because the depths match, despite the remaining mutation. A best-effort rebuilder may decide to skip the redo through RebuildContext.skipped.
- evidence: read
- severity: medium
- size: design
- cause: depth equality is used as a proxy for successful rollback
- confidence: sure

## An eviction callback can observe undo before the push that enabled it
- where: packages/history/src/recording.ts:45 (push)
- scenario: Use historyLimit=1 and a guarded onEvict callback that undoes the current entry. When B replaces A, B is already on undo when A's callback runs. Observers receive undo B inside the callback and then push B after it returns, although B ends on redo. Applying the reported steps to a copy leaves B applied, contrary to the live state.
- evidence: read
- severity: medium
- fix: packages/history/src/forks.ts
- size: design
- cause: eviction callbacks reenter a push before its step is published
- confidence: sure

## Clear silently changes the persisted floor of an empty history
- where: packages/history/src/history.ts:114 (clear)
- scenario: Use historyLimit=0, apply one edit, and serialize. Both stacks are empty but the snapshot carries the evicted entry's id as floor. Clear resets that floor to zero while its change check only sees entries and branches. A persistence subscriber receives no clear step and retains a different snapshot than serialize now produces.
- evidence: read
- severity: low
- fix: packages/history/src/forks.ts
- size: line
- cause: change detection ignores the floor
- confidence: sure

## Dropping a child's redo changes sibling cancellation order without changing the adapter
- where: packages/history/src/journal.ts:156 (createChildren)
- scenario: Child A writes x=1 and makes and undoes an unrelated edit, then suspends. Child B writes x=2 and suspends. Resume A just to discard its unrelated redo and suspend it again. Cancel the outer journal. Dropping redo was counted as A's latest adapter edit, so A cancels before B and writes x=0. B then writes x=1, leaving part of the session applied.
- evidence: read
- severity: medium
- size: line
- cause: every observed step counts as an adapter edit
- confidence: sure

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
packages/history/src/rollback.ts
packages/history/src/serialized.ts
packages/history/src/snapshotShape.ts
packages/history/src/stackTime.ts
packages/history/src/stackView.ts
packages/history/src/textOf.ts
packages/history/src/versionClock.ts
packages/history/src/walk.ts

<!-- done: 9 findings, files read: 19 -->
