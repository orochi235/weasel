## A Shape Builder drag commits faces from before a source was edited
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:153 (createShapeBuilderActions)
- scenario: Start dragging across two overlapping paths, then update one of their geometries through the scene API before release. The release replaces both paths with pieces computed from the press-time geometry, discarding the newer edit. The gesture should invalidate the captured plan when the operands change.
- evidence: read
- severity: medium
- size: function
- cause: captured plan committed without revalidation
- confidence: sure

## Snip reaches outside its configured screen radius under nonuniform zoom
- where: packages/path-tools/src/snip/snip.ts:31 (planSnip)
- scenario: With view scale {x: 2, y: 1} and the default 6px reach, click 10 screen pixels horizontally from a vertical stroke between two crossings. The 5-world-unit gap passes the scalar radius of 6, so the stroke is cut even though the click is outside its configured reach.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/snipPath.ts
- size: function
- cause: scalar world radius used for final hit test
- confidence: sure

## Re-showing the same preview path cannot refresh an expired preview
- where: packages/path-tools/src/snip/piecePreview.ts:29 (createPiecePreview)
- scenario: Show a measured path, change the scene by editing an unrelated mark, and show that same path object again after remeasuring. The old version stamp remains and current() still returns null. Showing the measurement from a second scene with the same path object likewise leaves the first scene attached.
- evidence: read
- severity: low
- size: line
- cause: deduplication ignores scene identity and version
- confidence: sure

## Shape Builder keeps rejecting text after the font becomes ready
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:29 (createPlanCache)
- scenario: Select text with an unloaded outline face and an overlapping path, then hover with Shape Builder. The first outline failure is cached as a null plan. Once the face loads, with the same nodes, paint and view scale, the cache key is identical and hovering and clicking still find no faces until the cache is cleared or the inputs change.
- evidence: read
- severity: medium
- size: function
- cause: cache key omits outline readiness and caches pending failures
- confidence: sure

## Snip can edit a derived node whose drawing ignores that edit
- where: packages/path-tools/src/shared/scenePaths.ts:76 (scenePathNodes)
- scenario: Put a mark whose shape is computed with derivePath above an ordinary stroke, with a stored editable path as well. The stored path qualifies as a Snip target and can be rewritten while the derived drawing remains intact. The eligible-stroke scan should exclude geometry owned by a derivation, as Slice's leaf scan does.
- evidence: read
- severity: medium
- size: function
- cause: path eligibility checks visibility and lock state only
- confidence: likely

## Spiro misses a press directly on a straight span
- where: packages/path-tools/src/spiro/spiroInsertPoint.ts:44 (spiroInsertAt)
- scenario: In path edit, press at x=50 on a 200px straight span between (0,0) and (200,0) at unit zoom. The straight-span hit gives t=0.25 by linear projection. Evaluating it as a cubic with collapsed handles gives x=31.25, so the 8px hit check rejects the press and the insert-point drag never starts.
- evidence: read
- severity: medium
- size: function
- cause: linear segment parameter evaluated as cubic parameter
- confidence: sure

## Spiro insert can miss the closest span on screen
- where: packages/path-tools/src/spiro/spiroInsertPoint.ts:38 (spiroInsertAt)
- scenario: With 3x horizontal and 1x vertical zoom, press four world units horizontally from one nearly vertical span and five world units vertically from another nearly horizontal span. The first wins the world-distance search but fails the 8px screen check at 12px. The other span is 5px away and is never tried.
- evidence: read
- severity: medium
- size: function
- cause: nearest span ranked in world units before screen hit test
- confidence: sure

## Warp preview and commit skip a newly loaded outline at a stationary pointer
- where: packages/path-tools/src/warp/warpActions.ts:175 (createWarpDragAction)
- scenario: Drag a fresh warp over a path and text whose face is still loading. Move the control and hold it there until the face loads. A same-position move exits before retargeting, and release commits the path alone. The text would join the warp if the pointer moved to a new coordinate before release.
- evidence: read
- severity: medium
- size: function
- cause: position-only early exit and no final retarget
- confidence: sure

## A small independent move leaves warp controls shared on ordinary large documents
- where: packages/path-tools/src/warp/warpTargets.ts:135 (samePlacement)
- scenario: Warp two paths together near x=4000, then move one path 3 world units and reselect both. For ordinary-sized shapes there the tolerance exceeds four units, so the translated controls are grouped under one handle. Dragging it pulls the translated path's control to the same world point as the unmoved path's, consuming its independent offset.
- evidence: read
- severity: medium
- size: function
- cause: placement tolerance scales with absolute document position
- confidence: sure

## Slice leaves piece selection out of the undoable batch
- where: packages/path-tools/src/slice/slicePaths.ts:83 (slicePaths)
- scenario: Select a path, slice it into pieces, undo, and redo. The first cut selects the pieces through an out-of-batch operands.set call. Redo replays the geometry swaps without that operands change, so it cannot reproduce the selected pieces.
- evidence: read
- severity: medium
- size: line
- cause: selection update occurs after batch commit
- confidence: sure

## Cloth guide lines miss their handles over a horizontal stroke
- where: packages/path-tools/src/warp/warpHandles.ts:112 (guideLines)
- scenario: Select a horizontal open path, activate Cloth Warp, and drag a control from a row other than the first upward. The source box has zero height. The guide samples convert their row parameter to the same source y for every row, and the warp resolves all of them at v=0. The moved handle lies off the guide grid even though it is one of the grid's control points.
- evidence: read
- severity: medium
- fix: packages/geom/src/warp/pathWarp.ts
- size: function
- cause: guide sampling round-trips mesh parameters through a degenerate source box
- confidence: sure

## Shape Builder uses the raw operand list in place of the adapter's filtered selection
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:24 (createPlanCache)
- scenario: A host supplies operands containing a path plus a page-structure mark with a path. The stock Boolean adapter strips page structure from getSelection(), but Shape Builder supplies the raw ids to resolveBooleanOperands. The structure mark can become a face source and be deleted during commit even though Pathfinder excludes it.
- evidence: read
- severity: medium
- size: function
- cause: raw operands override adapter selection filtering
- confidence: likely

## Files read

packages/path-tools/src/shapeBuilder/index.ts
packages/path-tools/src/shapeBuilder/shapeBuilder.ts
packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts
packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts
packages/path-tools/src/shared/handBackOperands.ts
packages/path-tools/src/shared/outlineSession.ts
packages/path-tools/src/shared/scenePaths.ts
packages/path-tools/src/shared/strokeClickTool.ts
packages/path-tools/src/shared/testing/editHarness.ts
packages/path-tools/src/shared/testing/lastOperation.tsx
packages/path-tools/src/shared/testing/outlineScene.ts
packages/path-tools/src/slice/slice.ts
packages/path-tools/src/slice/slicePaths.ts
packages/path-tools/src/slice/slicePendingCut.ts
packages/path-tools/src/slice/slicePendingCutLayer.ts
packages/path-tools/src/slice/useSliceTool.ts
packages/path-tools/src/snip/piecePreview.ts
packages/path-tools/src/snip/snip.ts
packages/path-tools/src/snip/useSnipTool.ts
packages/path-tools/src/spiro/index.ts
packages/path-tools/src/spiro/spiroCommands.ts
packages/path-tools/src/spiro/spiroInsertPoint.ts
packages/path-tools/src/spiro/spiroMarkers.ts
packages/path-tools/src/spiro/spiroPreset.ts
packages/path-tools/src/spiro/spiroPreviewLayer.ts
packages/path-tools/src/spiro/spiroRepresentation.ts
packages/path-tools/src/spiro/spiroShape.ts
packages/path-tools/src/spiro/useSpiroTool.ts
packages/path-tools/src/toolSets.ts
packages/path-tools/src/tug/tugPath.ts
packages/path-tools/src/tug/useTugTool.ts
packages/path-tools/src/warp/pathWarp.ts
packages/path-tools/src/warp/useWarpTool.ts
packages/path-tools/src/warp/warpActions.ts
packages/path-tools/src/warp/warpHandles.ts
packages/path-tools/src/warp/warpParams.ts
packages/path-tools/src/warp/warpSelection.ts
packages/path-tools/src/warp/warpSettingsForm.ts
packages/path-tools/src/warp/warpTargets.ts

<!-- done: 12 findings, files read: 39 -->
