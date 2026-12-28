## Skewing a rectangular bounds radial gradient permanently circularizes it before frame recovery
- where: packages/svg/src/geometry/paintThroughMatrix.ts:87 (boundsThroughMatrix)
- scenario: Parse a 100×40 rect with a default objectBoundingBox radial gradient under skewX(20), then serialize it. The skew takes the bounds gradient through paintToLocalUnits, which substitutes a circle based on the normalized diagonal. The writer can undo the skew but only recovers that circle as user-space paint on the original rect. The SVG should draw an ellipse with radii 50 and 20 in the rect's own frame before applying the skew.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/framedPath.ts, packages/svg/src/read/parseLeaf.ts
- size: design
- cause: framed paint round-trips through a lossy conversion to local units
- confidence: sure

## SVG number lists accept malformed decimals without a separator
- where: packages/svg/src/geometry/transform.ts:36 (readNumbers)
- scenario: Import a shape with transform="translate(10.5.5)" or an SVG with viewBox="0 0 100.5.5". The scanner splits the malformed decimal at the second dot and supplies the required arity, so it moves the shape or sets the viewport. These number lists require comma or whitespace separators and should be rejected. The separator elision allowed in path data does not apply here.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path-data tokenization applied to attribute number lists
- confidence: sure

## Baking a scaled subgroup can leave its stroke inherited at the outer group's width
- where: packages/svg/src/geometry/bakeTransforms.ts:32 (bake)
- scenario: Pass svgNodesToKitDrafts an outer group with a solid width-2 stroke, an inner group with transform [3,0,0,3,0,0] and its width-2 stroke marked inherited, and an inheriting path inside. The bake changes the inner stroke and the path's stroke to width 6 but leaves their inheritance flags. The draft walk substitutes inheritance for each scaled stroke, so the path draws with the outer group's width 2. The same hierarchy written to SVG and parsed back keeps width 6 because the parser makes a stroke scaled by an element's own transform explicit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inheritance flags survive a transform that changes the inherited stroke
- confidence: sure

## A far-from-origin clip can be snapped to a different painted group box
- where: packages/svg/src/geometry/framedPath.ts:131 (outlineIn)
- scenario: In a marked painted group with a 10×10 box at x=100000, edit its content clip so its left edge stays at x=100000 and its right edge moves from 100010 to 100009.5. The 0.5 width change passes the tolerance of 1 derived from x. The group-box reader then merges the edited clip into the painted group's pose and the outline is fitted back to width 10, undoing the edit. The group-box check should see that the two boxes differ and retain the edited clip independently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: size comparison tolerance grows with absolute position
- confidence: sure

## A baked mirror moves the start of a rectangle's dashed stroke
- where: packages/svg/src/geometry/framedPath.ts:74 (contentThrough)
- scenario: Give svgNodesToKitDrafts a group with transform [-1,0,0,1,100,0] and a rectangular path of width 10 and height 5 with a [3,2] dash. transformPath normalizes the mirrored rect back to an axis-aligned RectPath, so its stroke restarts at the new top-left and runs clockwise. The SVG stroke starts at the mapped original top-left, now top-right, and runs counterclockwise. The first dash on the top edge should occupy x=97 through 100, but the baked path puts that dash at x=90 through 93.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rect normalization discards the path's transformed start and winding
- confidence: sure

## Matching infinite join thresholds prevent a painted group from being reconstructed
- where: packages/svg/src/geometry/writtenAlike.ts:14 (close)
- scenario: Round-trip a painted group with a variable-width border and varyingWidthJoinThreshold set to Infinity to allow any taper. The private stroke attributes write and read Infinity, as exercised by strokeOutlineSvg.roundTrip.test.ts. When groupBoxParts regenerates the border for comparison, the two equal thresholds fail close because Infinity minus Infinity is NaN. The painted group stays split into a separate path and content group instead of retaining an editable border on one group.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tolerance comparison omits exact numeric equality
- confidence: sure

## A world-sized marker loses its stretch on a non-scaling stroke
- where: packages/svg/src/geometry/framedPath.ts:59 (needsFrame)
- scenario: Import a horizontal path under scale(4,1) with vector-effect="non-scaling-stroke" and a square marker defined with markerUnits="userSpaceOnUse". The pinned shaft width correctly stays constant, but the marker must still be four times as wide in x as in y. The pin makes needsFrame ignore the stroke when its paint is solid. The importer bakes the path and carries only the uniform marker scale of 2, so the marker stays square.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/parseLeaf.ts, packages/svg/src/references/readMarkers.ts
- size: design
- cause: frame selection considers shaft width and paint but omits world-sized heads
- confidence: likely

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

<!-- done: 7 findings, files read: 11 -->
