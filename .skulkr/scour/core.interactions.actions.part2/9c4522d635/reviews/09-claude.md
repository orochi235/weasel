## useStandardDeps registers a source for every standard dep even when its value is unset, shadowing any other source of that dep
- where: packages/core/src/interactions/actions/useActionSet.ts:52 (useStandardDeps)
- scenario: `useStandardDeps({ selection, scene, history })` with no `view` (the 3D lab's `SolidInstrument.tsx:278` call; any `useStandardActions(deps)` given partial deps) still registers `view` as `() => depsRef.current.view`. The dep registry makes the newest source in a scope live and reads it with no fallback (`depNode.ts` `readFrom`), so the source answers `undefined` and hides a `view` (or `selection`/`scene`/`history`) another component sourced earlier in the same scope. `activeTool` does the same when there is no active-tool context. The same applies to `operands`: its source falls back to `depReg.get('selection')` and never to `below()`, so a host's own `operands` source registered before it (for example from a component inside the canvas, whose effects run first) is replaced by the selection. It should hand an unset value to `below()`, and `operands` should try `below()` before `selection`.
- evidence: read (depNode.ts register/get/readFrom; callers in useSceneStandardActions.ts:153, editing useStandardActions.ts:43, labkit 3d-lab SolidInstrument.tsx:278)
- severity: medium
- fix: packages/core/src/interactions/actions/useActionSet.ts
- size: function
- cause: source ignores `below` for unset values
- confidence: likely

## inPlane maps an earlier drag-trail sample with the camera's current plane map, so after a pan the trail no longer starts at the drag's start
- where: packages/core/src/interactions/actions/planeInput.ts:236 (trailCarrier)
- scenario: a lasso or brush drag on a `parallax` layer while the camera moves under it (edge autopan, an animated view, a wheel pan mid-drag). On every frame whose map differs from the last one, `trailCarrier` maps every sample, including those recorded under the earlier camera, through the new map. `carry` keeps `drag.start` at the press map (`start0`). The two disagree: `points[0]` in the plane becomes `toPlane(m_now, start)` while `drag.start` stays `toPlane(m_press, start)`. Every older vertex moves in the plane by the change in map, so the lasso polygon the action hit-tests, and the brush path it applies, slide away from where the pointer went over the plane's content. Each sample should keep the map that was current when it arrived: append-only, the way `start0` is fixed.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/planeInput.ts
- size: function
- cause: historical samples remapped with the live map
- confidence: likely

## inPlane maps a drag's affordance `fixedPoint` with each frame's map, so a resize or rotate pivot drifts in the plane when the camera moves
- where: packages/core/src/interactions/actions/planeInput.ts:222 (livePlane carry)
- scenario: a resize handle drag on a node in a `parallax` layer during autopan. `aff.fixedPoint` is the opposite corner (or the rotate pivot) in camera world, captured at press. `carry` maps it with `map()` read on each `onMove`, unlike `start`, which is held at the press map. Once the camera moves, the map changes, and the plane fixed point moves while the node's real corner in the plane has not. The pinned corner then slides, and the resize grows or shrinks from the wrong point. It should be mapped once at press, as `start0` is.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/planeInput.ts
- size: line
- cause: press-time point mapped with live map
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

<!-- done: 3 findings, files read: 26 -->
