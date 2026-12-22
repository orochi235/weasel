## Saving a supported infinite LOD threshold produces a file the loader refuses
- where: packages/core/src/core/scene/serialization.ts:75 (serializeNode)
- scenario: Save a node using the ladder from packages/svg/src/sceneNodeCoverage.test.ts, whose `none` rung starts at Infinity. The in-memory snapshot preserves it and lodFault explicitly allows it, but JSON.stringify writes null. Loading the parsed snapshot throws SnapshotShapeError instead of preserving the disabled rung.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/serializedTypes.ts, packages/core/src/core/scene/snapshotShape.ts
- size: design
- cause: nonfinite threshold has no wire representation
- confidence: sure

## Undoing a field edit can overwrite a replacement node
- where: packages/core/src/core/scene/staleReplay.ts:92 (stale)
- scenario: Record a pose change to a node, then remove it in an untracked edit and add a different node under its id in another untracked edit. Undo of the pose edit puts the original node's pose on the replacement because the id exists. Replay should skip edits to a different incarnation, as it does when undoing a recorded add.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts
- size: design
- cause: field edits use id presence alone
- confidence: sure

## Replacing a derive function leaves the node's old derived geometry cached
- where: packages/core/src/core/scene/specShape.ts:52 (registerSpecShape, place)
- scenario: Read a node's derived pose or path, then reconcile the same spec with a new derivePose or derivePath callback while keeping its authored pose and dependencies unchanged. The next read returns the old cached result. The resolver keys the memo on the authored pose and rechecks dependency values, while place only invalidates other nodes reached from this one. The new callback should run on the next read.
- evidence: read
- severity: medium
- size: line
- cause: own memo slots survive function replacement
- confidence: sure

## A scroll-capable view drops the adapter's existing child-frame transform
- where: packages/core/src/core/scene/scrollOffsets.ts:135 (viewPoseAdapter)
- scenario: Wrap a PoseAdapter whose childFrame adds a content inset, with a scene that has a scroll store and scroll composition. Even before any offset is set, composing a child now loses the inset because the replacement callback returns the raw frame. Scrolling should apply to the adapter's child frame, preserving its inset.
- evidence: read
- severity: medium
- size: function
- cause: childFrame is overwritten instead of composed
- confidence: sure

## A scrolled class adapter loses methods still promised by its return type
- where: packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)
- scenario: Pass a class implementing PoseAdapter that also exposes a prototype method such as getLayer, through the exported viewPoseAdapter with a scroll-capable scene. Type inference preserves that method in A, so calling it on the result typechecks, but the result is a plain object and throws. The return type should expose only what the wrapper preserves, or the wrapper should retain the adapter's methods.
- evidence: read
- severity: low
- size: design
- cause: wrapper claims to preserve input subtype
- confidence: sure

## A recorded layer rename can rename an unrelated replacement layer
- where: packages/core/src/core/scene/staleReplay.ts:78 (stale)
- scenario: Rename a user layer, then remove it and create a different empty user layer under the same id in untracked edits. Undo of the old rename sets the replacement's name to the old layer's original name, because the guard checks only that the id exists. The replacement should keep its own name.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/layerOps.ts
- size: design
- cause: layer replay has no incarnation check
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

<!-- done: 6 findings, files read: 13 -->
