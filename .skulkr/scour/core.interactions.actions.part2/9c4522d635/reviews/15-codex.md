## Transient run reports a commit for an empty batch
- where: packages/core/src/interactions/actions/runLifecycle.ts:102 (commitRunOps)
- scenario: A move behavior claims release with an empty op array under transient mode. The loop applies nothing and the function returns true, so the lifecycle reports a document edit even though none landed.
- evidence: read
- severity: medium
- size: line
- cause: empty batch treated as successful
- confidence: sure

## A behavior that fails during start misses its cleanup callbacks
- where: packages/core/src/interactions/actions/runLifecycle.ts:188 (runBehaviorStart)
- scenario: A custom behavior installs a listener in onStart and then throws during setup. Only behaviors whose onStart returned are canceled and settled, leaving the failing behavior's listener attached with no handle to close it.
- evidence: read
- severity: medium
- size: line
- cause: cleanup registration after setup
- confidence: sure

## Releasing a parallax pencil stroke remaps its entire trail at the final camera position
- where: packages/core/src/interactions/actions/planeInput.ts:256 (trailCarrier)
- scenario: Draw a pencil stroke on a parallax layer and pan the camera while the stroke is held. Its earlier samples stay fixed in the preview during moves, but endingCtx supplies a shallow copy of the trail on release. The identity check discards all the mapped samples and projects every old sample through the release camera, shifting the early portion of the committed stroke away from its preview.
- evidence: read
- severity: medium
- size: function
- cause: trail cache keyed on array identity across a shallow copy
- confidence: sure

## Translating an absolute-pose container skips descendants that need their own writes
- where: packages/core/src/interactions/actions/selectionSubtree.ts:130 (translateTargets)
- scenario: Select a container with child marks in a scene using IDENTITY_POSE_COMPOSITION. The target filter drops the children because their ancestor defines a frame, but the identity composition leaves each child's world pose unchanged when the ancestor moves. All independently stored descendants should receive the translation.
- evidence: read
- severity: medium
- size: line
- cause: structural frame treated as a composing frame
- confidence: sure

## A follower restoring a dragged node's original pose leaves the drag pose in preview
- where: packages/core/src/interactions/actions/transformFinish.ts:160 (createTransformPreview)
- scenario: A transform follower keeps one node in a multi-node drag at its original pose, returning the scene's stored pose in preview and overriding that node's move in finish. The preview drops the follower's answer and displays the frame's moved pose until release.
- evidence: read
- severity: medium
- size: line
- cause: original-pose optimization ignores a competing frame override
- confidence: sure

## Replacing the scene or history can leave action chrome in its previous state
- where: packages/core/src/interactions/actions/useActionSet.ts:71 (useStandardDeps)
- scenario: A host switches from a scene with undo history to a fresh scene and supplies the matching history dep. With the selection reference unchanged, the effects only resubscribe. The stable dep sources read the new objects at invocation, but the registry does not notify consumers to recompute enabled state until a subsequent event. An Undo button can keep showing the old history's enabled state.
- evidence: read
- severity: medium
- size: line
- cause: dep replacement does not invalidate registry subscribers
- confidence: likely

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

<!-- done: 6 findings, files read: 26 -->
