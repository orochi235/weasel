## Readback uses horizontal backing-store density on the vertical axis
- where: packages/core/src/canvas/readback.ts:39 (regionOnCanvas)
- scenario: A 300 × 200 CSS canvas with a 600 × 300 backing store reads at CSS (100, 150). The actual pixel center is (200, 225), but the readback centers at (200, 300) before clamping. A subregion's vertical origin and height are likewise shifted or stretched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one density used for two independently sized axes
- confidence: sure

## A preview's next owner inherits the previous gesture's data baseline
- where: packages/core/src/canvas/publishPreviews.ts:53 (publishPreviews)
- scenario: Two in-flight handles preview the same node, with the second initially suppressed by the first-answer rule. The first commits a change and ends. The second becomes visible in the same notification. Its data diff still uses the first handle's baseline because that id never left the frame, so fields in the second handle's proposal that merely reflected the first commit can now overwrite later edits to those fields.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: data baseline keyed only by node id across preview ownership changes
- confidence: likely

## A cached upper layer misses changes to a lower-layer ancestor's clip or copies
- where: packages/core/src/canvas/sceneLayerStamps.ts:43 (createSceneLayerStamps)
- scenario: A group on a lower layer clips or copies a child on an upper layer. Changing the group's clip or copy transform changes what the upper layer draws, but the touched-node loop only bumps the group's layer. The upper layer keeps its cached commands.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalidation only follows the changed node's own layer
- confidence: likely

## Rotated proposed nodes can be clipped by the tile overlay
- where: packages/core/src/canvas/proposedBoxes.ts:29 (proposedBoxes)
- scenario: Propose a tall, narrow mark with a quarter-turn pose on a tiled layer. The live slot applies the pose frame through wrapNodeOutput, but the overlay measures the unturned drawOne commands. The horizontal parts of the mark outside that narrow overlay never reach the frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overlay bounds omit the pose transform
- confidence: sure

## Geometric picking tests unsnapped geometry when the output grid snaps drawing
- where: packages/core/src/canvas/scenePickSource.ts:94 (scenePickSource)
- scenario: With draw-time output-grid snapping enabled, put a mark's edge between grid lines and query the strip between the authored and snapped edges. The drawing walk applies drawnPoseOf and the pick source uses the effective pose, so marquee or lasso can include a mark in a strip it leaves empty or miss paint in the opposite strip.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: function
- cause: pick poses bypass draw-time snapping
- confidence: likely

## An over-children hit can be dropped before its paint is tested
- where: packages/core/src/canvas/pickWalk.ts:275 (pickWalk)
- scenario: A custom container painter emits an over-children accent outside the container's normal hit shape. A query on the accent encounters a miss from reaches for the regular shape and continues immediately, even if overOf could answer a hit for the actual paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: over-paint test is gated on an unrelated shape hit
- confidence: sure

## The bounds of over-children paint can incorrectly put a container above its children
- where: packages/core/src/canvas/scenePickSource.ts:169 (overPathOf)
- scenario: A custom painter emits two separated over-children marks with a child visible between them. Their combined bounding box covers the gap, so a pick in the gap ranks the container's over pass above its child even though that pass paints nothing there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts
- size: design
- cause: bounds substitute for painted coverage
- confidence: sure

## Exporting beyond the timeline duration changes its backward playback position
- where: packages/core/src/canvas/timelineFrames.ts:104 (renderTimelineFrames)
- scenario: Export across two passes of a looping animator timeline, then play it backward from its original first-pass position. Export seeks spend a lap and increment the internal lap counter. Restoration sets the remaining loop count and local time but leaves the lap counter advanced, so backward playback can now cross into a lap that did not exist before export.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/playhead.ts
- size: design
- cause: incomplete playhead restoration
- confidence: sure

## A canvas factory's dedicated WebGL context survives raster disposal
- where: packages/core/src/canvas/rasterTarget.ts:81 (rasterTarget)
- scenario: A browser consumer passes createCanvas that returns a fresh detached DOM canvas for each one-shot export. Session disposal skips explicit context loss for all factory results, so dropped contexts can accumulate until garbage collection and exhaust the browser's context slots even though the caller passed a factory for a session-owned canvas.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderSceneToPixelsTypes.ts
- size: design
- cause: ownership inferred from whether a canvas factory was injected
- confidence: likely

## Pixel picking sorts copied paint by its authored position
- where: packages/core/src/canvas/pixelPick.ts:55 (pixelPickEvery)
- scenario: Siblings A then B are in a group whose translated copy puts A over the original B. At that overlap with zero pick tolerance the first id pass finds A, then the exclusion pass finds B. Sorting by the scene order supplied by usePointPick puts B last, although the ID frame showed A on top.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: authored depth replaces observed paint depth
- confidence: sure

## The raster ID API names a lookup method that does not exist
- where: packages/core/src/canvas/renderSceneToPixels.ts:148 (RasterSession.renderIds)
- scenario: A caller follows the method's documentation and tries scenePickIds(scene).nodeOf to resolve a nonzero pixel ID. ScenePickIds exposes idOfPickId, so the documented call fails typechecking.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale lookup method name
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

<!-- done: 11 findings, files read: 44 -->
