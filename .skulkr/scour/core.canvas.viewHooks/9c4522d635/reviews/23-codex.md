## Pixel picking copies a growing array once per pixel of a uniform hit
- where: packages/core/src/canvas/pixelPick.ts:75 (peelPixels)
- scenario: A pixel pick with a 64 CSS px radius at DPR 2 over one large filled rectangle puts about 65,000 pixels in one group. Each insertion copies all earlier members, totaling roughly two billion array entries before the second read. The synchronous pick stalls even though there is only one distinct ID to peel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: quadratic group accumulation
- confidence: sure

## Pixel picks near a canvas edge prioritize the wrong pixel
- where: packages/core/src/canvas/pixelPick.ts:62 (peelPixels)
- scenario: At DPR 1, a click at x = 0.2 with the default 4 px tolerance reads columns 0 through 4 because the renderer clips the ID rectangle to the canvas. If two copied nodes paint in opposite orders at columns 0 and 2, the pick takes column 2's order as authoritative even though column 0 contains the pointer. The same mismatch can occur away from an edge when a subpixel pointer position is rounded into the read rectangle.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: function
- cause: clipped buffer midpoint used as pointer
- confidence: sure

## Preview ownership goes stale when a gesture updates its ID list in place
- where: packages/core/src/canvas/previewLookup.ts:16 (previewedBy)
- scenario: A custom ongoing handle returns its working array from the documented `previewIds(): Iterable<string> | null` and changes it from [A] to [B] after snapping to a different target. The scene publisher iterates the current array and publishes B. The dispatcher gesture bounds still use the set made on the first lookup, so they miss B and can ask for A's old proposal.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ownership cached by mutable iterable identity
- confidence: sure

## Paint above a container's children cannot independently make the container a hit
- where: packages/core/src/canvas/pickWalk.ts:284 (pickWalk)
- scenario: A container painter uses `overChildren` for a title extending outside its body. When a pointer lands on that extension over a child, the regular body test misses and the walk continues before consulting the recorded over-paint. The visible title cannot put the container above the child. A default group label can also extend beyond a narrow group box.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: design
- cause: over-paint gated by body hit and body broad box
- confidence: sure

## A hollow or disjoint over-paint ranks its container over children through empty space
- where: packages/core/src/canvas/scenePickSource.ts:171 (overPathOf)
- scenario: A container draws two separate badges over its children. At a point between the badges that hits the container body and a child, the bounding rectangle of both badges admits the point. The walk ranks the container above the child even though the child is on top there.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: over-paint bounding rectangle used as coverage
- confidence: sure

## A cached scene layer keeps an image placeholder after the image decodes
- where: packages/core/src/canvas/sceneLayerStamps.ts:61 (createSceneLayerStamps)
- scenario: A cached layer first draws an image node while its URL is loading. The image painter emits outline commands. Decode requests a redraw through `useLateContentRedraw`, but no stamp input changes when the bitmap lands, so the command cache reuses the outline until a scene edit or another dependency invalidates it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bitmap readiness missing from command cache stamp
- confidence: sure

## Copying overlapping hidden dependencies can apply a parent frame twice
- where: packages/core/src/canvas/sceneClipboard.ts:123 (snapshotSceneSelection)
- scenario: In a composing scene a visible derived node depends on a hidden child and its hidden frame-defining parent, in that order. The carry pass captures the child first as a world-space root, then captures the parent. Its subtree skips the already captured child. Paste sees the child's preserved parent ID in the snapshot and treats the child's world-space pose as local, so the translated frame moves the child again and the derived copy reads the wrong geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snapshot roots chosen before the full dependency closure is known
- confidence: sure

## A detached layer order drops the parallax frame of a hidden ancestor
- where: packages/core/src/canvas/sceneViewRender.ts:122 (sceneAsHierarchy)
- scenario: A parallax group clips a child on another layer. A detached view sets `layerOrder` to only the child's layer. The child still draws, but `buildSceneTree` builds its plane lookup from the filtered layers and treats the group's clip as camera-world geometry. Panning shifts the clip to the wrong location. Setting the group layer's scene visibility to false retains its plane and gives the correct clip.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: layer ordering also removes plane metadata
- confidence: sure

## Raster windows still use a GPU viewport as large as the original frame
- where: packages/core/src/canvas/renderSceneToPixels.ts:300 (createRasterSession)
- scenario: PNG export tiles a 20,000 × 1,000 raster on a GL context whose maximum viewport width is 16,384. Each tile fits its drawing buffer, but the session resizes the renderer to the entire logical frame. The renderer sends that width to gl.viewport, which clamps it, while its projection still uses 20,000. Geometry is compressed along x and later tiles address the wrong part of it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/targetRect.ts
- size: design
- cause: logical frame dimensions used as physical viewport dimensions
- confidence: sure

## Canvas rendering and picking use different copy transforms during data previews
- where: packages/core/src/canvas/sceneSlotWiring.ts:83 (wireSceneSlotToScene)
- scenario: A group supplies a typed copiesFromPose callback that reads the horizontal offset from its node's data. A gesture publishes an override that changes the offset from 100 to 200. The slot hands shown data to drawOne, while buildSceneTree still passes the raw group to the copy callback. Geometric picking reads the shown ancestor, so it looks for the child at the 200-unit copy while the canvas still paints it at 100. Detached rendering also passes the raw group to the tree walk.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: data override applied only to per-node paint and selected reads
- confidence: sure

## Files read

packages/core/src/canvas/pickIndex/scenePickIndex.ts
packages/core/src/canvas/pickReach.ts
packages/core/src/canvas/pickWalk.ts
packages/core/src/canvas/pixelPick.ts
packages/core/src/canvas/pixelRenderRect.ts
packages/core/src/canvas/pixelScale.ts
packages/core/src/canvas/planeClips.ts
packages/core/src/canvas/poseRotation.ts
packages/core/src/canvas/pressTarget.ts
packages/core/src/canvas/previewLookup.ts
packages/core/src/canvas/proposedBoxes.ts
packages/core/src/canvas/proposedWalk.ts
packages/core/src/canvas/publishPreviews.ts
packages/core/src/canvas/rasterReadback.ts
packages/core/src/canvas/rasterTarget.ts
packages/core/src/canvas/rasterToPng.ts
packages/core/src/canvas/readCanvasPixels.ts
packages/core/src/canvas/readback.ts
packages/core/src/canvas/registerShaders.ts
packages/core/src/canvas/renderDebugSnapshot.ts
packages/core/src/canvas/renderDiagnostics.ts
packages/core/src/canvas/renderNeeds.ts
packages/core/src/canvas/renderSceneToPixels.ts
packages/core/src/canvas/renderSceneToPixelsTypes.ts
packages/core/src/canvas/sceneAdapter.ts
packages/core/src/canvas/sceneClipboard.ts
packages/core/src/canvas/sceneLayerPaint.ts
packages/core/src/canvas/sceneLayerStamps.ts
packages/core/src/canvas/scenePickIds.ts
packages/core/src/canvas/scenePickReads.ts
packages/core/src/canvas/scenePickSource.ts
packages/core/src/canvas/sceneShapes.ts
packages/core/src/canvas/sceneSlotWalk.ts
packages/core/src/canvas/sceneSlotWiring.ts
packages/core/src/canvas/sceneViewRender.ts
packages/core/src/canvas/sceneViewTiles.ts
packages/core/src/canvas/selectRange.ts
packages/core/src/canvas/selectionChrome.ts
packages/core/src/canvas/shownNodes.ts
packages/core/src/canvas/slopsDebugLayer.ts
packages/core/src/canvas/surfaceContribution.ts
packages/core/src/canvas/testing/stubCanvasContext.ts
packages/core/src/canvas/tileHosts.ts
packages/core/src/canvas/tiledView.fixture.ts

<!-- done: 10 findings, files read: 44 -->
