## Pixel picking discards the view's layer order
- where: packages/core/src/canvas/pixelPick.ts:55 (pixelPickEvery)
- scenario: Two overlapping rectangles are on different scene layers and the view reverses those layers with layerOrder. The first id pass finds the rectangle actually painted on top, and the next finds the covered one. The final sort uses scene render order supplied by usePointPick, so the covered rectangle returns last and wins a click.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: static scene order replaces id frame order
- confidence: sure

## A press on paint outside the container's ordinary hit region misses the container
- where: packages/core/src/canvas/pickWalk.ts:275 (pickWalk)
- scenario: A custom group painter emits an overChildren label extending beyond the group pose. A press over the protruding label fails the group's usual hit predicate and exits before overOf can be asked, even though the view recorded the label as the group's paint. A broad-phase query can also omit the group before this point.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: design
- cause: above-child paint is only a ranking adjustment
- confidence: likely

## Copying a derived shape loses a source hidden through its parent
- where: packages/core/src/canvas/sceneClipboard.ts:118 (snapshotSceneSelection)
- scenario: Place a path source in a hidden group and a visible derived node outside the group. Copy just the visible node. The source cannot be selected but its own hidden field is unset, so capture skips it and paste omits the visible copy as dependency-not-copied. Setting hidden on the source itself instead carries the source and allows the paste.
- evidence: read
- severity: medium
- size: function
- cause: direct hidden flag used in place of effective visibility
- confidence: sure

## A fractional view near the canvas edge can produce an out-of-bounds WebGPU read
- where: packages/core/src/canvas/readback.ts:43 (regionOnCanvas)
- scenario: On a 100 CSS-pixel canvas at DPR 1.5, a panel starting at x=1 and ending at x=100 gets device x=2 and device width=149. A loupe against the panel's right edge reads through x=151 on a 150-pixel buffer. The WebGPU reader rejects the rectangle. Rounding the panel's two edges would keep the right edge at 150.
- evidence: read
- severity: medium
- size: line
- cause: rounded origin and extent independently
- confidence: sure

## Timeline export can spend a lap even after restoring the remaining loop count
- where: packages/core/src/canvas/timelineFrames.ts:96 (renderTimelineFrames)
- scenario: Start a looping timeline on its first lap and export a span that seeks past its duration. The animator advances its internal lap counter on the seek. Cleanup restores the remaining loop count and seeks to the old in-lap time, but neither action restores the lap counter. Reverse playback from the restored position can now wrap at the start of the first lap instead of stopping.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/playhead.ts, packages/animator/src/timeline/createTimeline.ts
- size: design
- cause: restoration omits current lap
- confidence: sure

## Rotated proposed nodes are cut off by their tiled preview window
- where: packages/core/src/canvas/proposedBoxes.ts:29 (proposedBoxes)
- scenario: A gesture proposes a tall narrow rectangle with a quarter-turn pose on a tiled layer that already has tiles. The bounds walk measures the upright draw commands, while the live layer wraps those commands with the pose rotation. The horizontal ends fall outside the upright live replacement window and the baked tiles there contain no proposed rectangle.
- evidence: read
- severity: medium
- size: function
- cause: preview damage walk omits the pose transform
- confidence: sure

## Empty space between above-child commands can claim a hit
- where: packages/core/src/canvas/scenePickSource.ts:169 (overPathOf)
- scenario: A group painter draws two separate overChildren badges at opposite ends of the group, with a child between them. A point over the child also hits the group's usual region and falls in the union box of both badges. The walk labels that group hit as painted over the child even though the point lies between the badges.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts
- size: design
- cause: paint bounds treated as coverage
- confidence: sure

## Changing a detached view's custom painter leaves its tiles painted by the old callback
- where: packages/core/src/canvas/sceneViewTiles.ts:62 (createSceneViewTiles)
- scenario: A tiled SceneViewCanvas changes its custom drawOne prop from a red painter to a blue painter while keeping the scene and paintBounds unchanged. The view builds a new live draw closure but retains the same damage source, and the tiled layer has no deps. Existing tiles stay red while newly baked tiles use blue.
- evidence: read
- severity: medium
- size: function
- cause: damage source identity excludes the painter
- confidence: sure

## Shape picking follows document layer order after a view reorders layers
- where: packages/core/src/canvas/scenePickSource.ts:153 (scenePickSource)
- scenario: A view draws two overlapping rectangles with its layerOrder reversing the document's layer stack. A shape pick still traverses scene.renderOrderNodes or its indexed subset. The layer gate passes both rectangles, and the pick walk returns the document's last rectangle as topmost even though the view paints the other rectangle above it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts, packages/core/src/canvas/pickWalk.ts
- size: design
- cause: per-view layer membership carries no ordering
- confidence: sure

## Supplying a pose lookup drops a scene's path override from picking
- where: packages/core/src/canvas/scenePickSource.ts:121 (scenePickSource)
- scenario: A scene holds an ordinary path node with no dependsOn and shows a temporary path override during an edit. A pick caller supplies the documented getPose lookup from its adapter. The source now bypasses sceneShownPathOf and returns null for the path, so the query tests the stored outline while the renderer draws the override.
- evidence: read
- severity: medium
- size: function
- cause: custom pose lookup selects a derivation-only path reader
- confidence: sure

## Files read

packages/core/src/canvas/pickReach.ts
packages/core/src/canvas/pickWalk.ts
packages/core/src/canvas/pixelPick.ts
packages/core/src/canvas/pixelRenderRect.ts
packages/core/src/canvas/pixelScale.ts
packages/core/src/canvas/planeClips.ts
packages/core/src/canvas/poseRotation.ts
packages/core/src/canvas/pressTarget.ts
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
packages/core/src/canvas/timelineFrames.ts
packages/core/src/canvas/topmostOf.ts
packages/core/src/canvas/trimOverrides.ts

<!-- done: 10 findings, files read: 44 -->
