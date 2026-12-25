## A behavior that throws during start skips its own teardown
- where: packages/core/src/interactions/actions/runLifecycle.ts:188 (runBehaviorStart)
- scenario: A custom move behavior subscribes to a host store in onStart and then calls a host initializer that throws. Its onCancel and onSettled never run, so the subscription remains active after the failed drag. The failing behavior needs teardown alongside the earlier behaviors.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/runLifecycle.ts
- size: line
- cause: cleanup enrollment happens after the start callback
- confidence: sure

## Moving a group in an absolute-pose scene leaves its descendants behind
- where: packages/core/src/interactions/actions/selectionSubtree.ts:134 (translateTargets)
- scenario: A host uses IDENTITY_POSE_COMPOSITION and selects a plain group containing a mark. The move and duplicate offset paths rely on translateTargets, which filters out the mark because its parent is moving. Identity composition leaves the mark at its original world pose when the group pose changes. Every descendant needs its own translation in this composition.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/selectionSubtree.ts
- size: line
- cause: structural parentage is treated as pose inheritance under identity composition
- confidence: sure

## An empty behavior batch can report a committed transform
- where: packages/core/src/interactions/actions/runLifecycle.ts:102 (commitRunOps)
- scenario: A move behavior claims release with onEnd returning [], as exercised by move.lifecycle.test.ts. With transient enabled, commitRunOps runs no operations and returns true. A host with applyOps also receives an empty batch and success is reported. The lifecycle should report false when the behavior leaves nothing to write.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/runLifecycle.ts
- size: line
- cause: only null is checked after finishing the batch
- confidence: sure

## A parallax pencil stroke shifts its earlier samples when the camera moves
- where: packages/core/src/interactions/actions/planeInput.ts:256 (trailCarrier)
- scenario: Draw a pencil stroke on a parallax layer while the camera pans. The dispatcher snapshots drag.points into a fresh array each frame, so trailCarrier discards the points already converted and projects every historic sample through the latest camera map. Previously drawn segments slide in the plane, including on release, though the plane coordinates captured for those samples should stay fixed.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/planeInput.ts
- size: function
- cause: append detection assumes dispatcher snapshots preserve array identity
- confidence: sure

## A follower cannot preview restoring the transformed node's original pose
- where: packages/core/src/interactions/actions/transformFinish.ts:160 (createTransformPreview)
- scenario: A host's transform follower constrains a dragged node to stay in its original position and returns the exact scene node pose when the drag crosses a boundary. The follower's finish appends the corresponding pose op after the move. The preview skips that follower pose and continues showing the moved node, which jumps back on release.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/transformFinish.ts
- size: line
- cause: the stored-pose shortcut also applies to ids with an explicit transform pose
- confidence: sure

## Custom insertion kinds escape the declared resolved overlay type
- where: packages/core/src/interactions/actions/resolveOverlays.ts:142 (resolveOverlays)
- scenario: A custom insert action publishes a preview with shape 'callout'. The resolver produces a valid box preview but types its shape as KitInsertShape. A custom renderer can typecheck a complete lookup of kit shape painters and then call an undefined painter for 'callout'. The resolved type needs to expose the custom string it returns.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/resolveOverlays.ts
- size: design
- cause: assertion narrows an open extension field
- confidence: sure

## Standard dep subscribers miss a replacement operand provider
- where: packages/core/src/interactions/actions/useActionSet.ts:73 (useStandardDeps)
- scenario: A React host switches the operands prop from the ordinary selection to a fixed operand list while the selection, scene and history stay the same. Invocation reads the new provider via depsRef, but subscribed action chrome receives no registry notification and can continue displaying the old enabled state.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/useActionSet.ts
- size: function
- cause: live-source replacement is missing from registry invalidation
- confidence: likely

## A proposed preview subtree can throw when its outer parent disappears
- where: packages/core/src/interactions/actions/resolvePreviews.ts:102 (resolvePreviews)
- scenario: A host previews adding a container to an existing container and a mark to the proposed container. The existing container is deleted while the gesture is in flight. proposedTree drops the outer proposal but retains its child because the parent id was in the proposal list. resolvePreviews builds the child as a root and the pose fold follows its missing parent, passing undefined to effectivePose. Both orphaned proposals should disappear from the preview.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/proposedNodes.ts, packages/core/src/interactions/actions/resolvePreviews.ts
- size: function
- cause: proposed parent validation checks raw ids rather than accepted ancestry
- confidence: sure

## A stored group with a child dependency loses its resize and rotate targets
- where: packages/core/src/interactions/actions/selectionSubtree.ts:80 (allShapeSources)
- scenario: A host builds a group with dependsOn set to 'children' for its derived path but keeps a stored pose, without derivePose. Resizing or rotating that group produces no target. The source expansion correctly finds no derived pose dependencies, then drops the group solely because dependsOn names its children. Its stored pose is writable and should be the target.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/selectionSubtree.ts
- size: line
- cause: the empty-envelope check ignores whether the pose is derived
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

<!-- done: 9 findings, files read: 26 -->
