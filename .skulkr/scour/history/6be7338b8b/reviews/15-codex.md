## An idle reorder can be undone even though it changed nothing
- where: packages/history/src/entryOps.ts:96 (applyAllOrNothing), packages/history/src/entryOps.ts:129 (recordedOps)
- scenario: Build a move with createMoveToIndexOp in packages/core/src/core/ops/reorder/index.ts that previously captured [a,b], then apply it in a batch when the order is already [b,a]. The move returns false but retains its captured order. If the next op throws, rollback inverts the idle move and leaves [a,b]. If the next op succeeds, the idle move is recorded by default and later undo likewise leaves [a,b]. Both paths should preserve the [b,a] order the batch started with.
- evidence: read
- severity: medium
- fix: packages/history/src/walk.ts
- size: design
- cause: completion and recording treat idle ops as applied mutations
- confidence: sure

## No-op elision can discard a successful occurrence of the same op
- where: packages/history/src/entryOps.ts:130 (recordedOps)
- scenario: Set the documented elideNoop flag on a createMoveToIndexOp and pass the same op twice in a batch. Its first occurrence moves the child and its second sees the desired order and returns false. The idle list contains the op reference, so both occurrences are filtered and the successful move cannot be undone.
- evidence: read
- severity: medium
- size: function
- cause: idle tracking keys by op identity instead of batch position
- confidence: sure

## Failed undo of a journal can overwrite an earlier edit it never reached
- where: packages/history/src/entryOps.ts:79 (settleApart)
- scenario: Commit a journal with a coalesced swap of x ending at 2, a shared unkeyed swap setting x to 3, a second shared unkeyed op, and a coalesced swap of y. Undo first reverts y, then the second unkeyed op throws without changing state. The repeated undefined keys select settleApart, which restores y but also replays the first coalesced x run and skips the unvisited shared x swap. The journal stays on the undo stack while x incorrectly becomes 2.
- evidence: read
- severity: medium
- fix: packages/history/src/walk.ts, packages/history/src/journal.ts
- size: design
- cause: flattened rollback replays unvisited coalesced runs
- confidence: sure

## Cancelling a journal can resurrect an outer edit already discarded
- where: packages/history/src/journal.ts:149 (createChildren), packages/history/src/journal.ts:182 (cancelInside)
- scenario: In an outer journal swap x from 0 to 1, then open a child, swap x from 1 to 2, and suspend it. In the outer journal undo the first swap and push a new swap from 0 to 3, which retires the first swap from redo. Cancelling the outer journal undoes 3 to 0 and then cancels the child, restoring x to 1. The outer journal then closes with x still 1 instead of the original 0.
- evidence: read
- severity: medium
- size: design
- cause: tracked depths cannot reconstruct discarded outer edits beneath a suspended child
- confidence: sure

## Evicting a deeply nested branch can throw after removing only part of it
- where: packages/history/src/forks.ts:77 (evict)
- scenario: In an unbounded branching history, start with a long undo line and repeatedly undo to the next shallower point and push an alternate edit. That produces a chain of branches whose depth grows with the number of edits. Drop the outermost kept branch once the chain exceeds the JavaScript call-stack depth. Recursive eviction throws after deleting some of the branch links, leaving deeper entries in the map without any reachable fork point.
- evidence: read
- severity: low
- size: function
- cause: recursive traversal of an unbounded branch tree
- confidence: sure

## Nested steps reach observers out of execution order
- where: packages/history/src/versionClock.ts:25 (bump)
- scenario: Register an observer that conditionally calls undo on a push, then a second observer that maintains a mirror by applying each step in order. Pushing a swap from 0 to 1 sends the second observer undo before push. Its mirror ends at 1 while history has returned to 0. The journal commit path explicitly lets parent listeners edit the parent in turn, so this can also happen when a journal closes.
- evidence: read
- severity: medium
- size: function
- cause: a nested emit overtakes delivery of the current step
- confidence: sure

## Restore can lose the pairing needed to pass replay memory
- where: packages/history/src/serialized.ts:218 (opToSerial)
- scenario: Coalesce two batches of absolute swaps on two independent fields. Give each field an op key and replay memory that remembers a skipped undo so the corresponding redo also skips. Store the field identifier in args and assign the coalesce key at the call site. A rebuilder that reconstructs the swaps and replay memory from the documented name, args, and state has no saved coalesce keys to restore. With two absent keys, walk rejects positional pairing and its fallback skips both unkeyed ops. After undo skips a busy field, redo can change it because the forward op never received the skip, whereas the same undo and redo before reload preserve the field.
- evidence: read
- severity: medium
- fix: packages/history/src/restore.ts, packages/history/src/walk.ts
- size: design
- cause: the snapshot omits coalesced op correspondence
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

<!-- done: 7 findings, files read: 19 -->
