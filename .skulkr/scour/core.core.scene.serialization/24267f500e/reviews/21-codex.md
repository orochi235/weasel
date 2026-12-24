## Undo applies a node edit to a replacement under the same id
- where: packages/core/src/core/scene/staleReplay.ts:92 (createStaleReplay)
- scenario: Record a data update on A, then remove A and insert a fresh node with id A in an untracked edit. Undo writes the old A's data into the replacement because the id still exists. The replay should skip the edit when the current incarnation differs from the one it addressed. The move and layer-assignment branches have the same gap.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/opMemory.ts
- size: design
- cause: Node edit replay checks membership without tracking target incarnation.
- confidence: sure

## The view adapter drops an existing child-frame transform
- where: packages/core/src/core/scene/scrollOffsets.ts:135 (viewPoseAdapter)
- scenario: Wrap a typed PoseAdapter whose childFrame applies a content inset, using a normal scene that supports scrolling. Even with an empty scroll store the wrapper returns the unmodified world pose for each child frame, erasing the inset. The inset should still apply, with scroll added when present.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scrollOffsets.ts
- size: function
- cause: The scroll childFrame replaces the adapter's existing hook.
- confidence: sure

## The view adapter loses prototype methods promised by its return type
- where: packages/core/src/core/scene/scrollOffsets.ts:130 (viewPoseAdapter)
- scenario: Pass a class implementing PoseAdapter with an additional prototype method such as getBounds. The generic return type permits calling wrapped.getBounds(), but at runtime that call throws because the wrapper only copies own properties and forwards the built-in methods. The API should preserve the additional members it promises or return the narrower PoseAdapter type.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scrollOffsets.ts
- size: design
- cause: The generic subtype return overstates what the wrapper preserves.
- confidence: sure

## Replacing a derive-pose function leaves its cached output active
- where: packages/core/src/core/scene/specShape.ts:51 (registerSpecShape)
- scenario: Read a node's derived pose, then use reconcileSpecs to swap only derivePose for a function that places it elsewhere. With the same stored pose and unchanged dependencies the next derived-pose read returns the old result. invalidateDependents drops memos for downstream nodes and hugging ancestors, while the edited node's own pose memo remains keyed on the unchanged stored pose and dependencies.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/specShape.ts
- size: line
- cause: A function swap leaves the target's pose-keyed memo intact.
- confidence: sure

## The exported snapshot guard accepts objects missing the layer stack
- where: packages/core/src/core/scene/serialization.ts:30 (isSerializedScene)
- scenario: A caller parsing a truncated import with version 3 and nodes [] uses isSerializedScene before calling loadScene. The guard returns true and narrows the result to SavedScene, but loadScene throws SnapshotShapeError because systemLayers is missing. The guard promises a snapshot specsFromSerialized reads and should reject the missing layer stack, along with other shapes that the shared shape check refuses.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/serialization.ts
- size: function
- cause: The type guard checks only version and the presence of a nodes array.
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

<!-- done: 5 findings, files read: 13 -->
