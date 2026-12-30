## Rolling back a nested edit leaves its resize anchors in the enclosing edit summary
- where: packages/core/src/core/scene/editPass.ts:152 (refill)
- scenario: In an outer batch, resize A with an explicit anchor. In an inner batch, resize A with a different anchor and throw, then catch the error in the outer batch. The pose rolls back, but the edit pass sees the inner resize's anchor instead of the surviving resize's anchor.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts
- size: line
- cause: savepoint restoration omits poseAnchors
- confidence: sure

## Child-list versions retain removed container IDs indefinitely
- where: packages/core/src/core/scene/childrenVersions.ts:117 (catchUp)
- scenario: In a long-lived scene, repeatedly create a group with a fresh ID and a child, query childrenVersion, and delete the group. With queries keeping pace with edits, the journal stays readable and each group's ID remains in versions after its deletion. Memory grows with the number of groups ever edited.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/childrenVersions.ts
- size: function
- cause: version entries have no removal path during ordinary journal catch-up
- confidence: sure

## A group with its own painted path loses that path when used as a boolean operand
- where: packages/core/src/core/scene/booleanOfChildren.ts:71 (operandOf)
- scenario: Put a group with a filled rectangular data.path and a small, disjoint child inside a boolean union. The canvas paints both the group's path and its child, but the union contains only the child. If the group has no children, it contributes no operand at all.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/booleanOfChildren.ts
- size: function
- cause: the structural-group branch bypasses the group's own silhouette
- confidence: sure

## Reflow listeners report pose writes that were skipped as no-ops
- where: packages/core/src/core/scene/arrivalWindow.ts:237 (settle)
- scenario: Install a custom arrival handler that returns the complete arrangement of a row after a child joins, including an unlocked child that stays in its current slot. The unchanged child is included in the reflow notification even though the scene skips its pose write. An otherwise identical locked child is omitted.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: line
- cause: pose equality is checked only for locked nodes
- confidence: sure

## Nested arrival settlement includes before poses for containers it deferred
- where: packages/core/src/core/scene/arrivalWindow.ts:262 (carveOut)
- scenario: In a batch that already touched container A, run an untracked edit that also touches A and touches B. The nested handler's changed set omits A because A is deferred to the outer batch, but its before map still contains A. A handler iterating the before map can lay out A too early.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: line
- cause: carving out a container copies its before pose without deleting the nested entry
- confidence: sure

## Nested arrival windows can reverse the order of children reported to layout
- where: packages/core/src/core/scene/arrivalWindow.ts:311 (noteArrival)
- scenario: Add A to a layout container in a batch. In an untracked edit inside that batch, move A out, add B in the container, then move A back in. The layout handler receives A then B. The same mutations in one window report B then A, the order of their final arrivals.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: design
- cause: nested cancellation treats a child that arrived in the outer window as present at edit start
- confidence: sure

## A compound derived path can cancel one part's filled area where it overlaps another
- where: packages/core/src/core/scene/derivedParts.ts:98 (windingOf)
- scenario: Give pathFromParts a filled nonzero bow-tie path and a small filled rectangle entirely inside the bow tie's negative-winding lobe. For a symmetric bow tie the signed areas cancel to zero, so the fast path keeps it as-is. The rectangle's positive winding then cancels that lobe inside the rectangle in the combined path, even though the painter draws both parts filled and the combined outline should cover that area.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/derivedParts.ts
- size: function
- cause: net signed area of a self-intersecting contour does not establish its local winding
- confidence: sure

## Departure layout measures excluded poses with a different frame from the live layout
- where: packages/core/src/core/scene/departedPoses.ts:62 (departureFrame)
- scenario: Configure a scene's LayoutFrame.bounds to return null for an unmeasurable pose, while its editing descriptor can supply bounds for that pose. On a move out of a container with its declared layout, departedPoses falls back to the descriptor for such a node. The scene's ordinary layout pass would honor the null, but the drag preview and precomputed drop arrangement instead include descriptor-measured geometry.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/departedPoses.ts
- size: line
- cause: a null result from the scene's chosen layout frame triggers a change of frame
- confidence: sure

## Copies drawn by an operand group are missing from its boolean geometry
- where: packages/core/src/core/scene/booleanOfChildren.ts:73 (operandOf)
- scenario: Make a group draw a translated copy of its children through copiesFromPose, then use it as an operand of a boolean union. The operand union considers each authored child once and omits the translated geometry even though the group draws it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/booleanOfChildren.ts
- size: design
- cause: operand traversal reads only authored children
- confidence: sure

## Boolean outlines apply a rotated path override's pose frame twice
- where: packages/core/src/core/scene/builtInOutlines.ts:71 (dataPathOutline)
- scenario: Give a turned data-path mark an asymmetric path override while it is an operand of a boolean group. The dependency's path getter returns the override with the turn already applied via pathAsPainted. The built-in path silhouette returns it as though it were still in the unturned box, and both builtInOutline and findShapeSilhouette bake the turn again. The operand turns twice while the edited mark turns once.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/builtInOutlines.ts, packages/core/src/core/scene/booleanOfChildren.ts, packages/core/src/canvas/NodeShape.ts
- size: design
- cause: silhouette input conflates unframed derived geometry with framed override geometry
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

<!-- done: 10 findings, files read: 32 -->
