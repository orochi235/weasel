# Findings: core.interactions.actions.part2

## inPlane remaps the whole drag trail with the current plane map when the camera moves, while the drag's start stays pinned at the press-time map
- where: packages/core/src/interactions/actions/planeInput.ts:262 (trailCarrier), with packages/core/src/interactions/actions/planeInput.ts:236 (livePlane start0)
- scenario: a lasso/brush/sand drag (`drag.points`) on a node in a `parallax` layer, and the camera pans or zooms mid-drag (edge auto-pan, or a wheel the handle does not claim). `planeMap` changes, so `trailCarrier` sees `!same`, clears `out`, and maps every earlier sample through the *new* map. Each sample was a camera-world point taken under the old camera; the plane point it marked was `toPlane(oldMap, p)`. Remapped, the trail already drawn slides across the plane content by the parallax difference. `start`, however, is held at `toPlane(mapAtPress, pressedAt)` ("fixed in the plane at the moment it was pressed, whatever the camera does after"), so after a pan `points[0]` and `drag.start` disagree and the trail no longer begins at the press. One question — which map carries an earlier sample — is answered two ways.
- should: map each sample once, with the map in force when it arrived (keep the incremental path, drop the remap-on-map-change), matching how `start0` is fixed; reset only when the dispatcher hands a new trail array or one shorter than what was mapped.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/planeInput.ts
- size: function
- cause: trail remapped with live map, start pinned to press map
- confidence: likely

## useStandardDeps' sources answer `undefined` for a key the caller left out, shadowing any source beneath instead of reading `below`
- where: packages/core/src/interactions/actions/useActionSet.ts:52 (useStandardDeps)
- scenario: `useStandardDeps` registers `selection`, `view`, `scene`, `history` (and `activeTool`) unconditionally, each as `() => depsRef.current[key]`, ignoring the `below` argument `DepSource` is given (packages/routing/src/interactions/actions/depNode.ts:45, 99). A registry read returns the newest source's answer as-is, so when a caller omits a key — `labkit/examples/3d-lab/SolidInstrument.tsx:278` passes no `view`; any caller without an active-tool context and no `activeTool` — the registry answers `undefined` for that name even though an outer scope or an earlier registration sources it. Likewise `operands` falls to `depReg.get('selection')` rather than `below()`, so an `operands` source registered earlier in the same scope (e.g. a child's `useDepSource('operands', …)`, whose effect runs before the parent's) is displaced by the selection fallback.
- should: register only the keys present, or have each source answer `depsRef.current[key] ?? below()` (and `operands`: `depsRef.current.operands ?? below() ?? depReg.get('selection')`).
- evidence: read
- severity: low
- size: function
- cause: source ignores `below`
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

<!-- done: 2 findings, files read: 26 -->
