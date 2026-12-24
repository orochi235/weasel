## Alternating wide and tall renders can exhaust a raster session's drawing buffer
- where: packages/core/src/canvas/rasterTarget.ts:57 (rasterTarget)
- scenario: Export a wide, shallow banner and then a tall, narrow poster through one session. The internal canvas retains the banner's width while growing to the poster's height. On a device whose allocation limit fits either image but not that combined rectangle, the second render can fail even though a fresh session can render it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/rasterTarget.ts
- size: function
- cause: independent high-water marks for canvas dimensions
- confidence: sure

## Editing a container can leave its higher-layer children painted with stale commands
- where: packages/core/src/canvas/sceneLayerStamps.ts:42 (createSceneLayerStamps)
- scenario: Enable scene-slot caching and place a child on an upper layer under a lower-layer container with a clip. Edit the container's clip without editing or moving the child. The upper layer's commands include that ancestor clip, but the stamp only bumps the touched container's layer, so the child can keep the old clip.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneLayerStamps.ts
- size: function
- cause: invalidation follows edited nodes' layers rather than paint dependencies
- confidence: likely

## A custom pose reader drops explicit path overrides from picking
- where: packages/core/src/canvas/scenePickSource.ts:121 (scenePickSource)
- scenario: A caller supplies the documented getPose callback backed by its adapter and a live override replaces an ordinary node's path. The renderer paints that path. The getPose branch returns null for nodes without dependsOn, so a pick tests the authored shape instead of the visible override.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/scenePickSource.ts
- size: function
- cause: custom pose branch bypasses shown path lookup
- confidence: sure

## Drawing a saved pixel plan ignores the screen transform specified when planning it
- where: packages/core/src/canvas/renderSceneToPixels.ts:86 (planPixelRender)
- scenario: Plan an export with an explicit screen matrix for screen-unit paint, then pass that saved plan to renderPlan. The plan retains only a matrix derived from pixelRatio, so screen-sized paint can differ from rendering the same arguments directly.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/renderSceneToPixels.ts, packages/core/src/canvas/renderSceneToPixelsTypes.ts
- size: line
- cause: explicit screen transform omitted from plan
- confidence: sure

## Copying a derived node omits sources hidden by their ancestors
- where: packages/core/src/canvas/sceneClipboard.ts:118 (carrySources)
- scenario: Put a source inside a hidden group and leave a dependent path outside the group visible. Copy the path alone. The hidden source cannot be added to the selection, yet the snapshot checks only the source's own hidden flag and leaves it behind. Paste then omits the path because its dependency is missing.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneClipboard.ts
- size: function
- cause: direct hidden flag used in place of inherited visibility
- confidence: sure

## A rotated proposed node can paint outside the region redrawn over tiles
- where: packages/core/src/canvas/proposedBoxes.ts:28 (proposedBoxes)
- scenario: Preview a tall, narrow proposed node with a quarter-turn pose over an already baked layer. The live painter wraps the node's commands in its pose transform, while the coverage walk measures the bare drawOne commands. The sideways ends outside the unrotated bounds can stay covered by the baked tile.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/proposedBoxes.ts
- size: function
- cause: proposal coverage bypasses the live painter's pose wrapper
- confidence: sure

## Reordering a view's layers changes the visible stack but leaves the shape-pick stack in scene order
- where: packages/core/src/canvas/scenePickSource.ts:150 (scenePickSource)
- scenario: Overlap two unrelated marks on different layers, then reverse those layers in the canvas view's layerOrder. Both pass the view's boolean gate, but the pick source still emits document render order. The mark painted behind the other can win the click.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/scenePickSource.ts, packages/core/src/canvas/pickWalk.ts, packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: view supplies layer membership without paint order
- confidence: sure

## An over-children painter can claim hits in the empty parts of its bounding box
- where: packages/core/src/canvas/scenePickSource.ts:170 (overPathOf)
- scenario: A group paints a border over its children and a child fills the interior. A point inside the border's empty middle lands inside commandsBox, so the walk ranks the group above the child even though the over-children paint does not touch that point.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/scenePickSource.ts, packages/core/src/canvas/pickWalk.ts
- size: design
- cause: bounding box substituted for over-children coverage
- confidence: sure

## The loupe maps vertical device pixels using the horizontal backing-store ratio
- where: packages/core/src/canvas/readback.ts:39 (regionOnCanvas)
- scenario: At fractional density the renderer rounds the two canvas axes independently. On a 301 by 300 CSS canvas at 1.5 DPR, the backing store is 452 by 450. Near the lower edge the width ratio can round a Y coordinate up a pixel compared with the height ratio. The loupe can sample the neighboring row. Pane sizes and offsets are also rounded separately, so their combined edge can run past the correctly rounded endpoint.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/readback.ts
- size: function
- cause: single backing-store ratio and independent origin and extent rounding
- confidence: sure

## Pixel picking replaces observed front-to-back order with authored node order
- where: packages/core/src/canvas/pixelPick.ts:55 (pixelPickEvery)
- scenario: A group draws a translated copy of its earlier child over a later sibling. With pixel picking on, the first ID pass sees the earlier child's copy and the next sees the sibling underneath it. Sorting the recovered IDs by the caller's scene order still puts the sibling on top, selecting it through the copy.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pixelPick.ts, packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: final sort discards per-pixel occlusion order
- confidence: sure

## Over-children paint cannot be picked outside a container's own hit shape

- where: packages/core/src/canvas/pickWalk.ts:275 (pickWalk)
- scenario: A container painter puts a tab outside its normal outline using overChildren. With the recorded over paint available, a click on the tab still misses the container because a miss against its regular shape skips the candidate before overOf is asked.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts
- size: function
- cause: over paint tested only after a base-shape hit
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
