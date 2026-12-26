## A removed container's grandchildren can still appear as preview ghosts
- where: packages/core/src/interactions/actions/resolvePreviews.ts:144 (resolvePreviews)
- scenario: One source previews a mark inside a nested group while another previews removal of the outer container. The root candidate check only looks for a previewed immediate parent, and build only checks removal of the candidate itself. The mark becomes a root ghost even though deleting the container deletes its entire subtree. An independently proposed add under the nested group can escape the same removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal checks omit ancestors
- confidence: sure

## Later transform followers still see a deleted node's proposed pose
- where: packages/core/src/interactions/actions/transformFinish.ts:133 (previewFollowers)
- scenario: A drag supplies a new pose for A, the first follower deletes A, and a later follower uses the frame map to move B relative to A. The deletion clears the other preview maps but leaves A in the map passed to the later follower, so B's preview still responds to A even though the matching finish pass sees a deletion.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: removal leaves a stale frame entry
- confidence: sure

## A later follower can add a node whose removal was already declared
- where: packages/core/src/interactions/actions/transformFinish.ts:128 (previewFollowers)
- scenario: One follower proposes a new guide under a fresh id, the next removes that id, and a subsequent follower proposes it again. The preview keeps the id in removes but also accepts the addition into adds, including after the removal. Consumers of previewAdds receive a node that the follower chain already hid. The add and removal outputs should agree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: additions bypass removal bookkeeping
- confidence: sure

## A long pencil stroke copies its entire sample history on each move in a parallax scene
- where: packages/core/src/interactions/actions/planeInput.ts:262 (trailCarrier)
- scenario: Draw a continuous freehand pencil stroke on a parallax layer. Each pointer move adds a sample, and the wrapper copies the full accumulated trail every time. The stroke incurs quadratic copying and allocation. The dispatcher provides a live accumulator during moves and only snapshots it for release, so the wrapper can preserve the same lifetime and copy once at the end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full trail snapshot on each move
- confidence: sure

## Aligning to a derived connector can move the connector used as the reference
- where: packages/core/src/interactions/actions/spatialReference.ts:73 (movesKey)
- scenario: Use a path-only connector between two marks as the key object in Align Left, with one endpoint mark selected. The canvas measures the connector's drawn path, but the key guard follows only pose dependencies. The endpoint translates and recomputes the connector's path, moving the reference edge the command promised to hold fixed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: key guard ignores derived path dependencies
- confidence: sure

## Parallax move and clone hit-test the pressed body at the wrong point
- where: packages/core/src/interactions/actions/planeInput.ts:202 (livePlane)
- scenario: Select an object on a parallax layer, pan the camera away from the alignment anchor, then drag or Alt-drag an unselected object. The wrapper maps the press into the selected object's plane. Move and clone then pass that mapped press to the original canvas hitAt dep in selectPressedBody, which classifies a camera-world point. A miss leaves the old selection active, so the drag acts on the old object instead of the pressed one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hitAt bypasses the plane boundary
- confidence: sure

## A follower cannot preview clearing a node's data to null
- where: packages/core/src/interactions/actions/transformFinish.ts:232 (createTransformPreview)
- scenario: A follower previews an existing node with data: null and finishes by setting its data to null. The follower chain accepts null into its data map, but the public preview accessor returns the same sentinel as no answer. ResolvePreviews and the canvas's preview reader retain the old data until release.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/resolvePreviews.ts, packages/core/src/canvas/drawEnvelope.ts, packages/routing/src/interactions/actions/invoker.ts
- size: design
- cause: null serves as both data and absence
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

<!-- done: 7 findings, files read: 27 -->
