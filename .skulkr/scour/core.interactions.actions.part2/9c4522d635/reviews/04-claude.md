## closeRun skips clearing previews and firing onRunEnd when the pose hold's drop throws
- where: packages/core/src/interactions/actions/runLifecycle.ts:205 (closeRun)
- scenario: a transform's close runs `gesture.hold.drop()` outside `runEvery`; if it throws (a scene listener notified by the override drop throws), `previews.clear()`, every behavior's `onSettled` and `lifecycle.end` never run, so a consumer's `onRunStart` gets no matching `onRunEnd` and behaviors keep whatever they release in `onSettled`. The docstring promises `onRunEnd` fires even when a step throws; the drop should be one of the `runEvery` steps.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/runLifecycle.ts
- size: line
- cause: first close step outside the error-collecting runner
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
