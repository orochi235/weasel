## Removing a container leaves independently previewed descendants visible
- where: packages/core/src/interactions/actions/resolvePreviews.ts:145 (resolvePreviews)
- scenario: One handle previews a child and another declares its parent removed. The parent is excluded from the preview ids, so the child qualifies as a root and still paints. Removing a container should suppress the entire subtree, including descendants previewed by another handle.
- evidence: read
- severity: medium
- size: function
- cause: removal checked against the current id only
- confidence: sure

## A behavior that throws after acquiring resources misses its cleanup callbacks
- where: packages/core/src/interactions/actions/runLifecycle.ts:188 (runBehaviorStart)
- scenario: A custom transform behavior installs a listener in onStart, then calls application code that throws. The behavior has yet to enter the started list, so its onCancel and onSettled never run and its listener stays installed after the failed gesture.
- evidence: read
- severity: medium
- size: line
- cause: cleanup is registered after the fallible callback
- confidence: sure

## Release-only parallax drags remap earlier samples with the final camera
- where: packages/core/src/interactions/actions/planeInput.ts:268 (planeHandle)
- scenario: A custom freehand action consumes the accumulated trail only in onEnd, a handle shape the dispatcher explicitly supports. Draw on a parallax layer and pan the camera between samples. The wrapper only maps the press and release because there is no inner onMove, so it converts every intervening sample using the release camera. Those samples should stay at the plane points that were under the pointer when drawn.
- evidence: read
- severity: medium
- size: function
- cause: trail conversion depends on an optional preview callback
- confidence: sure

## Later transform followers still see the pose of a removed node
- where: packages/core/src/interactions/actions/transformFinish.ts:133 (previewFollowers)
- scenario: During a move, one follower changes a node's pose and the next removes it. A third follower lays out nodes using the poses in its frame. Removal clears the other outputs but leaves the node in that frame, so the third follower lays out around a ghost obstacle even though its finish step sees a batch that deletes it.
- evidence: read
- severity: medium
- size: line
- cause: removal leaves the accumulated pose entry
- confidence: sure

## Transform followers can commit null data that their previews cannot show
- where: packages/core/src/interactions/actions/transformFinish.ts:232 (createTransformPreview)
- scenario: A host with nullable node data installs a follower that clears a companion node's data during a move. It returns an explicit data: null in preview and a matching data op in finish. The follower accumulator keeps null, but the handle and resolver interpret it as no answer, so the ghost retains the old data until drop.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/resolvePreviews.ts, packages/routing/src/interactions/actions/invoker.ts
- size: design
- cause: null serves as both data and absence
- confidence: sure

## Aligning to a derived connector can move the key object itself
- where: packages/core/src/interactions/actions/spatialReference.ts:72 (movesKey)
- scenario: Use the derived edge in drawnBounds.test.ts as the key for Align Right and select its left endpoint plus an unrelated rectangle. The endpoint is allowed to move to the edge's old right bound, changing the edge's path and potentially its bounds during the operation. The key object should stay put, so its endpoints must be excluded before alignment.
- evidence: read
- severity: medium
- size: function
- cause: key dependency checks follow pose derivation only
- confidence: sure

## Repeating a move ignores an exact lead when its projected offset is zero
- where: packages/core/src/interactions/actions/moveNodes.ts:185 (reachedByEntry)
- scenario: A 3D host calls moveNodesOps with a lead that changes depth along a camera ray and dx and dy equal to zero. Kernel3d's descriptor can apply that lead directly from its two world positions. The move is discarded before the descriptor sees it, although the world positions differ.
- evidence: read
- severity: medium
- size: function
- cause: zero-offset shortcut ignores a supplied lead
- confidence: sure

## Releasing a derived compound path leaves its pieces sharing the old derivation
- where: packages/core/src/interactions/actions/pathCommands/pathNodes.ts:129 (pathCopy)
- scenario: A mark has a polygon pose derived from another mark and its effective polygon has two open subpaths. Release Compound reads that effective polygon, splits it, and inserts both copies with the original derivePose and dependsOn. Both copies derive the original whole compound again instead of showing one subpath each.
- evidence: read
- severity: medium
- size: line
- cause: a plain geometry copy retains derivation fields
- confidence: sure

## Duplicate-and-move folding includes a move that was undone
- where: packages/core/src/interactions/actions/transform-again/memory.ts:82 (recordTransform)
- scenario: Duplicate a shape with a 20-unit horizontal offset, drag the copy another 10 units, undo that drag, then drag the same copy 5 units. The remembered duplicate offset becomes 35 because the same copy id still matches the old entry. Transform Again should step by the 25-unit offset that now separates the copy from its source.
- evidence: read
- severity: medium
- size: design
- cause: folded offsets survive history changes without validating placement
- confidence: sure

## A programmatic move of mixed parallax layers changes their on-screen spacing
- where: packages/core/src/interactions/actions/moveNodes.ts:155 (moveEachOps)
- scenario: Move a selection containing two top-level marks, one on the main layer and one on a parallax layer whose zoom factor is zero. At camera zoom 2, adding 10 to both stored x coordinates moves one mark 20 CSS pixels and the other 10. Unlike the drag implementation's planeDelta, the programmatic move uses the same numbers in each plane, so a nudge or Transform Again of that selection cannot preserve the spacing that a drag preserves.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/nudge.ts, packages/editing/src/actions/transformAgain/transformSelection.ts
- size: design
- cause: camera-world delta applied directly in multiple plane coordinate systems
- confidence: sure

## Changing a published operand list can leave action chrome stale
- where: packages/core/src/interactions/actions/useActionSet.ts:76 (useStandardDeps)
- scenario: A host publishes a stable createOperandList through useStandardDeps and changes it from empty to an existing node with list.set, without changing scene or React state. The registry reads the new id if invoked, but its subscribers receive no notification, so a toolbar observing action availability stays disabled until another update. The hook promises to notify when the ids the operands answer change.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/operands.ts
- size: design
- cause: mutable operand changes are only sampled on render
- confidence: sure

## Files read

packages/core/src/interactions/actions/moveNodes.ts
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

<!-- done: 11 findings, files read: 27 -->
