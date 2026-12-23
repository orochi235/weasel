## Editing topology leaves locked link nodes pointing at stale anchor indices
- where: packages/path-tools/src/constraints/constraintLinks.ts:189 (finishLinkedEdit)
- scenario: Put a link on an annotation layer, lock that layer, and insert an anchor before the linked anchor on an unlocked path. The solver remaps the link, but the commit skips the locked link update while accepting the insertion. The persisted index can now name a different anchor. The edit should preserve the link's meaning or be rejected if renumbering cannot be committed.
- evidence: read
- severity: medium
- size: function
- cause: link write filtering after topology solve
- confidence: sure

## A second mark can extend beyond a short segment and miss the shape
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:73 (frameOf)
- scenario: Add horizontal and length constraints to a 30 screen-pixel edge of a filled rectangle. The second mark's center is 35 pixels from the lower-numbered endpoint, beyond the edge. Testing both normal directions cannot bring that center inside the rectangle. Zooming out can therefore move a constraint's click target off its shape.
- evidence: read
- severity: medium
- size: function
- cause: unbounded along-segment offset
- confidence: sure

## Flipping anchor mark directions can make two marks occupy the same slot
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:178 (markStrokes)
- scenario: At a concave corner, put constraints on the same anchor in slots zero and two, with the centroid direction inside and its reverse outside at the test distance. Slot two rotates by π and then flips back onto slot zero, overlapping the strokes the layout promises to keep separately pickable.
- evidence: read
- severity: low
- size: function
- cause: inward correction aliases angular slots
- confidence: sure

## Adding a constraint can reject a feasible solve when a linked neighbor is locked
- where: packages/path-tools/src/constraints/constraintsExtension.ts:54 (finishedList)
- scenario: On a path from (0,0) to (100,50), link the second anchor coincident to an anchor at (100,50) on a locked node. Add a horizontal constraint. The solo solve levels both to y=25. The linked pass sees the new horizontal as already broken on the committed path and skips it, restoring the linked anchor to y=50 while leaving the first at y=25. The final check rejects the geometry and stores a conflict even though moving just the first anchor to y=50 satisfies both constraints.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: new constraints inherit the skip policy for previously broken constraints
- confidence: sure

## Equal-length ticks can appear across a curved segment's chord instead of its stroke
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:131 (segmentMark)
- scenario: Apply equal length to two curved segments with control handles that bow far from the midpoint of their endpoints. The ticks cross the straight chord at its midpoint, potentially in empty canvas far from the path, so the marks do not identify the strokes to which the constraint applies.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/constraintGlyphs.ts
- size: design
- cause: segment layout receives anchor positions without curve geometry
- confidence: sure

## A segment link target can omit its required second endpoint
- where: packages/path-tools/src/constraints/linkAnchor.ts:59 (LinkTarget)
- scenario: A consumer constructs a segment landing as a LinkTarget with kind 'onPath' and anchors [3], which typechecks. Calling linkConstraint with a count of 5 produces a segment of [8, NaN], which cannot attach to the requested segment. The length of the endpoint tuple should be required by the kind.
- evidence: read
- severity: low
- size: design
- cause: independent unions for target kind and endpoint tuple
- confidence: sure

## Drape shrinks its visible reach on a layer with fixed zoom
- where: packages/path-tools/src/drape/drape.ts:43 (drapeDrag)
- scenario: Drag an anchor in a layer with parallax zoom exponent 0 while the outer view is at 2×. Drape receives the outer scale from editAnchors and measures the plane's path as if the layer drew at 2×. A 100 px radius affects only 50 visible pixels along the path, including the reach drawn by the band.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: outer camera scale used to measure edited-plane coordinates
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintMarkLayout.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 7 findings, files read: 7 -->
