## Area picking loses a visible copy below an outer clip
- where: packages/core/src/canvas/pickReach.ts:94 (reaches)
- scenario: Put a copying container inside a clipped container. Its child is at x=0 and a copy moves it to x=100, inside the outer clip. Marquee around x=100. The outer clip test compares the marquee with the child's source bounds at x=0 and rejects before the inner copy's inverse can carry the query back there. The marquee should hit the visible copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: area clip predicate runs before entering descendant copies
- confidence: sure

## Readback samples the wrong row when CSS scaling differs by axis
- where: packages/core/src/canvas/readback.ts:39 (regionOnCanvas)
- scenario: Display a 400 × 200 backing buffer in a 200 × 200 CSS content box. A read centered at CSS (50, 60) should sample backing pixel (100, 60), but the width-derived ratio is also used for y and samples (100, 120). A subview's origin and height are likewise mapped with the wrong ratio.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: width ratio reused for vertical coordinates
- confidence: sure

## Rotated proposed nodes can disappear behind cached tiles
- where: packages/core/src/canvas/proposedBoxes.ts:28 (proposedBoxes)
- scenario: Propose a narrow, tall mark at 90 degrees on an already baked tiled layer. The live scene draw rotates the painter's commands with wrapNodeOutput. The tile overlay boxes measure the raw painter commands, so the live replacement covers a tall strip and clips off both ends of the horizontal preview.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tile overlay measures commands before wrapping the pose frame
- confidence: sure

## Preview data rebasing retains the previous gesture's baseline
- where: packages/core/src/canvas/publishPreviews.ts:53 (publishPreviews)
- scenario: Two in-flight handles preview data for the same node, with the first winning. The first commits its change and ends while the second remains in flight. If the second uses the committed data as its baseline, a subsequent unrelated write to the first gesture's field is hidden by the second preview because the id still uses the first gesture's original data to compute its changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview data history keyed only by node id
- confidence: likely

## An explicit pose lookup drops path overrides for picks
- where: packages/core/src/canvas/scenePickSource.ts:120 (scenePickSource)
- scenario: Supply the documented adapter pose lookup and use a path override to move a mark's rendered ink away from its authored path. The getPose branch resolves only dependency paths, returning null outright for a mark without dependsOn. The pointer tests the authored geometry while the renderer draws the override.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom pose branch bypasses shown-path lookup
- confidence: sure

## Geometric picking ignores drawn output-grid poses
- where: packages/core/src/canvas/scenePickSource.ts:87 (scenePickSource)
- scenario: Use the drawn quantize rule exercised by drawnScene.fixture.ts, which shifts a mark at paint time. Pick near the shifted mark's exposed edge. The render walk applies the rule, but poseOf tests the unshifted pose, so the visible edge misses and the corresponding exposed edge of the old position can hit. Indexed candidates also need to cover the drawn geometry.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickIndex/scenePickIndex.ts
- size: design
- cause: pick poses omit the output-grid draw transform
- confidence: sure

## A raster window outside the frame can return pixels from a previous render
- where: packages/core/src/canvas/renderSceneToPixels.ts:261 (createRasterSession.renderCommands)
- scenario: Render an opaque image in a session, then use the same session to render a window that extends 20 pixels beyond the right side of its frame. The renderer's scissor follows the frame, so its clear leaves those 20 output pixels untouched, but drawAndRead reads the entire window. On the preserved drawing buffer, the returned strip can contain the previous image instead of transparent pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scissored clear covers the frame but readback covers the window
- confidence: sure

## A rounded-up raster can paint document content outside its source rectangle
- where: packages/core/src/canvas/renderSceneToPixels.ts:81 (planPixelRender)
- scenario: Render a source 100.6 units wide at scale 1, with a large opaque shape starting exactly at x=100.6. The last output column covers the padded band through x=101. The cull extends to the rounded 101-pixel size and the commands have no source-rectangle clip, so the adjacent shape can paint into padding documented as background or transparent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded output bounds used for visibility without clipping to requested source
- confidence: sure

## Changing the detached view's painter can leave old tiles on screen
- where: packages/core/src/canvas/sceneViewTiles.ts:62 (createSceneViewTiles.frame)
- scenario: Re-render a tiled SceneViewCanvas with the same scene and paintBounds function, switching drawOne from a red fill to a blue fill. The new painter is wired into the layer, but the damage source remains the same and no tile deps track the painter. Existing baked tiles can stay red while newly baked tiles use blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tile cache invalidation omits painter identity
- confidence: sure

## Same-session paste drops unregistered class-based layouts
- where: packages/core/src/canvas/sceneClipboard.ts:133 (isLive)
- scenario: Give a group a LayoutStrategy implemented by a class whose methods are on its prototype. Copy and paste in the same session without a registry key. The snapshot carries the live object, but Object.values sees only own enumerable fields and restoredFnFields drops the layout. Later inserts into the pasted group no longer use the copied strategy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live layout detection ignores prototype methods
- confidence: sure

## The canvas test stub leaves pointer-capture properties behind
- where: packages/core/src/canvas/testing/stubCanvasContext.ts:49 (stubCanvasContext)
- scenario: In jsdom, where pointer capture is absent, install the stub and run its teardown. Object.assign restores both methods as own properties with undefined values. A subsequent test probing support with the in operator sees pointer capture present and can take a branch that calls an undefined method.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown restores values without restoring property presence
- confidence: sure

## A hollow overpaint ranks ahead of children through its empty center
- where: packages/core/src/canvas/scenePickSource.ts:169 (overPathOf)
- scenario: A pickable group draws a border via overChildren and holds a visible child inside the border. A point in the child and far from the border lies inside the border commands' bounding rectangle, so the geometric pick list ranks the group's overpaint above the child there. The overpaint should change order only where its ink covers the point.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts
- size: design
- cause: overpaint bounds treated as coverage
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

<!-- done: 12 findings, files read: 44 -->
