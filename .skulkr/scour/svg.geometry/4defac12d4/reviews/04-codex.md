## Nested group scales are lost on inherited solid strokes
- where: packages/svg/src/geometry/bakeTransforms.ts:23 (bake)
- scenario: Pass svgNodesToKitDrafts a group with a solid width-2 stroke and a nested group that inherits that stroke and has transform="scale(3)" in matrix form. Give the nested path the resolved stroke and inherits.stroke as well. The bake scales the nested stroke to 6 but leaves the nested group's inherits.stroke set. The draft walk makes the nested group and path take the outer group's width 2, although the path is now three times as large and should have width 6.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: stale inheritance flags after transform baking
- confidence: sure

## Transform baking leaves the alternate animation path in its old coordinates
- where: packages/svg/src/geometry/bakeTransforms.ts:68 (bakePath)
- scenario: Take the nodes from an SVG import with an animated group starting at scale(0), then put them inside a translated group before passing them to svgNodesToKitDrafts. The collapsed path moves with the wrapper, but the path's unbaked geometry passes through the spread untouched and is forwarded to the draft at its old position. The alternate geometry used when the animation expands must move with the collapsed geometry.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: line
- cause: alternate geometry omitted from coordinate conversion
- confidence: sure

## A transformed bounds-relative radial gradient loses its original gradient space even with a retained frame
- where: packages/svg/src/geometry/paintThroughMatrix.ts:87 (boundsThroughMatrix)
- scenario: Parse an 80-by-20 rectangle with an objectBoundingBox radial fill and transform="skewX(30)", then serialize the parsed nodes. The frame is kept, but the forward paint conversion has already replaced the bounds gradient with a user-space circle using a single radius derived from both box dimensions. Undoing the frame at write time recovers a circle in the original rectangle's coordinates, so applying the skew to that circle produces the wrong gradient contours. The original SVG skews the ellipse created by the rectangle's 4:1 bounding box.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/read/parseLeaf.ts
- size: design
- cause: lossy bounds-to-local radial conversion before frame recovery
- confidence: sure

## A recognized edited group box can be redrawn at its stale metadata position
- where: packages/svg/src/geometry/groupBox.ts:43 (groupBoxParts)
- scenario: Export a painted group, then move only its background rectangle 20 units right in the SVG, leaving the content and scene metadata in place. The original metadata pose fails the comparison, but the rectangle passes at its own pose. The reader collapses the two elements using that result, then visitGroup prefers the stale metadata pose over the validated pose and puts the painted box back where it started.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: group drafting overrides the pose used to validate the painted box
- confidence: sure

## Baking a mirror moves a rectangle's trim to the opposite corner
- where: packages/svg/src/geometry/framedPath.ts:74 (contentThrough)
- scenario: Draft a typed SvgGroupNode with an x mirror and a 100-by-50 RectPath child whose stroke trims to the first quarter of its contour. The rectangle's original top-left becomes the top-right after the mirror, so that quarter should begin on the right and run left. transformPath normalizes the mirrored rectangle to another RectPath, whose contour starts at its new top-left and runs right. The stroke still has the original trim value, so the drawn quarter occupies the wrong part of the rectangle.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: rectangle normalization resets the contour start and direction
- confidence: sure

## Non-scaling stroke width can cause a transform bake to lose the trim endpoint
- where: packages/svg/src/geometry/framedPath.ts:59 (needsFrame)
- scenario: Draft a path that runs 10 units right and then 10 units down, with stroke width { px: 2 } and trim end 0.5, inside a group that doubles x only. No frame is kept and the trim fraction survives unchanged. The drafted stroke stops after 15 units on the horizontal segment, although the halfway point of the original contour was the elbow, which now sits 20 units along.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: screen-pinned stroke width masks trim dependence on path-space distances
- confidence: sure

## Fit-to-viewport scaling treats implicit and explicit bend tolerances differently
- where: packages/svg/src/geometry/metricScale.ts:108 (scalePathEffect)
- scenario: Import a bend-along effect that omits tolerance and one that sets the documented default of 0.5 world units. If both are shrunk to a tenth of their original size, the explicit tolerance becomes 0.05, while the omitted one still resolves to 0.5 when the curves are refitted. The latter permits ten times the fitting error relative to the shape despite the two settings drawing alike before the import.
- evidence: read
- severity: low
- fix: packages/svg/src/geometry/metricScale.ts
- size: line
- cause: world-unit default left implicit when scaling the effect
- confidence: sure

## Writing a framed path blocks inherited fill animation even for a solid color
- where: packages/svg/src/geometry/framedWrite.ts:22 (inFrameGroup)
- scenario: Serialize a group with a red fill and a child path with a frame for its own stroked outline, a resolved red fill, and inherits.fill set. Decorate the parent with a fill animation from red to blue. The frame wrapper removes inherits.fill, so the writer emits red on the path and the parent's animation cannot turn the child blue. A solid inherited fill needs no coordinate conversion to pass through the frame.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedWrite.ts
- size: function
- cause: frame wrapping clears both inheritance flags unconditionally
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

<!-- done: 8 findings, files read: 11 -->
