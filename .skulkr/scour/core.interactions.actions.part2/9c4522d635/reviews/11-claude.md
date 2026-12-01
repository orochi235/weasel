# Findings: core.interactions.actions.part2

## `YIELDS_TO` only yields to an action in the same `useActionSet` call, not to one registered elsewhere
- where: packages/core/src/interactions/actions/useActionSet.ts:118 (useActionSet)
- scenario: a canvas registers the kit set holding `clipboard.pasteEvent` through one `useActionSet`, and `ingestAction` through another registration (a second `useActionSet`, or `useAction`, into the same `<ActionsProvider>`). `liveIds` holds only this call's ids, so `clipboard.pasteEvent` registers anyway and both answer Cmd/Ctrl+V, so the paste lands twice. The `YIELDS_TO` doc says the yielding action "stays unregistered while another one is registered", which means registered in the registry, not in this list.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/useActionSet.ts (check the actions registry for the yielded-to id, and re-run when it changes)
- size: function
- cause: yield checked against the local list, not the registry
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
