## Baking a nested scale can discard the scaled inherited stroke
- where: packages/svg/src/geometry/bakeTransforms.ts:32 (bake)
- scenario: Pass svgNodesToKitDrafts a group with a solid stroke of width 2 containing a scale(3) subgroup and a path that inherits the stroke. The subgroup and path both hold the resolved width 2 and inherits.stroke. Baking makes their stored width 6, but drafting keeps the inheritance chain, so both resolve to the outer group's width 2. The path should have width 6 after baking.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: inheritance retained when a subgroup scales the inherited stroke
- confidence: sure

## A skewed object-bounding-box radial gradient loses its original coordinate system even when the path keeps a frame
- where: packages/svg/src/geometry/framedPath.ts:74 (contentThrough)
- scenario: Write and read a 120-by-40 rectangle filled with a default objectBoundingBox radial gradient and transformed by skewX(30). The path keeps the skew, but the forward paint conversion replaces the original elliptical gradient with a local circle using the box's normalized diagonal. The inverse conversion on write recovers that circle and applies the skew to it, so the SVG gradient before skew is now circular instead of having the rectangle's aspect ratio.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/geometry/paintThroughMatrix.ts, packages/svg/src/read/parseLeaf.ts
- size: design
- cause: lossy bounds-to-local conversion before storing framed paint
- confidence: sure

## A marked group can accept a visibly different clip box at ordinary map coordinates
- where: packages/svg/src/geometry/framedPath.ts:131 (outlineIn)
- scenario: A marked 100-unit group positioned at x=1000000 has its content clip edited to move five units to the right. The box check accepts an error of up to ten units on every axis and returns the original pose. groupBoxParts therefore rejoins the marked group even though the clip needs its own box, and the scene outline is fitted to the original box.
- evidence: read
- severity: low
- fix: packages/svg/src/geometry/framedPath.ts
- size: line
- cause: shared relative tolerance based on the largest coordinate
- confidence: likely

## Mirroring a rectangular path moves the start of its stroke trim
- where: packages/svg/src/geometry/framedPath.ts:73 (contentThrough)
- scenario: Unpack a group with scale(-1, 1) containing a 100-by-50 RectPath with a stroke trimmed from the start to { length: 20 }. The transformed path is still a RectPath, normalized to start at its new left corner, so the first 20 units draw from the left toward the right. The reflected original starts at the right corner and draws toward the left. Anchor widths and dash phase also follow the wrong traversal.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts
- size: function
- cause: rectangle normalization resets its stroke traversal
- confidence: sure

## Baking a skew redraws editable corners with the wrong curvature
- where: packages/svg/src/geometry/framedPath.ts:73 (contentThrough)
- scenario: Pass svgNodesToKitDrafts a skewed group containing an unstroked solid polygon with a 10-unit rounded corner. The path keeps no frame and transformPath defaults to carrying its editable radius, so the corner is rounded again in the skewed geometry. The resulting curve should be the original rounded corner transformed by the skew.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts
- size: function
- cause: default corner transform used even when the affine frame is discarded
- confidence: sure

## Wrapping a framed path severs inherited paint animation
- where: packages/svg/src/geometry/framedWrite.ts:22 (inFrameGroup)
- scenario: Serialize an animated SVG containing a group whose stroke-width changes from 2 to 12 and an unevenly scaled path that inherits its stroke. Wrapping removes the path's inheritance flag, so the writer emits a local stroke width that overrides the animation on the original group. The animated framing walk also stops passing group stroke-width samples to the wrapped leaf.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedWrite.ts, packages/svg/src/animate/framing.ts
- size: design
- cause: the same flag records paint inheritance and controls emission of static attributes
- confidence: sure

## Comparing a group box rejects identical infinite join thresholds
- where: packages/svg/src/geometry/writtenAlike.ts:70 (alike)
- scenario: Reimport a painted group with a varying-width border and varyingWidthJoinThreshold set to Infinity, the supported setting that prevents threshold-triggered bevels. The SVG stroke metadata preserves Infinity, but the reconstructed box and parsed box compare unequal because Infinity minus Infinity is NaN. The marked box and content stay separate instead of reopening as the original group.
- evidence: read
- severity: low
- fix: packages/svg/src/geometry/writtenAlike.ts
- size: line
- cause: numeric comparison only checks the difference
- confidence: sure

## A positive group scale leaves bounds-anchored patterns at their old tile size
- where: packages/svg/src/geometry/paintThroughMatrix.ts:68 (needsBox)
- scenario: Unpack a group scaled by 2 whose rectangle has a bounds-anchored dots fill with an 8-unit tile and a 3-unit x origin offset. The rectangle doubles in size, but the pattern remains anchored 3 units from its resized box with 8-unit repeats. Applying the group transform to the drawn pattern should double both lengths.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/paintThroughMatrix.ts
- size: line
- cause: patterns share the axis-aligned fast path for normalized gradient fractions
- confidence: sure

## An uneven scale moves the trim endpoint of a screen-width stroke
- where: packages/svg/src/geometry/framedPath.ts:59 (needsFrame)
- scenario: Unpack a group scaled by (2, 1) containing a path that goes 100 units right then 100 down, stroked at { px: 3 } and trimmed at end: 0.5. Before the transform the trim ends at the bend. Since the solid stroke's width is screen-pinned, the frame is discarded and the same fraction now ends after 150 of the 200 horizontal units. The width should stay screen-pinned and the trim should still end at the transformed bend.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/export/kitLeaf.ts
- size: function
- cause: the frame decision considers width and paint but omits trim measurement
- confidence: sure

## Baking and directly writing a group disagree on where an unstated-units gradient lands
- where: packages/svg/src/geometry/paintThroughMatrix.ts:34 (fillThroughMatrix)
- scenario: Create an SvgNode group translated 100 units right, with a rectangle and a linear-gradient paint whose from.x and to.x are 0 and 50 and whose units are omitted. Direct serialization writes userSpaceOnUse and the group transform puts the stops at 100 and 150. Unpacking the equivalent node tree bakes the transform into the rect without moving these coordinates, so the same input tree produces a different gradient placement.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/paintThroughMatrix.ts, packages/svg/src/unpack/draftPaint.ts
- size: function
- cause: the SVG writer and geometry mapper use different defaults for unstated paint units
- confidence: sure

## A moved group background passes the fallback box check but reopens at its old position
- where: packages/svg/src/geometry/groupBox.ts:43 (groupBoxParts)
- scenario: Export a group with a rectangular background, a child, and scene box metadata. In an SVG editor move only the background path 20 units right, leaving the child and metadata alone. The stated-pose comparison fails and the box's own pose passes, so the group is collapsed. visitGroup then prefers the old metadata pose over the accepted box pose, and the background jumps back on import.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/groupBox.ts, packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: the caller overrides the fallback pose that validated the box
- confidence: sure

## Files read

packages/svg/src/geometry/bakeTransforms.ts
packages/svg/src/geometry/framedPath.ts
packages/svg/src/geometry/framedWrite.ts
packages/svg/src/geometry/groupBox.ts
packages/svg/src/geometry/metricScale.ts
packages/svg/src/geometry/paintThroughMatrix.ts
packages/svg/src/geometry/pathNode.ts
packages/svg/src/geometry/placeBox.ts
packages/svg/src/geometry/transform.ts
packages/svg/src/geometry/userScale.ts
packages/svg/src/geometry/writtenAlike.ts

<!-- done: 11 findings, files read: 11 -->
