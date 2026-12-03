## useStandardDeps registers a source for every standard dep even when its value is unset, shadowing any source beneath it
- where: packages/core/src/interactions/actions/useActionSet.ts:52 (useStandardDeps)
- scenario: a host calls `useStandardDeps({ selection, scene, history })` without `view` (labkit's `examples/3d-lab/SolidInstrument.tsx:278` does exactly this), inside a registry where something else has sourced `view` (or `selection`, `scene`, `history`). The registry stacks sources newest-live (`createDepRegistry`, depNode.ts:125), and the source registered here returns `depsRef.current[key]`, which is `undefined`, ignoring the `below` argument every source is handed. So `deps.view` reads `undefined` and the other source is hidden. It should fall through: `(below) => depsRef.current[key] ?? below()`. `activeTool` has the same problem: it falls back to the active-tool context but never to a source registered beneath it.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/useActionSet.ts
- size: line
- cause: source ignores `below` for an unset value
- confidence: likely

## resolveSpatialReference takes a non-numeric width/height as 0 instead of rejecting the malformed value
- where: packages/core/src/interactions/actions/spatialReference.ts:49 (resolveSpatialReference)
- scenario: `{ x: 10, y: 10, width: '40', height: 20 }` (say, read from a param panel or JSON as a string) resolves to a zero-width rect at x=10, so align/flip line up against a point the caller never named. The doc says a malformed value gives `null`. Only `undefined` should default to 0; any other non-number should return null. A negative width or height also passes through as an inverted rect.
- evidence: read
- severity: low
- size: line
- cause: `typeof === 'number'` default swallows bad types
- confidence: sure

## inPlane draws a radial insert preview's radius at the averaged scale under a plane that scales its axes differently
- where: packages/core/src/interactions/actions/planeInput.ts:327 (insertExtrasFromPlane)
- scenario: a parallax layer with `zoom: { x: 1, y: 0.5 }` (ScalarOrXY allows it) gives a PlaneMap with unequal scales. A polygon or star dragged out in that plane commits a regular shape in plane units, which shows on screen as an ellipse. The overlay instead carries the radius divided by `(sx + sy) / 2`, so the live preview draws a circle-inscribed shape that matches neither axis, while `bounds` (mapped per axis) disagrees with it. A non-uniform map can't be carried in one radius. Carrying the geometry as a path, or adding a `copies`-style affine, would draw what lands.
- evidence: read
- severity: low
- size: function
- cause: scalar radius under anisotropic map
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
