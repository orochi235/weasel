## A behavior that throws during startup skips its own cleanup
- where: packages/core/src/interactions/actions/runLifecycle.ts:187 (runBehaviorStart)
- scenario: A custom move behavior acquires a subscription in onStart and then throws while initializing a second resource. The earlier behaviors receive onCancel and onSettled, but the throwing behavior receives neither and its subscription survives the failed drag.
- evidence: read
- severity: medium
- size: line
- cause: cleanup enrollment occurs after startup succeeds
- confidence: sure

## A transient transform reports success for an empty batch
- where: packages/core/src/interactions/actions/runLifecycle.ts:102 (commitRunOps)
- scenario: A transform follower suppresses all writes by returning an empty batch for a transient drag. The untracked loop applies no ops, but commitRunOps returns true, so the lifecycle can report a committed edit where no document write occurred.
- evidence: read
- severity: medium
- size: line
- cause: empty finished batch passes the commit guard
- confidence: sure

## A follower cannot preview putting a dragged node back at its starting pose
- where: packages/core/src/interactions/actions/transformFinish.ts:160 (createTransformPreview)
- scenario: A transform follower enforces a fixed location by returning the selected node's stored pose in preview and appending a pose op restoring it in finish. The preview drops that answer even when the drag has already supplied a different pose for that same id. The node moves under the pointer and jumps back at release.
- evidence: read
- severity: medium
- size: line
- cause: committed-pose filtering ignores an existing drag override
- confidence: sure

## A closed transform preview still answers with follower data
- where: packages/core/src/interactions/actions/transformFinish.ts:179 (createTransformPreview)
- scenario: A follower previews changed data for a node, and closeRun clears the drag's preview map in place. A reader holding the closing handle can still ask for that id's preview data and receive the pre-close data. previewIds and previewAdds already treat the cleared map as closed.
- evidence: read
- severity: low
- size: line
- cause: data accessor bypasses the empty-frame guard
- confidence: sure

## Resolved insert overlays expose custom shape names as built-in shapes
- where: packages/core/src/interactions/actions/resolveOverlays.ts:142 (resolveOverlays)
- scenario: An insertion action publishes a custom shape such as 'stamp', with a positive drag rectangle. The resolved overlay returns 'stamp' while promising KitInsertShape. A renderer can typecheck a lookup in a complete Record<KitInsertShape, Painter> and get undefined for this overlay.
- evidence: read
- severity: medium
- size: design
- cause: open shape name cast to a closed union
- confidence: sure

## Replacing the operands source can leave action status stale
- where: packages/core/src/interactions/actions/useActionSet.ts:73 (useStandardDeps)
- scenario: A host switches its explicit operands from an empty list to a fixed list containing an editable node, with the same scene, history, and UI selection. Invoking an action reads the new operands through the ref, while subscribed chrome can keep its previous disabled state because the replacement sends no registry change.
- evidence: read
- severity: medium
- size: line
- cause: change notification tracks selection but omits operands
- confidence: sure

## An empty derived container is omitted from shape transforms despite using its authored pose
- where: packages/core/src/interactions/actions/selectionSubtree.ts:80 (allShapeSources)
- scenario: Select a container with a children-based pose derivation after removing its last child. The scene falls back to its authored pose because there is nothing to derive from, but the transform target expansion returns no ids. A resize or rotation of the container cannot write the visible pose.
- evidence: read
- severity: low
- size: line
- cause: empty children-based derivations are treated as having no writable pose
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

<!-- done: 7 findings, files read: 26 -->
