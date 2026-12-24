## Constraint marks can run past the end of a segment
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:68 (frameOf)
- scenario: Put a horizontal constraint and then a length constraint on a 24 px horizontal edge of a closed rectangle. The second mark is centered 20 px beyond the midpoint, already 8 px beyond the end of the edge. Both normal probes are outside the rectangle and clicking the center lands off the shape, defeating the inside placement.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintMarkLayout.ts
- size: function
- cause: unbounded along-edge slot offset
- confidence: sure

## Anchor mark slots can coincide after the inward check
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:174 (markStrokes)
- scenario: On a long horizontal edge of a closed shape, put four marks at a straight-through anchor with the centroid directly inward, using fixed, tangent, onPath and coincident constraints. The fourth direction is tangent, but the third direction points outward and is flipped onto the first slot. In particular, placing tangent first and coincident third draws both rings at the same center, so their ring strokes cannot be picked separately.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintMarkLayout.ts
- size: function
- cause: independent direction reversal after slot assignment
- confidence: sure

## Adding a constraint can fail even when it can hold together with an existing link
- where: packages/path-tools/src/constraints/constraintsExtension.ts:49 (finishedList)
- scenario: A segment runs from (0,0) to (10,10), with its first endpoint linked coincident to an anchor at (0,0) on a locked node. Add a horizontal constraint. The standalone solve brings both endpoints toward y=5. The linked solve restores the first endpoint to the locked target, but skips the horizontal constraint because it failed on the old geometry. The final check then rejects the movement and stores a conflict. Leaving the first endpoint at (0,0) and moving only the second endpoint to y=0 satisfies both constraints.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: newly imposed constraints enter the linked solve as previously broken constraints
- confidence: sure

## A topology edit can silently retarget a locked link
- where: packages/path-tools/src/constraints/constraintLinks.ts:189 (finishLinkedEdit)
- scenario: Link an anchor on A to anchor 0 on B, then lock the link's annotation layer and insert an anchor on A. The solver remaps B's index upward by one, but its update is skipped because the link is locked. The stored index for B's first anchor now selects A's last anchor. The edit needs to preserve the target through renumbering or fail if the link cannot be updated.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: function
- cause: committing geometry after discarding required link bookkeeping
- confidence: sure

## Own-constraint conflict marks can miss violations on rebased paths
- where: packages/path-tools/src/constraints/pathConstraints.ts:40 (conflictsIn)
- scenario: A path with origin at y=100000 has a horizontal edge whose anchor offsets differ by 0.005 in y. The conflict check budgets float32 rounding using world coordinates and accepts the edge. The path-edit solver budgets it using the small stored offsets, sees the constraint as broken and skips it. The unmarked constraint is therefore also unenforced.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: function
- cause: missing storage origin in tolerance calculation and conflict cache key
- confidence: sure

## A typed on-path target can produce a link with a NaN anchor
- where: packages/path-tools/src/constraints/linkAnchor.ts:59 (LinkTarget)
- scenario: A consumer constructs a LinkTarget for linkConstraint with kind 'onPath' and anchors [1]. The exported type accepts that combination, and linkConstraint adds the anchor count to the missing second entry, yielding NaN. The kind should require both segment endpoints.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/linkAnchor.ts
- size: design
- cause: tuple arity is independent of the target kind
- confidence: sure

## A link node can claim to have a polygon pose while carrying a rectangle
- where: packages/path-tools/src/constraints/constraintLinks.ts:90 (constraintLinkNode)
- scenario: A typed polygon-pose scene caller uses constraintLinkNode<PolygonPath> without supplying pose, as the signature permits. The resulting spec advertises a PolygonPath, but the default is a RectPose with no commands or coords. A consumer of the resulting node that reads its declared polygon pose can fail. The rectangle default should only be available with a compatible pose type.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: design
- cause: optional generic pose with an unconditional rectangle default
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
