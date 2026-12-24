## A failed nested edit leaves a stale layout baseline
- where: packages/core/src/core/scene/arrivalWindow.ts:262 (mark and restore)
- scenario: Inside an open edit, resize a container in a nested edit that rolls back, catch the failure, then remove and reinsert the container with the same id and a different pose before changing its children. The layout handler gets the old incarnation's pose from the failed resize. A rollback should restore the before map alongside the other arrival data.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: function
- cause: rollback checkpoint omits the before map
- confidence: likely

## A combined path gives all open contours the first part’s fill rule
- where: packages/core/src/core/scene/derivedParts.ts:70 (concatPaths)
- scenario: Combine two open triangular outlines with nonzero fill, one with explicit `openFill: 'none'` and one with `openFill: 'close'`. The fast path joins the parts and the join takes the first open part’s rule. A path reader then sees both triangles filled or neither filled, depending on order. Only the triangle that closes for fill should contribute area, and both outlines should remain available.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/derivedParts.ts
- size: function
- cause: winding shortcut ignores differences in open-subpath fill
- confidence: sure

## An edit pass can leave later passes reading a discarded summary
- where: packages/core/src/core/scene/editPass.ts:182 (run)
- scenario: In an edit pass invoked by a scene batch, try an applyBatch that writes one node and then throws. Catch that failure in the pass and return an op that writes another node. The nested rollback replaces collecting through restore, but run keeps reading its old object. The next pass sees the reverted write and misses the successful write. It should see only the successful write.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts
- size: function
- cause: run captures a summary that restore can replace
- confidence: sure

## Custom arrival handlers miss pose edits in containers without declared layouts
- where: packages/core/src/core/scene/arrivalTypes.ts:7 (SceneArrivalHandler)
- scenario: Install an arrival handler that lays out a container itself, without declaring a layout on the node. After adding a child, resize the container or pose that child. Even in a batch, fieldEdits.setPose only marks a resized container or the child's parent when it has a declared layout, so the custom handler never receives the change promised by this contract.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/fieldEdits.ts
- size: function
- cause: pose changes are gated on declared layouts even with a custom handler
- confidence: sure

## Files read

packages/core/src/core/scene/NodeProperties.ts
packages/core/src/core/scene/NodeRouting.ts
packages/core/src/core/scene/annotation.ts
packages/core/src/core/scene/anyScene.ts
packages/core/src/core/scene/appliedLog.ts
packages/core/src/core/scene/arrivalTypes.ts
packages/core/src/core/scene/arrivalWindow.ts
packages/core/src/core/scene/arrivals.ts
packages/core/src/core/scene/booleanGroup.ts
packages/core/src/core/scene/booleanOfChildren.ts
packages/core/src/core/scene/boundOps.ts
packages/core/src/core/scene/carryDescendants.ts
packages/core/src/core/scene/clipNothing.ts
packages/core/src/core/scene/composeFrame.ts
packages/core/src/core/scene/composePose.ts
packages/core/src/core/scene/declaredFieldSetters.ts
packages/core/src/core/scene/depFrame.ts
packages/core/src/core/scene/depMemo.ts
packages/core/src/core/scene/dependents.ts
packages/core/src/core/scene/derivedParts.ts
packages/core/src/core/scene/derivedPath.ts
packages/core/src/core/scene/docValues.ts
packages/core/src/core/scene/documentOf.ts
packages/core/src/core/scene/drawnAs.ts
packages/core/src/core/scene/drawnParts.ts
packages/core/src/core/scene/editMode.ts
packages/core/src/core/scene/editPass.ts
<!-- done: 4 findings, files read: 27 -->
