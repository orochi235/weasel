## A rolled-back nested edit can supply the starting pose for a replacement container
- where: packages/core/src/core/scene/arrivalWindow.ts:262 (createArrivalWindow)
- scenario: In an outer batch, catch a failed nested applyBatch that adds a container with an explicit ID, adds a child to it, and then throws. Add a differently sized container with the same ID and a child in the surviving batch. The handler's before map gives the replacement the discarded container's pose because the arrival mark restores the changed IDs but leaves their captured poses behind.
- evidence: read
- severity: medium
- size: function
- cause: arrival savepoint omits before poses
- confidence: sure

## A failed nested edit leaves later edit passes reading a discarded summary
- where: packages/core/src/core/scene/editPass.ts:188 (run)
- scenario: In a scene batch, an edit pass invokes applyBatch with a pose write and a throwing op, catches the failure, and returns a successful write. The next pass can see the reverted pose write and miss the successful write. Rollback replaces collecting, but run continues taking summaries from the object it captured before the first pass.
- evidence: read
- severity: medium
- size: line
- cause: summary pointer survives savepoint restore
- confidence: sure

## Intersection drops a group operand when its clip hides all its contents
- where: packages/core/src/core/scene/booleanOfChildren.ts:57 (outlinesOf)
- scenario: Intersect a rectangle with a visible group whose child rectangle is entirely outside its clip. The clip produces an empty region, which operandOf converts to null and outlinesOf drops. The intersection becomes the first rectangle, although intersecting it with the clipped group's empty region should yield an empty region.
- evidence: read
- severity: medium
- size: function
- cause: empty clipped geometry is treated as an absent operand
- confidence: sure

## A compound derived path loses the individual parts' open-fill policies
- where: packages/core/src/core/scene/derivedParts.ts:74 (concatPaths)
- scenario: Return two open triangular contours via pathFromParts, one with openFill close and the other with openFill none. The painter still draws each part under its own policy, but the compound path passed to geometric readers adopts the first open contour's policy for both. Its filled region consequently includes a stroke-only contour or loses a filled contour depending on part order.
- evidence: read
- severity: medium
- size: function
- cause: mixed open-fill policies routed through a single-policy concatenation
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
