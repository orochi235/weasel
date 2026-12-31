## Pixel picking copies the same growing bucket once per covered pixel
- where: packages/core/src/canvas/pixelPick.ts:75 (peelPixels)
- scenario: A pixel-picking view uses a 30 CSS-pixel radius for touch on a 3× display and the square lies inside a filled rectangle. The first frame puts 32,400 pixels in one bucket and copies roughly 525 million array entries while initializing it, stalling the input handler before the capped peeling loop starts. The bucket should grow by one entry per pixel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repeated copying of a growing bucket
- confidence: sure

## A visible container label outside its body cannot claim a geometry pick
- where: packages/core/src/canvas/pickWalk.ts:284 (pickWalk)
- scenario: A group painter uses the public overChildren wrapper to put a label just outside its pose box and over another object. The label is recorded in LodState.paintedOver, but a point on it outside the group body fails reaches and skips the over-paint check. A geometry walk should consider the recorded over-paint even when the group's body misses.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: design
- cause: over-paint considered only after a body hit
- confidence: sure

## Preparing a debug raster can leave its font registered after the caller is done
- where: packages/core/src/canvas/renderDebugSnapshot.ts:66 (debugSnapshotArgs)
- scenario: A caller prepares the returned render args and hands them to planPixelRender or renderSceneToPixels directly, or cancels after warming them. The helper acquires a module-wide font hold with no release path for that caller. Only a subsequent renderDebugSnapshot releases it. The hold should follow the lifetime of the capture that acquired it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: preparation acquires a global resource with no caller teardown
- confidence: sure

## A clipboard source can be captured in world space and pasted inside a copied frame
- where: packages/core/src/canvas/sceneClipboard.ts:123 (snapshotSceneSelection)
- scenario: In a scene with composing poses, select a node whose explicit dependency list names a hidden group's child before the hidden group itself. The source pass captures the child as a root in world coordinates, then captures its group. The snapshot still names the child's original parent. Paste remaps it to the pasted group and treats the child's world pose as local, applying the group's transform again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture-time frame membership differs from the final snapshot hierarchy
- confidence: sure

## Tiled scene views do not record the level of detail their tiles show
- where: packages/core/src/canvas/sceneViewTiles.ts:68 (createSceneViewTiles)
- scenario: Mount SceneViewCanvas with its only layer tiled and a lodState for picking. Zoom out until a group collapses. The tile walk takes the collapse rung without the view's state, and buildSceneTree skips the main walk entirely when every layer is left to tiles. scenePickSource using that state therefore still allows hits on the group's hidden children.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneViewCanvas.tsx, packages/core/src/canvas/sceneViewRender.ts
- size: design
- cause: tile paint omits the view's level-of-detail record
- confidence: sure

## Pixel picking breaks conflicting paint-order ties away from the cursor at canvas edges
- where: packages/core/src/canvas/pixelPick.ts:62 (peelPixels)
- scenario: Click one pixel from the left edge with a four-pixel tolerance. A copied node paints over another at the cursor, and the other paints over the copy farther to the right. The renderer clips the read rectangle at the canvas edge, shifting the center of the returned buffer into the canvas. The farther pixels can then decide which node wins, although the overlap nearest the cursor should decide.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: function
- cause: ranking measures from the clipped buffer's midpoint
- confidence: sure

## Tile coverage for proposed nodes ignores the representation the live layer paints
- where: packages/core/src/canvas/proposedBoxes.ts:34 (proposedBoxes)
- scenario: A tiled view previews a node with a level-of-detail ladder whose coarse representation paints a larger badge than its full representation at that zoom. The bounds walk omits LOD and supplies no rung to the painter. It only requests live replacement over the full representation's measured bounds, so tiles covering the rest of the badge can remain in place and cut it off.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: preview measurement omits level-of-detail selection
- confidence: likely

## JSON paste keeps child-derived nodes whose derivation it could not restore
- where: packages/core/src/canvas/sceneClipboard.ts:186 (omissions)
- scenario: Copy a child-derived group with an unregistered derivePath closure and paste the clipboard after a JSON round trip. The closure is gone and sourcesOf returns no explicit ids for dependsOn: 'children', so the omission pass inserts the group with a placeholder pose and no derivation. The equivalent node with an explicit source list produces derivation-not-registered instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: derivation check only recognizes explicit dependency lists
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

<!-- done: 8 findings, files read: 44 -->
