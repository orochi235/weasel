## A behavior answering `[]` on release loses the selection the press cleared, with no undo step
- where: packages/editing/src/actions/insert/commit.ts:39 (commitInsert)
- scenario: something is selected; the user draws with an insert binding whose behavior's `onEnd` returns `[]` (claims the commit with nothing to apply, which `reduceBehaviorEnd` documents as a claim). `selectionOps` is skipped because `r.length === 0`, so `commitRunOps` gets an empty batch and returns true (applyBatch/applyOps of nothing is not refused). `onEnd` sees `committed === true`, so `restoreSelection` never runs. The selection the press cleared is gone, and no history entry exists to undo the clear. It should either put the selection back (treat an empty answer as no commit) or commit the selection clear as its own op.
- evidence: read (commitRunOps in packages/core/src/interactions/actions/runLifecycle.ts:91; applyBatch's return on an empty list inferred, not traced)
- severity: medium
- fix: packages/editing/src/actions/insert/commit.ts
- size: line
- cause: empty claim counted as a commit
- confidence: likely

## A throw in beginInsert after the selection clear leaves the selection cleared
- where: packages/editing/src/actions/insert/session.ts:102 (beginInsert)
- scenario: the selection is cleared at line 102 before `createSpanSnap`, `gestureReaders`, `snap.start` (which calls the `snap` dep's `begin`/`at`) and `moveGestureAdapter` run. Only the behaviors' `onStart` loop is wrapped in the try that calls `restoreSelection`. If the consumer's snap dep or the readers throw, the start fails, and the prior selection is lost with nothing to restore it and no undo entry. Clearing should happen after the fallible setup, or that setup should go inside the same try.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: try covers only onStart
- confidence: sure

## Files read
packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 2 findings, files read: 14 -->
