# Findings: core.interactions.actions.part2

## `resolveSpatialReference` accepts a negative width or height and returns an inverted rect
- where: packages/core/src/interactions/actions/spatialReference.ts:49 (resolveSpatialReference)
- scenario: a caller passes a rect it built from a drag that went up and to the left, e.g. `{ x: 100, y: 100, width: -40, height: -20 }`. The function returns those bounds as they are: the left edge is 100 and the right edge is 60. Align-right then lines up against 60 and align-left against 100, which is the reverse, and flip mirrors about a center that is correct only by accident. It should normalize the rect (`rectBetween`), as `rectToPlane` does in parallax.ts, or reject it.
- evidence: read
- severity: low
- size: line
- cause: the extent is not normalized
- confidence: likely

## Files read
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

<!-- done: 1 findings, files read: 26 -->
