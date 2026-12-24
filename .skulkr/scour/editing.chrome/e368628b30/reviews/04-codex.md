## Shape-following outlines fill the holes of stroke-only shapes
- where: packages/editing/src/chrome/shapeHighlight.ts:77 (inkCommandOf)
- scenario: Select a closed rectangle with fill set to null and a visible stroke. The dilation source and the cut both fill the entire rectangle because the path is closed, so the outline only follows the outside of its ink. The inside edge of the stroke disappears from the outline, and another selected shape inside the empty rectangle is treated as covered.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: closure substituted for fill state
- confidence: sure

## Shape-following dilation ignores the selection stroke's trim
- where: packages/editing/src/chrome/shapeHighlight.ts:22 (growsInk)
- scenario: Configure a shape-following outline with trim.end set to 0.5 on a filled rectangle. The default outer alignment with no dash chooses dilation, which uses only width and paint and draws the entire outline. Adding a dash switches to the tracing branch and passes trim through to the renderer.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: line
- cause: dilation eligibility ignores trim
- confidence: sure

## Stroke-only occluders with inner alignment leave the selection outline visible through them
- where: packages/editing/src/chrome/outlineMask.ts:60 (occludersOf)
- scenario: Put a stroke-only rectangle with an 8-unit inner stroke above a selected shape whose outline crosses that stroke. The stroke contributes zero outward reach, so the rectangle is skipped entirely even where its inner band covers the selection.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: outward reach used as stroke presence
- confidence: sure

## Outline masking hides the outline in the gaps of an occluder's dashes
- where: packages/editing/src/chrome/outlineMask.ts:66 (occludersOf)
- scenario: Put a dashed, unfilled line over a selected edge at a dash gap. The mask builds its coverage using inkBand, which strips the dash and creates a solid ribbon, so the outline is hidden where no foreground stroke is drawn.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: undashed selection geometry reused as occluder ink
- confidence: sure

## A moving foreground node can leave a stale outline mask
- where: packages/editing/src/chrome/outlineMask.ts:152 (createOutlineMasker)
- scenario: Draw a masked outline on an unchanged rear shape while the draw envelope previews a move of a foreground shape across it. The foreground pose changes through the canvas's gesture preview source, but the selected area, scene version and scene override generation can all stay fixed. The cached mask keeps hiding the old area or stays empty until the move commits.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/overlay.ts, packages/editing/src/chrome/shapeOutlinePass.ts
- size: function
- cause: cache key omits gesture preview state
- confidence: sure

## Split mask draws introduce outlines inside overlapping selected ink
- where: packages/editing/src/chrome/outlineMask.ts:200 (maskedOutlineCommands)
- scenario: Select two overlapping filled rectangles, enable a shape mask, and cover part of just one rectangle with a later unselected shape. The two selected rectangles are drawn in separate dilation and cut groups, so the covered rectangle's outline can run across the interior of the other selected rectangle wherever the clip allows it. With the mask off the shared cut removes that interior outline.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts, packages/editing/src/chrome/shapeHighlight.ts
- size: design
- cause: mask partitions both outline sources and shared cut ink
- confidence: sure

## Shape masking can miss foreground ink under nonuniform zoom
- where: packages/editing/src/chrome/shapeOutlinePass.ts:42 (createShapeOutlinePass)
- scenario: Zoom a view to scale x=1 and y=4, then place a foreground rectangle beside a selected vertical edge so that it overlaps only the far side of a wide screen-pixel outline. The mask's world-space search margin divides the outline width by the mean scale, making its horizontal margin smaller than the actual dilation. The foreground rectangle can therefore be culled while it overlaps the painted outline.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/outlineMask.ts
- size: function
- cause: one mean scale used for both search extents
- confidence: sure

## Explicit outline IDs disappear when the handle selection is empty
- where: packages/editing/src/chrome/overlay.ts:197 (buildSelectionLayer)
- scenario: Use createSelectionOutlineLayer with getSelection returning an empty array and getOutlineIds returning an existing node with bounds. The draw returns before consulting getOutlineIds, so the explicitly requested outline is absent. Suppressing all of the handle selection also causes the early return for independent outline IDs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared early return depends on handle IDs
- confidence: sure

## The resize cursor fallback keeps the unrotated axis
- where: packages/editing/src/chrome/affordances/cornerResize.ts:143 (resizeCursor)
- scenario: Hover a side handle of a rectangle rotated by 90 degrees when the browser rejects the image cursor. The computed glyph points vertically, but the CSS fallback is ew-resize, so the cursor indicates horizontal motion even though the handle's local horizontal axis is vertical on screen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback resolved from local anchor only
- confidence: sure

## The rotation badge paints beyond its grab square
- where: packages/editing/src/chrome/rotationBadge.ts:27 (rotationHandleCommands)
- scenario: Use an upright selection with a rotation badge far enough above it to clear the rotation band, such as rotationHandle.distance set to 100. The arc's apex is one handle size from the badge center, and half its stroke width extends beyond that point. A press on that painted outer portion misses the grab square, whose half-extent is exactly one handle size.
- evidence: read
- severity: low
- fix: packages/editing/src/chrome/selectionChrome.ts, packages/editing/src/chrome/overlay.ts
- size: function
- cause: grab extent omits arc stroke and arrowhead overhang
- confidence: sure

## Open silhouettes with visible fill can fall back to a box
- where: packages/editing/src/chrome/shapeOutline.ts:130 (inkReachOf)
- scenario: Select a filled SVG triangle authored with three vertices and no close command, with no stroke. The fill implicitly closes the subpath and paints a triangle, but the outline pass classifies it as open and returns null because the outward stroke reach is zero. It draws the bounds rectangle instead of following the filled triangle. The same rejection omits this triangle when it should mask an outline behind it.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeHighlight.ts, packages/editing/src/chrome/outlineMask.ts
- size: function
- cause: open stroke topology used to reject filled ink
- confidence: sure

## Files read

packages/editing/src/chrome/affordances/cornerResize.ts
packages/editing/src/chrome/affordances/rotateCursor.ts
packages/editing/src/chrome/affordances/rotationHandle.ts
packages/editing/src/chrome/edgeCarry.ts
packages/editing/src/chrome/handleCommands.ts
packages/editing/src/chrome/outlineMask.bench.ts
packages/editing/src/chrome/outlineMask.ts
packages/editing/src/chrome/overlay.ts
packages/editing/src/chrome/rotationBadge.ts
packages/editing/src/chrome/rotationHandleGeometry.ts
packages/editing/src/chrome/selectionChrome.ts
packages/editing/src/chrome/selectionPose.ts
packages/editing/src/chrome/shapeHighlight.ts
packages/editing/src/chrome/shapeOutline.bench.ts
packages/editing/src/chrome/shapeOutline.ts
packages/editing/src/chrome/shapeOutlinePass.ts

<!-- done: 11 findings, files read: 16 -->
