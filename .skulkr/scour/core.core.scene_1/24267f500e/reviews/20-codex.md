## A rolled-back resize leaves its anchor in the enclosing edit
- where: packages/core/src/core/scene/editPass.ts:152 (refill)
- scenario: An outer batch resizes a node with an explicit anchor. An inner batch resizes it again with a different anchor and throws. The outer callback catches the error and commits. Rollback restores the first resize's pose, but the output-grid pass reads the second resize's anchor and can snap the wrong edge.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts
- size: line
- cause: savepoint restoration omits the poseAnchors map
- confidence: sure

## Child-list versions retain deleted container ids indefinitely
- where: packages/core/src/core/scene/childrenVersions.ts:117 (catchUp)
- scenario: Repeatedly create a group with a fresh id, add and remove a child, and remove the group while a view reads childrenVersion after each edit. The reader keeps up with the journal, so the unknown-span reset never runs. Each deleted group leaves an entry in the versions map for the life of the scene.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/childrenVersions.ts
- size: function
- cause: journal parent ids are stored without checking whether they still exist
- confidence: sure

## A nested layout handler receives before-poses for containers reserved for the outer edit
- where: packages/core/src/core/scene/arrivalWindow.ts:276 (carveOut)
- scenario: In a batch that already changed container A, an untracked edit changes both A and B. The nested handler receives B in changed, but before includes A as well. A handler that uses the documented before map to process resized containers can arrange A prematurely, even though A was reserved for the outer settle.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: line
- cause: carving out a container copies its before-pose without removing it
- confidence: sure

## Reflow notifications report unchanged poses as moves
- where: packages/core/src/core/scene/arrivalWindow.ts:234 (settle)
- scenario: An installed layout handler returns a full arrangement containing an unlocked child already at its assigned pose. The pose write is elided, but onReflow still receives it as a move. Returning the same pose for a locked child correctly produces no move.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: line
- cause: the equal-pose check runs only inside the lock branch
- confidence: sure

## Boolean group operands omit copies of their visible children
- where: packages/core/src/core/scene/booleanOfChildren.ts:73 (operandOf)
- scenario: Use a group with one rectangle and a copiesFromPose callback that draws a second rectangle beside it as a boolean operand. The rendered group contains both rectangles, but the boolean result uses only the original. An intersect with another operand covering only the copy comes out empty.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/booleanOfChildren.ts
- size: function
- cause: operand construction walks authored children and ignores the group's copy transforms
- confidence: sure

## Boolean group operands drop a group's own painted path
- where: packages/core/src/core/scene/booleanOfChildren.ts:71 (operandOf)
- scenario: A group with data.path and data.fill paints its own shape through the built-in path painter. Place it under a boolean group with a child rectangle inside it. The operand includes the child rectangle but omits the group's larger visible path. With no children the painted group disappears from the boolean entirely.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/booleanOfChildren.ts
- size: function
- cause: the structural group branch bypasses the group's own silhouette
- confidence: sure

## A derived outline cancels overlapping fill from a self-crossing part
- where: packages/core/src/core/scene/derivedParts.ts:98 (windingOf)
- scenario: Build a two-part outline with pathFromParts using a closed figure-eight path and a rectangle covering part of one lobe. Each part fills under nonzero. The lobe with negative winding cancels the rectangle where they overlap after the fast path joins the contours. The painter still fills the overlap when drawing the parts separately, so the combined outline used by geometry readers has a hole in painted material.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/derivedParts.ts
- size: function
- cause: one contour's signed area cannot establish uniform winding inside it
- confidence: sure

## Setting page-run metadata on a nested node creates an undiscoverable page run
- where: packages/core/src/core/scene/declaredFieldSetters.ts:73 (createDeclaredFieldSetters)
- scenario: Call setPageRun with valid PageRunInfo on an upright group nested under another group. The setter records and serializes the field, and the scene applies the page-run pose restriction to the node, but pageRunOf scans roots and returns null. The write should refuse a nested id instead of committing metadata that the page API cannot find.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/declaredFieldSetters.ts
- size: line
- cause: page-run validation checks pose but omits the root requirement
- confidence: sure

## Departure preview chooses the measurement frame from the pre-edit parent
- where: packages/core/src/core/scene/departedPoses.ts:61 (departureFrame)
- scenario: Preview an edit that swaps plain children between two containers that both have departures. One uses its scene-declared layout and the other uses a caller-provided strategy with a descriptor that measures different bounds. runLayoutPass sees each child under its staged parent, but departureFrame climbs the live scene's old parents and measures each child with the strategy's frame from the container it just left.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/departedPoses.ts
- size: function
- cause: layout frame selection bypasses the staged source
- confidence: sure

## Files read

packages/core/src/core/scene/NodeProperties.ts
packages/core/src/core/scene/NodeRouting.ts
packages/core/src/core/scene/ancestorClimb.ts
packages/core/src/core/scene/annotation.ts
packages/core/src/core/scene/anyScene.ts
packages/core/src/core/scene/appliedLog.ts
packages/core/src/core/scene/arrivalTypes.ts
packages/core/src/core/scene/arrivalWindow.ts
packages/core/src/core/scene/arrivals.ts
packages/core/src/core/scene/booleanGroup.ts
packages/core/src/core/scene/booleanOfChildren.ts
packages/core/src/core/scene/boundOps.ts
packages/core/src/core/scene/builtInOutlines.ts
packages/core/src/core/scene/carryDescendants.ts
packages/core/src/core/scene/childList.ts
packages/core/src/core/scene/childrenVersions.ts
packages/core/src/core/scene/clipNothing.ts
packages/core/src/core/scene/composeFrame.ts
packages/core/src/core/scene/composePose.ts
packages/core/src/core/scene/declaredFieldSetters.ts
packages/core/src/core/scene/depFrame.ts
packages/core/src/core/scene/depMemo.ts
packages/core/src/core/scene/departedPoses.ts
packages/core/src/core/scene/dependents.ts
packages/core/src/core/scene/derivedParts.ts
packages/core/src/core/scene/derivedPath.ts
packages/core/src/core/scene/docValues.ts
packages/core/src/core/scene/documentOf.ts
packages/core/src/core/scene/drawnAs.ts
packages/core/src/core/scene/drawnParts.ts
packages/core/src/core/scene/editMode.ts
packages/core/src/core/scene/editPass.ts

<!-- done: 9 findings, files read: 32 -->
