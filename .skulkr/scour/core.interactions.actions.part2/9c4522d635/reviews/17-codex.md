## A follower cannot preview restoring a dragged node to its stored pose
- where: packages/core/src/interactions/actions/transformFinish.ts:160 (createTransformPreview)
- scenario: A drag previews a node at x=40 and a follower constrains it back to its original pose at x=0 by returning the stored pose object. The follower's finish op restores x=0, but the live preview stays at x=40 because the stored-pose identity check drops the follower's answer and leaves the drag's override in the map.
- evidence: read
- severity: medium
- size: function
- cause: a stored-pose answer is treated as no override even when an earlier preview already overrides the node
- confidence: sure

## A behavior that throws during startup is skipped during cleanup
- where: packages/core/src/interactions/actions/runLifecycle.ts:187 (runBehaviorStart)
- scenario: A custom drag behavior installs a listener in onStart and then throws while initializing a guide. Its onCancel and onSettled would release its resources, but neither runs for that behavior because it is recorded only after onStart returns. The failed start produces no handle to clean up later.
- evidence: read
- severity: medium
- size: line
- cause: cleanup registration follows the potentially throwing callback
- confidence: sure

## Resize and rotation skip stored poses on groups with child dependencies
- where: packages/core/src/interactions/actions/selectionSubtree.ts:80 (allShapeSources)
- scenario: Select a stored-pose group with dependsOn set to 'children' and no derivePose, like the group in packages/editing/src/actions/clone/clone.subtree.test.ts. Shape-source expansion returns no target for the group, so resize and rotation cannot act on it even though its pose defines the frame for its children.
- evidence: read
- severity: medium
- size: line
- cause: child dependencies alone are mistaken for a derived pose
- confidence: sure

## Moving a group under identity composition leaves its children behind
- where: packages/core/src/interactions/actions/selectionSubtree.ts:136 (translateTargets)
- scenario: A canvas using IDENTITY_POSE_COMPOSITION drags a selected group with a rectangle child. The move capture includes the group and child, but the target filter drops the child because its parent is also moving. Under this composition changing the group's pose leaves the child's absolute pose in place, so the rectangle stays put.
- evidence: read
- severity: medium
- size: line
- cause: the target filter assumes parent poses carry children for every composition
- confidence: sure

## An end-only drag remaps old trail samples with the release camera
- where: packages/core/src/interactions/actions/planeInput.ts:268 (planeHandle)
- scenario: Wrap an action that reads drag.points only on release, as in packages/routing/src/interactions/dispatcher/dragPoints.test.ts, and draw on a parallax layer while the camera pans. With no inner onMove, the wrapper never maps any samples until onEnd, so even the press sample uses the release map and can disagree with drag.start. The path shifts away from where it was drawn in the plane.
- evidence: read
- severity: medium
- size: function
- cause: trail conversion depends on the action supplying a move callback
- confidence: sure

## Resize constraints are typed as receiving full poses but get synthetic boxes
- where: packages/core/src/interactions/actions/resizeOptions.ts:15 (ResizeOptions)
- scenario: A host's pose extends Bounds with a required shape field, and its typed resize constraint reads that field from the proposal or ctx.origin. The options accept the constraint, but a multi-selection supplies a synthetic axis-aligned box with no shape field, so a constraint that dereferences the field throws.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/resizeOptions.ts, packages/editing/src/deps/resizePolicy.ts
- size: design
- cause: the public constraint type promises the stored pose subtype for a bounding-box operation
- confidence: sure

## Resolved insert overlays hide custom shape names from their public type
- where: packages/core/src/interactions/actions/resolveOverlays.ts:132 (resolveOverlays)
- scenario: A custom insert action emits an overlay with shape 'speech-bubble'. The resolver forwards that string, but its result claims KitInsertShape, so a consumer painter cannot typecheck a direct comparison with 'speech-bubble' even though that is the value it receives.
- evidence: read
- severity: low
- size: design
- cause: an open routing shape name is asserted to be a closed kit union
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

<!-- done: 7 findings, files read: 26 -->
