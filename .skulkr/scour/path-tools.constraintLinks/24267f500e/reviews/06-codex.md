## A second mark on a short segment can land beyond the shape
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:73 (frameOf)
- scenario: Put horizontal and fixed-length constraints on a 30-pixel top edge of a rectangle. The second mark is centered 20 pixels past the midpoint, 5 pixels beyond the right edge, where neither normal points into the fill. The dimension mark extends outside the rectangle despite available space along its edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded segment slot offset
- confidence: sure

## Marks on the same corner can fold back onto an occupied slot
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:178 (markStrokes)
- scenario: At the top-left corner of a large square, put a fixed constraint first and a coincident constraint second, both on that anchor, then a tangent constraint third. The third direction is opposite the first, so the inside test flips it back onto the first direction. Their strokes meet at the center of the fixed pin's back stroke, defeating separate picking at that point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inward reflection reuses occupied directions
- confidence: sure

## Adding a feasible length constraint can leave it broken on a linked path
- where: packages/path-tools/src/constraints/constraintsExtension.ts:54 (finishedList)
- scenario: On an open 20-unit segment, tie one endpoint by a coincident link to another node and lock that other node. Set the segment's length to 40. The local length solve moves both endpoints. The linked solve restores the tied endpoint but skips the new length because it failed on the committed 20-unit path. The final check then stores the length on the unchanged path, although moving just the free endpoint would satisfy both constraints.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: replacement constraints use the skip rule for previously broken constraints
- confidence: sure

## Editing a path can silently change which anchor a locked link refers to
- where: packages/path-tools/src/constraints/constraintLinks.ts:189 (finishLinkedEdit)
- scenario: Create a coincidence link to a path's last anchor, lock the link's annotation layer, and insert an anchor earlier on that path. The solver renumbers the link to keep the same endpoint, but the locked-link guard drops that update while committing the insertion. The stored link now names a different anchor. The edit needs to preserve the link's reference or be refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: topology edit commits without required link remapping
- confidence: sure

## An on-path link can report success for a segment that does not exist
- where: packages/path-tools/src/constraints/constraintLinks.ts:254 (linkHolds)
- scenario: Use the public link-node constructor to tie an anchor at the center of a square to its diagonal via the square's opposite anchors. The residual draws a virtual segment between the indexed points and reports that the link holds. The geometry solver checks actual adjacency on edit and drops the same link. Conflict reporting should flag the absent segment immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: residual check omits path topology
- confidence: sure

## Add and remove constraint checks overestimate rounding error on rebased paths
- where: packages/path-tools/src/constraints/pathConstraints.ts:42 (conflictsIn)
- scenario: Use a path with storage origin x = 100000000 and local segment endpoints at x = 0 and 20. A length constraint of 21 fails by one unit, but computing float32 slack from the world coordinates yields over 11 units of slack, hiding the conflict. Link checks already pass storage origins to the same residual checker.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: function
- cause: stored origin omitted from float32 checks and cache key
- confidence: sure

## A segment link target can typecheck with only one endpoint
- where: packages/path-tools/src/constraints/linkAnchor.ts:66 (LinkTarget)
- scenario: Call the exported linkConstraint helper with a target shaped as { id: 'p', at: { x: 0, y: 0 }, kind: 'onPath', anchors: [0] }. The declared type accepts it, and the generated segment ends in NaN. The target type should require two indices for onPath and one for coincident.
- evidence: read
- severity: low
- fix:
- size: design
- cause: kind and anchor tuple arity are independent
- confidence: sure

## Drape measures reach at the outer camera zoom on parallax layers
- where: packages/path-tools/src/drape/drape.ts:43 (drapeDrag)
- scenario: Drape a path in a parallax plane drawn at half the outer camera's scale. The drag-start hook passes the outer scale even though the anchors are in plane coordinates. A neighbor 60 screen pixels along the path is measured at 120 pixels and receives zero weight for a 100-pixel radius.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: line
- cause: outer view scale paired with plane coordinates
- confidence: sure

## Setting constraints can report success without storing the list
- where: packages/path-tools/src/constraints/constraintsExtension.ts:73 (setConstraints)
- scenario: Call the exported helper with a SceneCanvas edit-anchors dep whose extension list omits createConstraintsExtension. Pass a horizontal constraint for a segment that is already horizontal. The dep exposes store, so the guard passes, but applyEdit runs without the finishEdit hook that consumes replacing. The list is absent from node data even though the helper returns [].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: store capability used as a proxy for extension registration
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintMarkLayout.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 9 findings, files read: 7 -->
