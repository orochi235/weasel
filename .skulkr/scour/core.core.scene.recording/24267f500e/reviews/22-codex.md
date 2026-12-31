## Passing the default composition explicitly disables validation of version 3 poses
- where: packages/core/src/core/scene/rigidFoldable.ts:18 (foldable)
- scenario: Load a version 3 save with a rectangular group and a nested mark whose pose uses a custom non-rectangular shape. A host switching to the default fold can pass RIGID_POSE_COMPOSITION explicitly, which bypasses this check, so the load succeeds and folding the mark produces invalid coordinates. Omitting the option selects the very same fold and correctly refuses the load.
- evidence: read
- severity: medium
- size: line
- cause: truthiness check on the option instead of identifying the effective composition
- confidence: sure

## A refused replay can restore a removed child twice in its parent's order
- where: packages/core/src/core/scene/replayPreimage.ts:71 (liveRemoval)
- scenario: A peer removes two root nodes A and B in one removeMany call. On the receiver, A is a group that now contains B. The receiver accepts the removal because both IDs are taken. If a later op refuses, the preimage restores A with B already in its copied children, then attaches B again because the sender listed B as detached and the preimage preserved that list. B should appear exactly once.
- evidence: read
- severity: medium
- size: function
- cause: detached roots copied from the sender rather than derived from the receiver's removed subtree
- confidence: sure

## Replay rolls back registered and adapter ops in the wrong relative order
- where: packages/core/src/core/scene/sceneReplay.ts:45 (replayOps)
- scenario: Replay an adapter op that sets a shared model value from 0 to 1, then a scene-registered op that sets it from 1 to 2, then an op that refuses without writing. The adapter inverse runs first and sets 0. The applied log then runs the registered inverse and sets 1. A refused replay should leave 0.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneReplay.ts, packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/appliedLog.ts
- size: design
- cause: independent rollback lists lose the order between op kinds
- confidence: sure

## A history observer's edit during a bare registered op has no undo entry
- where: packages/core/src/core/scene/sceneRecording.ts:253 (createSceneRecording)
- scenario: Register an application op, subscribe to scene.history, and have that subscriber make a one-time scene.setPose when a bare scene.recordOp pushes the op. This push bypasses the listener gate. The callback runs while the recorder still treats scene writes as part of the registered handler, so the pose changes without an entry or a corresponding revert in the application op. The callback's edit should be separately undoable.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/recorder.ts
- size: function
- cause: bare registered pushes deliver history notices while their handler's recording scope is still open
- confidence: sure

## A subscriber's edit after a failed replay runs with history recording disabled
- where: packages/core/src/core/scene/sceneRecording.ts:221 (engineStep)
- scenario: A peer replay changes a node, then refuses a later op. The applied log reverts the change and calls notify. The muted notifier emits that pending notice on the throw while the recorder is still in engine mode. A one-time scene.subscribe callback that sets another node's pose writes it without an undo entry. It should run after engine mode has closed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/recorder.ts
- size: function
- cause: the notifier's failure flush runs inside the engine-mode bracket
- confidence: sure

## Scene journal handles drop the nested-journal subscription
- where: packages/core/src/core/scene/sceneJournals.ts:76 (wrapJournal)
- scenario: Open a journal through scene.history, subscribe through journal.observeJournal?.(listener), then open a child with journal.beginJournal. The wrapped journal omits this event even though the underlying journal emits it and the Journal API provides it. A component watching a specific journal cannot hear its active child change through the returned handle.
- evidence: read
- severity: low
- size: line
- cause: the wrapper omits the underlying journal's observer
- confidence: sure

## A refused replay of an add's inverse restores the sender's node
- where: packages/core/src/core/scene/replayPreimage.ts:100 (createReplayPreimage)
- scenario: Add a mark on one scene and sync it to a receiver. Edit its data and pose on the receiver. Replay the sender's undo of the add followed by an op that refuses. The inverse deletes the receiver's mark, but rollback rebuilds it from the original add payload, losing the receiver's edits. The mark should come back with the pose, data, and tree placement it held before replay.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/replayPreimage.ts, packages/core/src/core/scene/sceneEdits.ts
- size: function
- cause: no live preimage for a backward kit:add
- confidence: sure

## A listener's follow-up push can reach other observers before the undo that triggered it
- where: packages/core/src/core/scene/sceneRecording.ts:105 (createListenerGate)
- scenario: Subscribe two history observers in order. When the first hears an undo, have it make a one-time scene edit. The gate is already at depth zero while draining the undo, so the resulting push is delivered immediately to the second observer before that observer's queued undo. Observers applying the step stream to peers should receive the undo before the push.
- evidence: read
- severity: medium
- size: function
- cause: the gate allows immediate delivery while draining queued notices
- confidence: sure

## Files read

packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/replayPreimage.ts
packages/core/src/core/scene/rigidFoldable.ts
packages/core/src/core/scene/sameValue.ts
packages/core/src/core/scene/scene.ts
packages/core/src/core/scene/sceneChanges.ts
packages/core/src/core/scene/sceneEdits.ts
packages/core/src/core/scene/sceneJournals.ts
packages/core/src/core/scene/sceneMutators.ts
packages/core/src/core/scene/scenePoseAdapter.ts
packages/core/src/core/scene/sceneRecording.ts
packages/core/src/core/scene/sceneRegistry.ts
packages/core/src/core/scene/sceneReplay.ts

<!-- done: 8 findings, files read: 14 -->
