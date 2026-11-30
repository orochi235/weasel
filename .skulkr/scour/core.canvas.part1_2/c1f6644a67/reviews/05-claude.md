## drawnBoundsOf drops a derived node's children: the derived-path branch never reaches its members' ink
- where: packages/core/src/canvas/drawnBounds.ts:71 (drawnBoundsOf → derivedBoundsOf)
- scenario: a node with `dependsOn` (a connector/derived path) that keeps children it does not consume, e.g. a label node parented under an edge. `drawnBoundsOf` returns `derivedBoundsOf(...)` straight away, which boxes only the path and its own stroke; the `paintedMembers`/`membersExtents` reach that `inkExtentsOf` applies to every other container is skipped. Selection chrome, alignment and fit sit on the bare path while the child label paints outside it. The docstring promises "a mark's [box reaches] as far as its own ink and its children's do".
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: derived branch returns before member reach
- confidence: likely

## drawnBoundsOf boxes a derived path unturned, though painting turns it by the node's own frame
- where: packages/core/src/canvas/drawnBounds.ts:129 (derivedBoundsOf)
- scenario: a derived node whose pose carries `rotation`/`transform`. Painting wraps the node in its pose frame (root: path passed unchanged, `wrapNodeOutput` turns it; composed: `withDerivedPaths` → `withoutInheritedFrame` leaves exactly the node's own turn, and `derivedFramePose` says picks test it there). `derivedBoundsOf` returns `boundsOfPath(path)` with no rotation, so the chrome box is the unturned path's, not where the path shows — contrary to the doc "a turned node's box comes back turned with it".
- evidence: read
- severity: low
- fix: packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: derived box ignores own pose frame
- confidence: likely

## A copy's transform is applied in the child's parallax plane, not carried from the container's plane as its clips are
- where: packages/core/src/canvas/buildSceneTree.ts:57 (wrapInChain)
- scenario: a container on parallax layer A drawing copies (`copiesFromPose`, computed from its pose in A's world) with a child on layer B (different or no parallax). Clip entries go through `carry(path, layer, toLayer)` into B's plane, but `{ copy }` entries carry no layer and are applied raw as `mat3.fromAffine(e.copy)` inside B's group, so the copy's translation lands at A-world coordinates read as B-world: copies drift with parallax depth.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: function
- cause: copy entry has no plane, not carried
- confidence: likely

## commandRasterizer derives the source rect from only the diagonal of `view`
- where: packages/core/src/canvas/commandRasterizer.ts:47 (commandRasterizer)
- scenario: a page view `view` with rotation or shear (any GlMat3 is accepted by the type). `sx = toRaster[0]`, `sy = toRaster[4]` and the translation are read as if axis-aligned; off-diagonal terms are dropped, so `world`-unit paint resolves through a different view than the one passed, and with a flipped axis (negative scale) the rect gets negative width/height.
- evidence: read
- severity: low
- size: function
- cause: assumes scale+translate view
- confidence: likely

## One failed WebGPU device request disables WebGPU for the page's life
- where: packages/core/src/canvas/canvasBackend.ts:48 (rendererDevice)
- scenario: `requestRendererDevice()` rejects once (transient adapter failure, or resolves null). `deviceState` becomes `{ status: 'none' }` permanently and is never retried; a device loss resets the state to retry, but a failed first request does not. Every later canvas asking `'webgpu'` is refused (and added to `REFUSED` for good) and `'auto'` falls to WebGL 2.
- evidence: read
- severity: low
- size: line
- cause: 'none' cached forever
- confidence: sure

## defaultPaintBounds ignores the LOD rung, so a rung painting past the full painter's box is culled
- where: packages/core/src/canvas/defaultDrawOne.ts:115 (defaultPaintBounds)
- scenario: a painter's `ladder` rung with its own `paint` (or the `'box'` rung) draws different geometry from the full painter. `defaultDrawOne` paints that rung (`own.paint`), but `defaultPaintBounds` takes no rung and answers the full painter's `bounds`; the cull then skips a node whose rung ink is on screen while its full-painter box is not.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/defaultDrawOne.ts, packages/core/src/canvas/buildSceneTree.ts
- size: function
- cause: cull bounds unaware of rung
- confidence: likely

## Files read
packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/gestureBounds.ts

<!-- done: 6 findings, files read: 19 -->
