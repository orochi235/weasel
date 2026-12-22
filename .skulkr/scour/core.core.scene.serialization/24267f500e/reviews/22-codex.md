## Undoing a node edit overwrites a replacement under the same id
- where: packages/core/src/core/scene/staleReplay.ts:92 (stale)
- scenario: Record a pose change for A, then remove A and add a different mark with id A in an untracked edit. Undoing the pose change writes the old mark's pose onto the replacement because the replay check only sees that A exists. The entry should skip an edit of the departed incarnation.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/nodeLineage.ts
- size: design
- cause: field edits record no target incarnation
- confidence: sure

## Reconciling a derive function leaves its previous output cached
- where: packages/core/src/core/scene/specShape.ts:52 (registerSpecShape, place)
- scenario: Render a connector whose derivePath reads the poses of two endpoints, then reconcile its spec with a new derivePath that routes around an obstacle while keeping the stored pose, data and endpoints identical. The old path can still be returned because resolveDerivedPath reuses its record when those memo keys and dependency reads match. The next read should call the replacement function.
- evidence: read
- severity: medium
- size: line
- cause: invalidates dependents without dropping the changed node's own derivation memo
- confidence: sure

## The scroll adapter promises subclass methods it drops
- where: packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)
- scenario: Pass an instance of a PoseAdapter class that also exposes a prototype method for obtaining bounds. The generic return type lets a caller invoke the bounds method, but on a scroll-capable scene the returned object only contains own enumerable properties and the explicitly forwarded pose methods, so invoking bounds throws. The public return type should describe the methods the wrapper actually provides, or the wrapper should preserve the promised methods.
- evidence: read
- severity: low
- size: design
- cause: returns a plain wrapper typed as the original adapter subtype
- confidence: sure

## Enabling scrolling discards an adapter's existing child frame
- where: packages/core/src/core/scene/scrollOffsets.ts:135 (viewPoseAdapter)
- scenario: A typed PoseAdapter supplies childFrame to apply a container-local content inset. Wrap it for a scroll-capable scene before any offset is set. Composing a child now ignores the inset because scrolledFrames returns world unchanged for every unscrolled container and replaces the existing hook. Enabling scroll support should preserve the frame while the offset is absent.
- evidence: read
- severity: low
- size: function
- cause: replaces the existing childFrame hook
- confidence: sure

## Undoing a layer rename renames a replacement layer
- where: packages/core/src/core/scene/staleReplay.ts:79 (stale)
- scenario: Add a user layer with an explicit id, rename it, then remove the empty layer and create a new layer with the same id and a different name in an untracked edit. Undoing the rename writes the departed layer's original name onto the replacement. The replay should skip the rename of the removed layer.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/layerStack.ts
- size: design
- cause: layer replay matches ids without distinguishing replacements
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
