## A nested layout handler receives before poses for containers deferred to the outer edit
- where: packages/core/src/core/scene/arrivalWindow.ts:276 (carveOut)
- scenario: In a batch that has already resized container A, run an untracked edit that resizes A again and edits container B. The nested settle handles B and defers A, but the handler's before map still includes A. The handler should receive only the before poses for containers in that settle's changed set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: carving out a container copies its before pose without removing the original entry
- confidence: sure

## Children-version tracking retains IDs of deleted containers
- where: packages/core/src/core/scene/childrenVersions.ts:117 (catchUp)
- scenario: Repeatedly create a group, add a child, read childrenVersion, then delete the group and read childrenVersion again. Each group's ID stays in the version map after deletion. While reads stay current with the journal, the map grows with the number of groups ever touched instead of the live scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-parent versions are kept after the parent is removed
- confidence: sure

## A failed nested edit leaves its resize anchors in the outer edit summary
- where: packages/core/src/core/scene/editPass.ts:152 (refill)
- scenario: Resize a node from its left edge in an outer batch, then resize it from its right edge in a nested batch that throws. Catch the error and finish the outer batch. The pose returns to the outer resize, but an edit pass receives the rejected resize's anchor and can quantize around the wrong edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: summary restoration omits poseAnchors
- confidence: sure

## A boolean operand can rotate a derived path that is already positioned
- where: packages/core/src/core/scene/builtInOutlines.ts:125 (builtInOutline)
- scenario: Make a derived mark whose callback returns a rectangle at its dependency's position and give the mark a quarter-turn pose. The derived painter draws the callback's rectangle directly. When that mark becomes a boolean operand, the engine silhouette rotates the rectangle again around the mark's pose center, so the boolean cuts a different region. The canvas-installed operand reader has the same behavior.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts
- size: function
- cause: the silhouette baker treats an already-positioned derived path as pose-local geometry
- confidence: sure

## A group operand loses visible descendants of a non-consuming mark
- where: packages/core/src/core/scene/booleanOfChildren.ts:72 (operandOf)
- scenario: A structural group contains a rectangular mark that has a child extending outside the mark's rectangle. The mark does not consume its children and has no clip, so both are visible. Use that group as an operand in a boolean union. The group contributes only the mark's outline, omitting the visible overhang of the child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: operand traversal stops at every mark even when it draws children
- confidence: sure

## Layout reflow reports placements that wrote no pose
- where: packages/core/src/core/scene/arrivalWindow.ts:241 (settle)
- scenario: Install an arrival handler that returns target poses for all children in a changed stack, including a child already in its target slot. The settled report includes that unchanged unlocked child even though setPose elides its write. An onReflow consumer sees a move with identical endpoints and can restart an animation for a child that stayed put.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pose equality is checked only for locked nodes
- confidence: sure

## A compound derived path can erase a filled lobe of a self-intersecting part
- where: packages/core/src/core/scene/derivedParts.ts:98 (windingOf)
- scenario: Combine a nonzero-filled bow-tie path with a clockwise rectangle covering its counterclockwise lobe. The bow-tie's equal and opposite lobes sum to zero, so the fast path joins it with the rectangle under nonzero winding. The windings cancel in the overlap even though each part paints there, leaving a hole in the combined path seen by geometry readers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: net signed area is used as proof of uniform winding
- confidence: sure

## A departure strategy sees two different child lists for the same container
- where: packages/core/src/core/scene/departedPoses.ts:95 (editedSource)
- scenario: Drag one of two children out of a laid-out container whose depart hook reads the supplied container.node.children for sibling order. The hook's children argument excludes the departing child, but container.node.children still includes it. A strategy that uses the node's order to calculate slots can leave a gap in the departure preview and in the committed arrangement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the staged source changes childrenOf while retaining the node's original children field
- confidence: sure

## Setting a page run on a nested node creates page structure that page lookup ignores
- where: packages/core/src/core/scene/declaredFieldSetters.ts:88 (setPageRun)
- scenario: Call scene.setPageRun with an upright group nested inside another group. The setter stores the declaration, and page-structure gates now exempt the node from ordinary layer locking. pageRunOf only searches roots and still reports no page run. The setter should reject the nested declaration before recording it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the page-run setter checks pose tilt but never checks root membership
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
