## `YIELDS_TO` only yields to an action registered in the same `useActionSet` call
- where: packages/core/src/interactions/actions/useActionSet.ts:107 (useActionSet)
- scenario: `<SceneCanvas>` registers `ingest` (from `ingestPreset`) through its own `useActionSet(standardActions)`, and the host also calls editing's `useStandardActions`, whose list holds `clipboard.pasteEvent`. Each call checks `liveIds` of its own list only, so `clipboard.pasteEvent` registers beside `ingest` and a Cmd+V is answered twice. The doc says the action stays unregistered "while another one is registered", which needs a check against the registry, not the local list.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/useActionSet.ts
- size: function
- cause: yield checked against local list, not the registry
- confidence: likely

## A radius in an insert preview's extras is carried by the average of two different axis scales
- where: packages/core/src/interactions/actions/planeInput.ts:331 (insertExtrasFromPlane)
- scenario: a parallax layer whose x and y factors differ (`PlaneMap.scale` is per axis) gives `scale.x ≠ scale.y`. The `bounds`, `a`/`b` and `center` map through `fromPlane` one axis at a time, but `radius`/`outerRadius` are divided by `(sx+sy)/2`. The resolved polygon/star extent (`insertPreviewExtent` rebuilds it from center and radius) no longer matches the converted `bounds`, so the preview is drawn too big on one axis and too small on the other, unlike the shape the commit makes in the plane.
- evidence: read
- severity: low
- size: function
- cause: a scalar radius under an anisotropic map
- confidence: likely

## `commitRunOps` runs the transform followers on an empty batch, which `finishTransformOps` skips
- where: packages/core/src/interactions/actions/runLifecycle.ts:110 (commitRunOps)
- scenario: a gesture that releases with nothing of its own to write, calling `commitRunOps` with `[]` and a `finish`, still hands the empty batch to every follower's `finish`. A follower may add ops or return null, so the commit can write follower edits, or report a refusal, for a transform that moved nothing. `finishTransformOps` (transformFinish.ts:63) answers the same question the other way (`ops.length > 0` gate), so the drag and immediate paths disagree.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/runLifecycle.ts, packages/core/src/interactions/actions/transformFinish.ts
- size: line
- cause: empty-batch rule answered in two places
- confidence: likely

## `resolveOverlays` keeps a zero-area insert preview that has width or height
- where: packages/core/src/interactions/actions/resolveOverlays.ts:146 (resolveOverlays)
- scenario: a rect or ellipse insert dragged straight down gives bounds `{ width: 0, height: 50 }`. The check drops only `width === 0 && height === 0`, so a zero-area box preview is published and painted as a sliver. The type's doc promises "a zero-area insert of anything but a pencil" is already gone, and a painter trusting "whatever is in this list is worth painting" draws it.
- evidence: read
- severity: low
- size: line
- cause: zero-size test where zero-area is documented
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

<!-- done: 4 findings, files read: 26 -->
