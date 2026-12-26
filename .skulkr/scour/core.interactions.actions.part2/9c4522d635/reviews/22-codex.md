## Previewed descendants can survive removal of their ancestor
- where: packages/core/src/interactions/actions/resolvePreviews.ts:85 (resolvePreviews)
- scenario: A preview source removes a group while a source previews one of its children. The child enters the candidate root list because only the group's id is in the removal set, so the resolver returns the child's ghost even though deleting the group removes the whole subtree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal checks omit ancestors
- confidence: sure

## A removed node's pending pose still reaches later transform followers
- where: packages/core/src/interactions/actions/transformFinish.ts:134 (previewFollowers)
- scenario: A move supplies a pending pose for a node, then a follower previews deleting that node. The next follower still receives the deleted node's pose in its frame map and can use it to preview changes to surviving nodes. Once committed, the next follower instead receives a batch that includes the deletion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal does not clear the accumulated pose map
- confidence: sure

## A follower cannot withdraw a node proposed by an earlier follower
- where: packages/core/src/interactions/actions/transformFinish.ts:129 (previewFollowers)
- scenario: One follower proposes inserting a fresh helper node and a later follower previews deleting that same id. The helper remains in previewAdds. The scene publication path skips a preview removal when the id is absent from the committed scene, so another CanvasView can paint the helper even though the final batch inserts and then deletes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: additions and removals are accumulated independently
- confidence: sure

## A failed transform follower preview is cached as if it succeeded
- where: packages/core/src/interactions/actions/transformFinish.ts:206 (createTransformPreview)
- scenario: A transform follower throws while computing a new pointer frame. The dispatcher logs the move failure and continues. A subsequent paint asking for the same frame skips the follower and receives the previous frame's additions, removals, data, or pinned poses because the new frame was marked seen before evaluation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: frame cache key published before result
- confidence: sure

## Align can move the connector chosen as its fixed key
- where: packages/core/src/interactions/actions/spatialReference.ts:72 (movesKey)
- scenario: Use a diagram connector's id as the key object for Align and include an endpoint node in the operands. The connector's drawn bounds come from its derived route, but allShapeSources returns the connector itself for a derivePath-only node. The endpoint is moved to the old route's bounds and the connector reroutes, shifting the reference Align was supposed to hold fixed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-key check follows pose derivation only
- confidence: sure

## Cutting a derived-pose path copies its live derivation onto the pieces
- where: packages/core/src/interactions/actions/pathCommands/pathNodes.ts:129 (pathCopy)
- scenario: Cut a mark with an editable data.path whose rect pose derives from another node. Cut builds pieces through pathCopy, which inherits derivePose and dependsOn. On the next read each piece gets the original derived box and its cut geometry is fitted into that box, losing the distinct positions and sizes the cut calculated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: copied node retains derivation fields
- confidence: sure

## Move and clone re-pick the press in the wrong coordinates on parallax layers
- where: packages/core/src/interactions/actions/planeInput.ts:203 (livePlane)
- scenario: With a node selected on a layer whose parallax plane is offset from the camera, Alt-drag an unselected body. The wrapper converts the press to plane coordinates, and selectPressedBody passes that point to the inherited hitAt. The canvas classifier expects camera-world coordinates, so it can miss the pressed body or select a different body and clone that selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hitAt bypasses plane conversion
- confidence: sure

## A drag can keep using the old selection's layer after selecting the pressed body
- where: packages/core/src/interactions/actions/planeInput.ts:136 (inPlane)
- scenario: With an ordinary-layer mark selected, Alt-drag an unselected mark on a parallax layer using the unselected-body clone binding. The wrapper chooses the old selection's layer before selectPressedBody changes the operands. Even if hitAt picks the correct body, the clone starts its snap session in the old plane and offers targets in the wrong world.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/action.ts, packages/editing/src/actions/move/action.ts
- size: design
- cause: plane captured before pressed-body selection
- confidence: likely

## A fixed operand list can change without invalidating action chrome
- where: packages/core/src/interactions/actions/useActionSet.ts:76 (useStandardDeps)
- scenario: Supply createOperandList to useStandardDeps and mount action chrome that subscribes to the dep registry. Calling the same list's set method to change the operand ids changes what invocation reads, but neither triggers a React render nor a scene or history event. The chrome can keep showing the previous enabled state until another notification arrives.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/operands.ts
- size: design
- cause: mutable operand source has no change subscription
- confidence: sure

## Path commands can ignore a data-only path preview
- where: packages/core/src/interactions/actions/pathCommands/pathNodes.ts:63 (pathNodesOf)
- scenario: During an anchor drag on a mark that stores geometry in data.path, invoke a path command that reads operandPathNodes. The canvas publishes the drag's data through scene overrides, but pathNodesOf reads the committed data even when the pose is the effective one. A command can operate on the old polygon fitted into the new box, which differs from both the visible polygon and the committed polygon.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effective pose paired with committed data
- confidence: sure

## A preview source can override nodes it never claimed
- where: packages/core/src/interactions/actions/resolvePreviews.ts:104 (resolvePreviews)
- scenario: One handle claims A and returns a constant pose through previewPose, as single-node handles in usePreviewGhostLayer.test.tsx do. A second in-flight handle claims and previews B. With A's handle first, the resolver asks it for B's pose and paints B at A's position. The scene publication path already limits each handle to its previewIds, so the ghost and the published scene can disagree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source lookup ignores per-handle preview ownership
- confidence: sure

## Geometry projection receives the requested delta even when the descriptor lands elsewhere
- where: packages/core/src/interactions/actions/moveNodes.ts:83 (translateNodeOps)
- scenario: Nudge a data-path mark using the location-dependent translate descriptor exercised in duplicate.placement.test.ts. At x=2, a requested step of 5 moves its pose by 10. The geometry projection receives an affine that moves its path by 5, so the held path and pose disagree. The projection contract requires the affine the pose actually took.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/geometryData.ts
- size: function
- cause: geometry affine uses input delta instead of landed pose change
- confidence: sure

## A deferred drag maps its press using the camera at threshold crossing
- where: packages/core/src/interactions/actions/planeInput.ts:217 (livePlane)
- scenario: Set a larger MoveOptions.dragThresholdPx, press a mark on a parallax layer, and pan or zoom the camera with the wheel before crossing that threshold. The deferred action receives the original camera-world press point but captures the plane map only at threshold crossing. Its fixed origin shifts to the plane point corresponding to the newer map, so the mark can jump when the drag engages.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/deferredStart.ts
- size: design
- cause: press coordinates and plane map captured at different times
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

<!-- done: 13 findings, files read: 27 -->
