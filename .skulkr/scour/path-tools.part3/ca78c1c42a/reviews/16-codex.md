## Shape Builder keeps a failed text plan after the font loads
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:29 (createPlanCache)
- scenario: Hover over a selection containing text whose registered outlines are still loading. If planning fails, the cache stores null. Load the outlines without changing the nodes, selection or zoom. The next hover or click has the same key and still gets null, although a fresh plan could use the loaded outlines.
- evidence: read
- severity: medium
- size: function
- cause: cache key omits outline readiness
- confidence: likely

## Showing the same preview path after a scene change leaves it invisible
- where: packages/path-tools/src/snip/piecePreview.ts:29 (createPiecePreview)
- scenario: A caller shows a measured piece, the scene changes elsewhere, and the caller shows the same polygon object after confirming the piece is still valid. The path-identity guard skips updating the saved version, so current() returns null and the layer never redraws the piece.
- evidence: read
- severity: low
- size: line
- cause: preview deduplication ignores scene and version
- confidence: sure

## Slice undo loses which path was selected
- where: packages/path-tools/src/slice/slicePaths.ts:82 (slicePaths)
- scenario: Select a path, cut it into two pieces, then undo. The replacement operands were set after the batch, so the undo entry restores the original node without restoring it as the operand. Redo likewise has no operation selecting the two pieces.
- evidence: read
- severity: medium
- size: line
- cause: selection update outside the undoable batch
- confidence: sure

## Shape Builder undo can restore an earlier canvas selection
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:26 (createPlanCache)
- scenario: A host supplies fixed operands A and B independently of the canvas selection. Hover to build the plan, change the selection from C to D with the keyboard, then click a face. The cached Boolean plan captured C, which its selection op restores on undo instead of D.
- evidence: read
- severity: medium
- size: function
- cause: cached commit captures an unkeyed selection
- confidence: sure

## A pending text outline can miss the final warp after its font has loaded
- where: packages/path-tools/src/warp/warpActions.ts:175 (createWarpDragAction)
- scenario: Drag a plane control over a path and text whose font starts loading on press. Move the control while the font is still loading, pause until it loads, then release at the same location. An unchanged-position move exits before retrying conversion and release commits only the earlier path preview. The resulting edit leaves the selected text behind even though its outlines are now ready.
- evidence: read
- severity: medium
- size: function
- cause: retargeting tied to control displacement
- confidence: sure

## A shared warp can pull an independently moved path back toward its old position
- where: packages/path-tools/src/warp/warpTargets.ts:135 (samePlacement)
- scenario: Warp two small paths together near world x=10000. Move the second path independently by 5 units, reselect both, and drag a control. The absolute world coordinate makes the grouping tolerance larger than the move, so the tools still offer one control group and send its absolute destination to both paths. The second copy's displaced control jumps into alignment with the first.
- evidence: read
- severity: medium
- size: function
- cause: control grouping tolerance grows with distance from world origin
- confidence: sure

## Spiro insertion can start from the wrong contour under unequal zoom
- where: packages/path-tools/src/spiro/spiroInsertPoint.ts:36 (spiroInsertAt)
- scenario: With view scale x=4 and y=1, press near two separated segments away from their endpoints. One segment passes two world units horizontally from the press and the other passes three units vertically from it. World-space nearest picks the first (8 screen pixels), so it supplies the insertion slot even though the other segment is only 3 screen pixels away. With a slightly larger horizontal distance the function declines outright without trying the closer screen-space segment.
- evidence: read
- severity: medium
- size: function
- cause: world-space segment ranking before screen-space reach test
- confidence: sure

## Snipping away a stroke can also delete dependent nodes
- where: packages/path-tools/src/snip/snip.ts:62 (snipPathAction)
- scenario: Snip a stroke with a scene dependent when the snip removes its entire path, such as a closed stroke cut at a single crossing. The plan previews the stroke alone, then the delete op removes its cascade as well. Slice guards against the same removal closure on its candidate path.
- evidence: read
- severity: medium
- size: function
- cause: full-stroke deletion ignores removal closure
- confidence: sure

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

<!-- done: 8 findings, files read: 39 -->
