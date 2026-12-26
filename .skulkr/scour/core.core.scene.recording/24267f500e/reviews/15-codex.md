## Loading a snapshot exposes the old document after its view state is cleared
- where: packages/core/src/core/scene/scene.ts:287 (loadState)
- scenario: A canvas with a live pose preview subscribes to override changes and then loads a saved document. The clear notice runs synchronously before the document reset, so the listener reads the old nodes with their previews gone. A listener that starts a journal during this notice can also leave that journal open across the reset because the load guard already ran.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view cleanup runs outside the deferred load
- confidence: sure

## A failed replay can push new undo entries through a registered handler
- where: packages/core/src/core/scene/sceneRecording.ts:170 (replay)
- scenario: Register a move whose apply and revert call `scene.setPose`. Replay that move followed by a registered op that throws. The replay first runs the move's inverse through the engine. The applied log then walks both recorded directions after `engineDriven` has exited. Reinvoking the registered handlers there makes their pose writes ordinary edits, so the failed replay pushes undo entries and can discard the redo stack.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/sceneReplay.ts
- size: design
- cause: rollback reenters custom handlers outside engine mode
- confidence: sure

## A failed peer replay applies and reverts a registered operation twice
- where: packages/core/src/core/scene/sceneReplay.ts:40 (replayOps)
- scenario: Extend the registered `app:tag` example in `scene.replay.test.ts` so its handlers also publish tag-added and tag-removed notifications. Replay the tag followed by a registered op that throws. The unwind removes the tag, then the applied log reverses both directions and publishes another add and remove. Listeners see two rounds for one refused edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/appliedLog.ts
- size: design
- cause: both rollback paths own the registered operation
- confidence: sure

## Invalidating render order retains deleted nodes until another render-order read
- where: packages/core/src/core/scene/renderOrder.ts:47 (invalidate)
- scenario: A headless scene reads `renderOrderNodes()` for a large imported document, then replaces it with an empty snapshot and keeps the scene open for later work. The cache still holds the old node array and its payloads until a render-order method is called again. The deleted document should be collectible once callers release it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: invalidation delays dropping cached node references
- confidence: sure

## Initial construction can mint an ID reserved by a later initial node
- where: packages/core/src/core/scene/scene.ts:213 (buildScene)
- scenario: Use a sequential `generateId` as in `scene.nodes.test.ts`, returning `g0` first, with an `initial` array containing a new mark without an ID followed by an imported mark with ID `g0`. The new mark takes `g0`, and construction then throws on the imported mark. The generated mark should skip the explicitly supplied ID.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts
- size: function
- cause: the allocator only checks IDs inserted so far
- confidence: sure

## Closing a scene journal through its external parent leaves scene subscribers stale
- where: packages/core/src/core/scene/sceneJournals.ts:148 (createSceneJournals)
- scenario: Make an undoable scene edit, install an empty external mode journal through the accessor, then open an empty child through `scene.history.beginJournal`. A scene subscriber now sees undo disabled. Cancel the external parent directly, as in `scene.journal.test.ts`. The child's watcher removes it and `scene.canUndo()` becomes true, but neither empty journal wrote to the scene and the watcher sends no scene notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw journal closure updates tracking silently
- confidence: sure

## An adapter-only edit that changes selection can leave other sessions unaware of its undo entry
- where: packages/core/src/core/scene/sceneRecording.ts:109 (createSceneRecording)
- scenario: Apply an adapter op on the scene that updates external state and selects a node through `scene.setSelection`, with its inverse restoring both. The engine adds the first undo entry, but the selection change has already advanced the notifier version, so the stack-change fallback does not run. An editing session over the scene filters out the sole selection notice through `getContentVersion()` and never hears that shared undo is now available.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneChanges.ts
- size: function
- cause: the stack-change check counts selection notices as content notices
- confidence: sure

## Removal reports can resolve a path effect with the wrong painter
- where: packages/core/src/core/scene/scene.ts:48 (removalView)
- scenario: Register a custom source-node silhouette on the scene and derive a path effect from that source. With an `onPoseWrite` listener, remove the effect before its bounds have been evaluated. The removal report resolves its effective pose through a new source object. The effect calls `nodeShapesOf(dep.scene)` with that object, which lacks the scene's registered painter. The reported removal pose can contain fallback bounds instead of the bounds from the custom silhouette.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts
- size: function
- cause: the removal view loses document identity when resolving dependencies
- confidence: sure

## Files read

packages/core/src/core/scene/registeredOp.ts
packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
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
