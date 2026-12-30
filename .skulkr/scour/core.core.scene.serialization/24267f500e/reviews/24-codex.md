## An edit started by a removal subscriber can inherit the removed node's view state
- where: packages/core/src/core/scene/sessionHost.ts:101 (createSessionHost, forgetGone)
- scenario: Scroll a container and subscribe to the scene. In the subscriber, after a standalone removal makes that id absent, add a fresh container under the id. The notifier delivers the removal notice before its settled callbacks, so the new edit can add the replacement before forgetGone runs. The replacement starts with the departed container's scroll and previews. This is two edits with an observable absence between them. Preserving view state across a replacement within one edit still applies.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/notifier.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: cleanup tests membership after subscriber edits
- confidence: sure

## A failed redo consumes the marker that should keep its retry from replaying a skipped op
- where: packages/core/src/core/scene/staleReplay.ts:115 (createStaleReplay, skips)
- scenario: Record one batch with a pose write to A followed by a registered op whose apply can throw. Remove A in an untracked edit and undo the batch. The registered op reverts and the pose undo skips. Add a fresh A untracked, then redo with the registered op set to throw. The pose redo skips and clears its marker before the later throw. The history leaves the entry on the redo stack and only rolls back ops that ran. When the registered op succeeds on retry, the pose write now runs on the fresh A, although its undo never ran.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts, packages/core/src/core/scene/appliedLog.ts
- size: design
- cause: skip markers mutate outside replay rollback
- confidence: sure

## A scene can save a layer stack its loader refuses
- where: packages/core/src/core/scene/serialization.ts:116 (serializeScene)
- scenario: Load a version 3 snapshot with a single user layer, then remove that layer using `scene.removeLayer`. The original snapshot loads and the removal succeeds. `scene.toJSON()` emits an empty layer array, even though both `loadScene` and `loadState` refuse it during construction. The last-layer rule should agree across editing, saving, and loading.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/core/scene/layerStack.ts, packages/core/src/core/scene/layerOps.ts
- size: design
- cause: layer edits and scene construction enforce different minimums
- confidence: sure

## Files read

packages/core/src/core/scene/sceneSelection.ts
packages/core/src/core/scene/sceneState.ts
packages/core/src/core/scene/sceneTouches.ts
packages/core/src/core/scene/scrollOffsets.ts
packages/core/src/core/scene/serialization.ts
packages/core/src/core/scene/serializedTypes.ts
packages/core/src/core/scene/sessionHost.ts
packages/core/src/core/scene/snapshotShape.ts
packages/core/src/core/scene/snapshotShapeError.ts
packages/core/src/core/scene/specShape.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 3 findings, files read: 13 -->
