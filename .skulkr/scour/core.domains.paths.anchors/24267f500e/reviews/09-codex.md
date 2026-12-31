## Explicitly undefined overlay options erase their defaults
- where: packages/core/src/domains/paths/anchorMarkers.ts:58 (pathOverlayStyleOf)
- scenario: A canvas forwards an optional theme value as `{ anchorFill: theme.anchorFill }` and the theme leaves it undefined. The style spread overwrites the resolved fill with undefined and the marker draw command receives it as a solid paint color. The option should fall back to the chrome color, as an omitted option does and as `anchorStroke` already does.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/anchorMarkers.ts
- size: function
- cause: optional fields spread over resolved defaults
- confidence: sure

## Editing a resized degenerate RectPath starts from the wrong outline
- where: packages/core/src/domains/paths/editablePath.ts:66 (classifyPathStorage)
- scenario: A mark stores `rectPath(0, 0, 0, 40)` in data and is resized to a pose 80 units wide. Painting rebases the RectPath directly onto the pose and draws an 80-by-40 rectangle. Path edit converts the stored zero-width rectangle to a polygon first. The polygon rebase cannot scale a zero-width source, so the editable path stays collapsed along its left edge. Its four anchors should be on the visible corners.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/editablePath.ts
- size: function
- cause: rect promoted before the pose-box rebase
- confidence: sure

## A rejected host retarget clears the current path's anchor selection
- where: packages/core/src/domains/paths/pathEditState.ts:167 (createPathEditState.setEditingId)
- scenario: A canvas using createMachinePathEditHost has path A open under a strict path-edit mode with anchors selected. The canvas API asks to open B. The state clears the host's anchors before asking the host to retarget. enterModeOn preserves the strict transaction and leaves A open, so A loses its selection even though the path did not change. createPathEditHost explicitly preserves its anchor selection when a retarget is refused.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditState.ts, packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: selection writes precede confirmation of the host's target
- confidence: sure

## An externally closed and reopened path can recover its old canvas-owned selection
- where: packages/core/src/domains/paths/pathEditState.ts:140 (createPathEditState.shows)
- scenario: A documented PathEditHost supplies editingId and setEditingId and leaves the anchors to the canvas. With path A open and anchors selected, the host switches to B and back to A before the next overlay draw or other read of the canvas-owned state. The canvas never observes B through settle, so A's previous anchors, mark, or marquee can still appear. The state promises to discard them once a different target opens.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditState.ts, packages/core/src/domains/paths/usePathEdit.ts
- size: design
- cause: target transitions observed only by polling
- confidence: sure

## Inserting an anchor into a screen-width taper changes the stroke
- where: packages/core/src/domains/paths/anchorData.ts:36 (carryWidths)
- scenario: Use Girth to set the first anchor of a straight segment to 12 world units while the other still follows a stroke width of `{ px: 4 }`. At unit zoom insert an anchor at the midpoint. It should initially draw 8 units wide to preserve the taper. vertexWidthFallbackOf supplies NaN for the screen-relative width, so blending produces an unset midpoint and the stroke draws it 4 units wide.
- evidence: read
- severity: medium
- fix: packages/paint/src/vertexWidth.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: interpolation loses the view-relative component
- confidence: sure

## A no-color array can become transparent per-anchor colors during an edit
- where: packages/core/src/domains/paths/anchorData.ts:58 (anchorDataPatch)
- scenario: A polygon with an ordinary solid fill and an empty vertexColors array draws the solid fill because the renderer enables vertex colors only for nonempty arrays. A tracked anchor edit treats the empty array as a color source and writes four zero channels per anchor, turning the fill transparent. The same truthiness check affects a stroke's empty vertexColors.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/anchorData.ts
- size: line
- cause: empty array treated as containing authored colors
- confidence: sure

## Anchor edits on stretched rounded paths misassign the authored stroke widths
- where: packages/core/src/domains/paths/editablePath.ts:93 (resolveEditablePathOf)
- scenario: Give a four-anchor path distinct vertex widths, round its second corner, and stretch its rect pose with `transform: [2, 0, 0, 1]`. Painting expands the corner and maps the five resulting width slots back to authored anchors `[0, 1, 1, 2, 3]`. Path edit expands the geometry through pathInWorld but loses that mapping, so even a tracked drag of an unrelated anchor treats the four authored widths as entries on the five expanded anchors. With widths `[2, 4, 6, 8]`, the saved edit uses `[2, 4, 6, 8, NaN]` instead of carrying `[2, 4, 4, 6, 8]`. Per-anchor colors face the same index mismatch.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/domains/paths/anchorData.ts, packages/geom/src/poseFrame.ts
- size: design
- cause: expanded path discards authored-anchor mapping
- confidence: sure

## The shown outline ignores a path-only geometry override
- where: packages/core/src/domains/paths/nodeFrame.ts:132 (shownNodeOf)
- scenario: A rect-posed mark stores a straight line in data.path and receives a bent path via scene.overrides.set, as in overridePath.test.ts and the skin rig. Painting takes the override path. shownNodeOf reads the override's pose and data but omits its path, so editAnchors.getOutlinePath returns the authored straight line for the shown node even while the canvas draws the bend.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/domains/paths/editablePath.ts
- size: function
- cause: shown node read omits geometry override
- confidence: sure

## Files read

packages/core/src/domains/paths/anchorData.ts
packages/core/src/domains/paths/anchorMarkers.ts
packages/core/src/domains/paths/anchorSelectionOp.ts
packages/core/src/domains/paths/anchorUnder.ts
packages/core/src/domains/paths/editablePath.ts
packages/core/src/domains/paths/index.ts
packages/core/src/domains/paths/nodeFrame.ts
packages/core/src/domains/paths/originProjection.ts
packages/core/src/domains/paths/pathEditExtension.ts
packages/core/src/domains/paths/pathEditState.ts

<!-- done: 8 findings, files read: 10 -->
