## Shape highlighting fills the empty interior of closed stroke-only shapes
- where: packages/editing/src/chrome/shapeHighlight.ts:77 (inkCommandOf)
- scenario: Select a closed rectangle with a stroke and no fill, with shape following enabled. Both dilation and subtraction draw an artificial fill, so the highlight never follows the stroke's inner edge and treats a lower selected shape in the hollow interior as covered.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: path closure substitutes for actual fill
- confidence: sure

## An inner-aligned stroke never masks an outline behind it
- where: packages/editing/src/chrome/outlineMask.ts:60 (occludersOf)
- scenario: Put an unfilled rectangle with an 8-pixel inner stroke above a selected shape whose outline crosses that stroke. The stroke has zero outset, so the rectangle is skipped and the outline remains visible over the stroke.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: outward reach used as a test for any stroke ink
- confidence: sure

## Outline masks use scene order even when the view reverses two layers
- where: packages/editing/src/chrome/outlineMask.ts:49 (occludersOf)
- scenario: Overlap shapes on two layers and reverse the layers in one view with layerOrder. The mask still treats the scene's later shape as the occluder, even in the view where it is behind the selected shape. The mask cache also keys on layer membership without order.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/drawEnvelope.ts
- size: design
- cause: view paint order reduced to a visibility predicate
- confidence: sure

## A mask can keep using an occluder's old position during a preview
- where: packages/editing/src/chrome/outlineMask.ts:152 (createOutlineMasker)
- scenario: Draw a selected stationary rectangle under a later rectangle whose pose is supplied by the overlay's getPose callback. Change the later rectangle's preview pose to move it off the outline without updating the stored scene. A fresh mask would read the changed pose, but the cache still returns the old clip because scene version, overrides and selected bounds are unchanged.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/overlay.ts
- size: function
- cause: occluder pose source omitted from mask invalidation
- confidence: sure

## Unequal view scales can leave an overlapping occluder outside the mask search
- where: packages/editing/src/chrome/outlineMask.ts:155 (createOutlineMasker)
- scenario: With view scale x=1 and y=4 and an 8-pixel shape outline, place a later filled rectangle 6 world units past the right edge. The outline reaches it on screen, but the search grows the selected bounds by only 4.5 world units and omits the rectangle.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: function
- cause: mean zoom used for a conservative world-space search extent
- confidence: sure

## Shape outline width is capped at a smaller value on high-DPR displays
- where: packages/editing/src/chrome/shapeOutlinePass.ts:50 (createShapeOutlinePass)
- scenario: Request a 16 CSS-pixel unbroken outward outline at DPR 3. The pass asks dilate for 48 device pixels, which the renderer clamps to 32. The visible outline is about 10.7 CSS pixels wide even though the requested width is supported by the traced stroke path.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeHighlight.ts
- size: function
- cause: dilation chosen without checking its device-pixel radius limit
- confidence: sure

## The dilation path drops explicit outline joins
- where: packages/editing/src/chrome/shapeHighlight.ts:24 (growsInk)
- scenario: Set follow to shape and request an unbroken outer outline with join set to miter on a sharp polygon. The outline has rounded corners from dilation. Adding a dash switches to the tracing path, which passes the requested join through to the stroke renderer.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: line
- cause: dilation eligibility ignores geometric stroke options
- confidence: sure

## Chrome omits the current pose when asking for a pose-dependent derived path
- where: packages/editing/src/chrome/selectionPose.ts:51 (boxReader)
- scenario: Supply a scene whose derivedPathOf computes a path from the optional pose argument, and supply an in-flight pose to the selection layer. Core's drawn-bounds reader passes that pose, but the leaf scene wrapper discards it, so the box measures the path at the stored pose. The shape outline likewise requests the derived path by id alone despite having already read the effective pose.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: line
- cause: preview pose omitted at the derived-path lookup
- confidence: sure

## An empty handle selection suppresses an explicitly supplied outline selection
- where: packages/editing/src/chrome/overlay.ts:197 (buildSelectionLayer)
- scenario: Give the overlay getSelection returning an empty list for the handle pass and getOutlineIds returning a live node id. Draw returns before consulting getOutlineIds. The same happens when getSuppressedIds contains the synthetic handle id but leaves the explicitly outlined members unsuppressed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handle selection emptiness exits both rendering passes
- confidence: sure

## The resize cursor fallback points along the local axis after rotation
- where: packages/editing/src/chrome/affordances/cornerResize.ts:143 (resizeCursor)
- scenario: Hover the right midpoint of a rectangle rotated 90 degrees in a browser that falls back from the cursor image. The edge resizes vertically and the glyph is turned vertically, but the fallback is ew-resize.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback keyed to the unprojected anchor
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

<!-- done: 10 findings, files read: 16 -->
