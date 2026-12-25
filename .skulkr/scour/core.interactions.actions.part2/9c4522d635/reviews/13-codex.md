## A behavior whose startup throws never receives cleanup
- where: packages/core/src/interactions/actions/runLifecycle.ts:178 (runBehaviorStart)
- scenario: A move behavior installs its listener in onStart, then a subsequent initialization step throws. This behavior never enters started, so neither its onCancel nor its onSettled runs, leaving the listener installed with no gesture handle to clean it up.
- evidence: read
- severity: medium
- size: line
- cause: cleanup registration follows fallible initialization
- confidence: sure

## A parallax pencil stroke shifts its earlier samples when the camera moves
- where: packages/core/src/interactions/actions/planeInput.ts:256 (trailCarrier)
- scenario: Draw with the pencil on a parallax layer, pan the camera during the drag, then add another point or release. The dispatcher spreads the trail into a fresh array in gestureFacts.ts on each invocation. The wrapper treats each array as a new trail and remaps its entire history through the current camera map, moving the points already drawn instead of preserving where they landed.
- evidence: read
- severity: medium
- size: function
- cause: cache keyed by dispatcher snapshot identity
- confidence: sure

## Moving a container with absolute poses leaves its children behind
- where: packages/core/src/interactions/actions/selectionSubtree.ts:135 (translateTargets)
- scenario: In a scene configured with IDENTITY_POSE_COMPOSITION, drag a container with a child mark. The parent is returned as the child's frame and translateTargets excludes the child, even though the identity strategy does not carry it. The mark stays in place when the container moves.
- evidence: read
- severity: medium
- size: line
- cause: frame filtering ignores identity composition
- confidence: sure

## Transient transform claims a commit for an empty batch
- where: packages/core/src/interactions/actions/runLifecycle.ts:104 (commitRunOps)
- scenario: A transient resize constraint returns [] from onEnd to claim the gesture while emitting no writes. finishBatch preserves the empty list, the untracked loop does nothing, and the resize reports onRunEnd(true) even though the document never changed.
- evidence: read
- severity: medium
- size: line
- cause: empty batch treated as a successful write
- confidence: sure

## A follower that restores a dragged node to its original pose cannot preview that restoration
- where: packages/core/src/interactions/actions/transformFinish.ts:160 (createTransformPreview)
- scenario: A transform follower pins one node of a dragged selection by previewing its stored pose and appending a restore-to-original-pose op in finish. The preview ignores that pose because it equals the scene node's pose, leaving the drag's moved override active. The node jumps back on release.
- evidence: read
- severity: medium
- size: line
- cause: stored-pose shortcut also suppresses overrides of the active frame
- confidence: sure

## Files read

packages/core/src/interactions/actions/moveOptions.ts
packages/core/src/interactions/actions/notices.ts
packages/core/src/interactions/actions/operands.ts
packages/core/src/interactions/actions/pathCommands/pathNodes.ts
packages/core/src/interactions/actions/pathGestureTags.ts
packages/core/src/interactions/actions/pbt.fixture.ts
packages/core/src/interactions/actions/pbtScene.fixture.ts
packages/core/src/interactions/actions/planeInput.ts
packages/core/src/interactions/actions/pointerState.ts
packages/core/src/interactions/actions/poseDescriptorDep.ts
packages/core/src/interactions/actions/poseFrame.ts
packages/core/src/interactions/actions/regionSelectDeps.ts
packages/core/src/interactions/actions/resizeOptions.ts
packages/core/src/interactions/actions/resolveOverlays.ts
packages/core/src/interactions/actions/resolvePreviews.ts
packages/core/src/interactions/actions/rotateOptions.ts
packages/core/src/interactions/actions/runLifecycle.ts
packages/core/src/interactions/actions/selectionSubtree.ts
packages/core/src/interactions/actions/settleWithinRounding.ts
packages/core/src/interactions/actions/snapDep.ts
packages/core/src/interactions/actions/spatialReference.ts
packages/core/src/interactions/actions/testUtils.ts
packages/core/src/interactions/actions/transform-again/memory.ts
packages/core/src/interactions/actions/transformFinish.ts
packages/core/src/interactions/actions/useActionSet.ts
packages/core/src/interactions/actions/useNotices.ts

<!-- done: 5 findings, files read: 26 -->
