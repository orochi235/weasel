## A rolled-back nested join leaves later edit passes reading an abandoned summary
- where: packages/core/src/core/scene/editPass.ts:182 (run)
- scenario: The first pass catches a failed nested applyBatch and returns a successful pose op. The nested join restores collecting by replacing it. The next pass reads the former object, which still names the rolled-back writes and never receives the successful pose op.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run retains a summary reference across restore
- confidence: sure

## A multipart outline applies the first open part's fill rule to every open part
- where: packages/core/src/core/scene/derivedParts.ts:74 (concatPaths)
- scenario: Combine an open, unfilled polyline with a filled open triangle using openFill none and close respectively. The fast join takes the first open part's rule, so the triangle loses its area in the combined outline used for picking. Reversing the part order can instead give the polyline a fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fast join assumes compatible open-subpath fill rules
- confidence: sure

## Arrival handlers receive before poses from rolled-back edits
- where: packages/core/src/core/scene/arrivalWindow.ts:262 (mark and restore)
- scenario: Inside a batch, a nested applyBatch resizes container A and then throws. The outer callback catches it and resizes container B. The arrival handler receives only B in changed but receives A and B in before, even though A's resize was reverted and before is documented as containing containers from changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: savepoint omits the before map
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

<!-- done: 3 findings, files read: 27 -->
