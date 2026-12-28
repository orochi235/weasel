## A transformed nested group can erase its inherited bounds gradient
- where: packages/svg/src/geometry/bakeTransforms.ts:29 (bake)
- scenario: Add a nested group between the skewed group and the inheriting rectangle in bakedScale.test.ts. Give the nested group the inverse skew and let both descendants inherit the bounds fill. The nested group's composed transform is identity, so its early return leaves the rectangle's inherits.fill set. The outer group deletes its declaration and only clears the immediate nested group's inheritance flag. If the nested group has no stored fill of its own, the serialized rectangle omits its fill attribute and defaults to black instead of the gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint declaration removal stops at immediate children
- confidence: sure

## A moved group background snaps back to the box in stale scene metadata
- where: packages/svg/src/geometry/groupBox.ts:43 (groupBoxParts)
- scenario: Take the unclipped painted group in groupBox.test.ts, give it an explicit scene box as in framedBox.test.ts, and move only its background rectangle 20 units right in the SVG. The comparison at the metadata pose fails, but the comparison at the rectangle's own pose succeeds and removes the standalone rectangle. draftWalk then prefers the stale metadata pose over the recovered box pose, so the background is painted at its original location and the edit disappears.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: function
- cause: the selected box pose is discarded when metadata is present
- confidence: sure

## A small edit to a distant painted box is accepted as writer rounding
- where: packages/svg/src/geometry/writtenAlike.ts:14 (close)
- scenario: Move the background rectangle of a marked group box at x=100000 and width 20 by 0.5 units right, leaving the explicit scene box unchanged. The geometry comparison accepts the changed x because it allows about one unit of error there. The original metadata pose passes, and the resulting group background loses the edit even though six-decimal output and float32 at that coordinate distinguish the two positions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison tolerance grows with absolute position
- confidence: sure

## A skewed painted group with an inside border reimports with a separate background group
- where: packages/svg/src/geometry/framedWrite.ts:43 (frameGroupXml)
- scenario: Export a painted group with pose transform [2, 0, 0.5, 1] and a numeric inside-aligned border. The box path has a frame and the aligned border is written as a sibling outline. frameGroupXml creates an unmarked transform group around both paths. The reader can recover the outlined stroke, but retains the outer group, so groupBoxParts sees a group where the first child must be a path. Even an unedited export no longer imports as one group with its own background and border.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/parse.ts, packages/svg/src/geometry/groupBox.ts
- size: function
- cause: the frame wrapper has no round-trip identity
- confidence: sure

## A skewed non-square rectangle loses the shape of its bounding-box radial gradient
- where: packages/svg/src/geometry/paintThroughMatrix.ts:87 (boundsThroughMatrix)
- scenario: Parse and serialize a 100 by 20 rectangle filled by an ordinary objectBoundingBox radial gradient and transformed by skewX(30). SVG first makes the gradient elliptical in the rectangle's own box. The bounds conversion replaces that ellipse with a circle whose radius uses the box diagonal. needsFrame retains the skew, but framedContentOf can only recover the substituted circle. The exported gradient therefore has different bands even with the original transform restored.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/read/parseLeaf.ts
- size: design
- cause: lossy bounds-to-local paint conversion before unframing
- confidence: sure

## A world-space radial gradient on skewed text is stretched by export
- where: packages/svg/src/geometry/paintThroughMatrix.ts:102 (documentPaintThrough)
- scenario: Export a text node with a world-space radial fill and pose transform [2, 0, 0, 1]. The canvas leaves the gradient circular in world space. The text exporter uses documentPaintThrough to counteract the text's frame, but the helper only adjusts the radius by the inverse transform's mean scale. The SVG text transform then stretches that circle into a 2:1 ellipse. An inverse gradient transform would keep the bands circular in world space.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/kitLeaf.ts, packages/svg/src/export/painterLeaf.ts, packages/svg/src/paint/gradients.ts
- size: design
- cause: inverse affine paint placement only stores a scalar radius
- confidence: sure

## Baking a reflected rectangle moves the start of its dash pattern
- where: packages/svg/src/geometry/framedPath.ts:74 (contentThrough)
- scenario: Bake a group with matrix [-1, 0, 0, 1, 40, 0] around the 40-by-20 RectPath from bakedScale.test.ts, using a world-width stroke and dash [15, 10]. Before baking, SVG moves the rectangle's start to the upper-right and traces the top edge to the left. After baking, transformPath returns a normalized RectPath, whose start is the upper-left and whose first edge runs right. The bounds remain correct, but the dash pattern starts at the wrong corner. A polygon retaining the mapped vertex order preserves the stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rectangle normalization discards the mapped traversal order
- confidence: sure

## Baking a stretch shifts the cut of a screen-width stroke
- where: packages/svg/src/geometry/framedPath.ts:59 (needsFrame)
- scenario: Take a horizontal path from (0,0) to (30,0), stroke it with width { px: 2 } and trim.start { length: 10 }, and put it in a group scaled (4,1). Serialization before baking cuts at local x=10, which the group draws at x=40. Baking discards the frame because the width is pinned and there is no radial paint. It scales the trim length by the geometric mean of 2, giving a cut at x=20. The geometry's trim should stay at the original mapped point while the stroke width stays pinned.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: frame selection ignores trim distances on pinned strokes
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
