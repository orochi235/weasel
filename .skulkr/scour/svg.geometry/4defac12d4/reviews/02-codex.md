## Rotating an object-bounding-box radial gradient off axis makes its ellipse circular
- where: packages/svg/src/geometry/paintThroughMatrix.ts:86 (boundsThroughMatrix)
- scenario: Import a 120×40 rectangle with a default objectBoundingBox radial gradient and rotate it 30° about the origin. The turn requires conversion out of bounds units. paintToLocalUnits collapses the ellipse to a circle with the normalized diagonal as its scale, and needsFrame declines to keep the transform because the turn is uniform. Re-export draws a circle where the SVG drew a tilted ellipse.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/read/parseLeaf.ts
- size: design
- cause: converting the bounding-box paint to a circular user-space radius before preserving its affine frame
- confidence: sure

## Baking a group transform approximates a held radial gradient even when the path keeps its frame
- where: packages/svg/src/geometry/paintThroughMatrix.ts:136 (heldIn)
- scenario: Put an exported framed path with a world-space radial fill and a normal stroke inside an SvgGroupNode scaled 2× horizontally. The exported fill is held at identity in document coordinates. Baking the group composes its scale into the held map, then heldIn settles the map into one radius and replaces it with identity. The path still has a stroke frame, but serialization now draws a circular gradient where the group scale should stretch it into an ellipse.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/geometry/bakeTransforms.ts, packages/svg/src/unpack/draftPaint.ts
- size: design
- cause: discarding the held paint's affine map during settlement
- confidence: sure

## Baking a mirror moves a rectangular stroke’s trim, dashes, and per-corner widths
- where: packages/svg/src/geometry/framedPath.ts:74 (contentThrough)
- scenario: Pass a 100×40 RectPath with a stroke trimmed to its first 20 units under a group with transform [-1,0,0,1,0,0] to svgNodesToKitDrafts. The visible segment should run from x=0 to x=-20. transformPath normalizes the mirrored rect to start at x=-100 and draw to the right, so the trim appears at the opposite end. A dashed or per-vertex stroke also uses that new anchor order.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: normalizing a rectangle before preserving the traversal its stroke uses
- confidence: sure

## Uneven group scaling moves the cut on a screen-width trimmed stroke
- where: packages/svg/src/geometry/bakeTransforms.ts:76 (bakePath)
- scenario: Draft a horizontal path from (0,0) to (100,0) with width { px: 1 } and a trim starting at { length: 20 }, inside a group scaled 4× horizontally. Writing the original SVG cuts at world x=80. Baking for drafts keeps no frame and scales the trim by the uniform factor 2, so the cut lands at x=40. The width should stay pinned while the cut follows its original point.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/trimmedStroke.ts
- size: function
- cause: scaling a path distance by the matrix’s mean scale instead of remapping the cut along the path
- confidence: sure

## Uneven group scaling redraws unframed rounded corners with the wrong shape
- where: packages/svg/src/geometry/framedPath.ts:74 (contentThrough)
- scenario: Draft a fill-only polygon with a rounded 20-unit corner inside an SvgGroupNode scaled 4× horizontally. Its SVG outlines the local corner before scaling it, so the corner spans 80×20 in the document. Baking uses transformPath without expandCorners, scales the editable radius to 40, and redraws a circular corner on the stretched anchors.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: keeping an editable scalar corner radius through a non-uniform bake
- confidence: sure

## A painted group can pass validation at its edited box and then reopen at its old box
- where: packages/svg/src/geometry/groupBox.ts:49 (groupBoxParts)
- scenario: Export a painted group with pose transform [2,0,0,1] and a solid border, then translate only its box path 20 units in an SVG editor. The group's pose metadata remains at the original position. The metadata pose fails the box comparison, but the framed box's own pose passes. The returned group still carries the original pose metadata, and visitGroup gives it priority over the validated pose. The background and border reopen at their original position.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftWalk.ts
- size: line
- cause: applying pose metadata after box validation rejected it
- confidence: sure

## Matching infinities fail the painted-box comparison
- where: packages/svg/src/geometry/writtenAlike.ts:14 (close)
- scenario: Draft a marked group whose border has per-vertex widths and varyingWidthJoinThreshold: Infinity to keep the requested joins. The reconstructed border carries the same threshold, but Infinity minus Infinity is NaN, so the unchanged box fails comparison and remains a separate path instead of becoming the group's border. A finite threshold compared to Infinity also gives the opposite error because the difference and tolerance are both Infinity.
- evidence: read
- severity: low
- fix: packages/svg/src/geometry/writtenAlike.ts
- size: line
- cause: using relative subtraction for non-finite values
- confidence: sure

## Baking a positive group scale leaves a box-anchored pattern’s tiles unscaled
- where: packages/svg/src/geometry/paintThroughMatrix.ts:72 (needsBox)
- scenario: Draft an SvgPathNode filled by a bounds-unit image pattern with 10-unit tiles inside an SvgGroupNode scaled 2×. The original drawing scales the tiles to 20 units along with the shape. needsBox declares the axial positive scale safe for this paint, and boundsThroughMatrix returns the pattern unchanged. The draft places 10-unit tiles inside the larger box.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/bakeTransforms.ts
- size: function
- cause: treating a box-relative origin as if it made the tile geometry relative too
- confidence: sure

## A singular SVG transform leaves text and images visible at full size
- where: packages/svg/src/geometry/placeBox.ts:103 (placeNode)
- scenario: Import an SVG with a normal image or text label under a group with transform="translate(100 100) scale(0)". The SVG renders no image or text there. The parser moves the node's center to (100,100) and leaves its size and font metrics intact, so the supposedly collapsed content appears at full size in the draft and in re-export.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/readImage.ts, packages/svg/src/textRead/readText.ts, packages/svg/src/geometry/bakeTransforms.ts
- size: design
- cause: representing a singular transform as a translation of the original full-size box
- confidence: sure

## A wide group can silently pull a vertically shifted clip back to its box
- where: packages/svg/src/geometry/framedPath.ts:131 (outlineIn)
- scenario: In a marked painted group with an upright box 100,000 units wide and 10 units high, move its content clip down 0.8 units in an SVG editor. outlineIn uses the box width to allow one unit of error on the y coordinate, so groupBoxParts accepts the clip and keeps the original pose. The kit fits the clip path to that pose and moves it back up, erasing a shift equal to 8% of the clip height.
- evidence: read
- severity: low
- fix: packages/svg/src/geometry/groupBox.ts
- size: function
- cause: applying one tolerance derived from the largest box dimension to both axes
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

<!-- done: 10 findings, files read: 11 -->
