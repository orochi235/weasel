## A region spanning a page edge shows artwork that the page clips
- where: packages/svg/src/export/regionSvgNodes.ts:58 (regionSvgNodes)
- scenario: Put a rectangle across the right edge of a page and export a region covering both sides of that edge. The walk starts at the rectangle after stripping the page from its roots, so the part outside the page is drawn wherever it still lies inside the export region. The canvas clips that part at the page edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening page roots discards the ancestor clip
- confidence: sure

## Selection bounds are frozen before the selected fonts load
- where: packages/svg/src/export/documentSvg.ts:84 (exportDocumentSvg)
- scenario: Copy a text selection using a registered face that has yet to load and whose ink extends farther from the text box than fallback ink. The export computes its fitted viewBox with fallback metrics, warms the face, then serializes text with the loaded metrics inside the already fixed viewBox. The viewport should fit the ink from the final layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: revision snapshot and pre-warm bounds calculation are coupled
- confidence: sure

## A walk started inside a hidden group shows the selected child
- where: packages/svg/src/export/fromKit.ts:224 (svgNodesFromKit)
- scenario: Export an explicit root naming a visible rectangle under a group flagged hidden. The walk reads the group's paint and frame but ignores its hidden flag, emitting a visible rectangle. The scene treats the child's entire branch as hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subroot initialization drops ancestor visibility
- confidence: sure

## Painter text wraps at its alignment width
- where: packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)
- scenario: Build a text command with textCommandFromRuns, a 100px wrap width and a 300px right-alignment width. The canvas wraps at 100px and aligns each line in 300px. The SVG leaf uses 300px as its sole width and enables wrapping, so text that should span multiple lines can be serialized on one.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/text/src/layout/textPoseLayout.ts
- size: design
- cause: independent wrap and alignment widths collapse to one
- confidence: sure

## Justifying painter text changes the alignment of the last line
- where: packages/svg/src/export/commandLeaves.ts:32 (textLeafOf)
- scenario: A painter returns a text command with justify enabled and right alignment. The canvas right-aligns the final line while justifying wrapped lines. Export replaces right alignment with justify, which uses start alignment on the final line.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/text/src/layout/textPoseLayout.ts
- size: design
- cause: separate justification flag replaces alignment
- confidence: sure

## A framed text node loses its children on document round-trip
- where: packages/svg/src/export/fromKit.ts:214 (svgNodesFromKit)
- scenario: A text mark with padding and a child rectangle lowers its own frame to a group, bypassing the mark wrapper. On reopening, the outer group becomes a new structural node and the rectangle becomes a sibling of the text, so moving or hiding the text no longer affects the rectangle.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftReading.ts
- size: design
- cause: compound leaf excluded from the mark-with-children representation
- confidence: sure

## Outline clipping loses the derived path supplied to the canvas
- where: packages/svg/src/export/fromKit.ts:132 (svgNodesFromKit)
- scenario: A derived mark uses clip outline and has a child crossing the derived outline. A painter whose silhouette returns the derived path receives it on the canvas, but export calls clipOutline with no derived path. The child is clipped to the fallback silhouette or left unclipped.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: outline lowering omits derived geometry
- confidence: sure

## Painter inheritance supplies parent paint for fields the node does not inherit
- where: packages/svg/src/export/sceneSvgWalk.ts:230 (walkWith)
- scenario: A custom painter uses ctx.inherited?.fill as the resolved inherited fill and uses another paint when that field is absent. Place its node, with no fill field, under a group with a blue fill. Core supplies no inherited paint, but SVG supplies blue, even though the node never declared inherit.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/painterLeaf.ts
- size: function
- cause: parent paint passed as the node's resolved inheritance
- confidence: sure

## Document export bypasses a custom painter for live path effects
- where: packages/svg/src/export/sceneSvgWalk.ts:222 (walkWith)
- scenario: Supply a painter that claims a derived path-effect node and paints it in a custom color. The canvas and region export use the painter. Document export takes the metadata branch before resolving the painter and writes the default derived parts, dropping the custom drawing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effect metadata branch bypasses painter selection
- confidence: sure

## SVG hierarchy can reverse the canvas layer order
- where: packages/svg/src/export/sceneSvgWalk.ts:202 (walkWith)
- scenario: In a back/front scene, put a front-layer rectangle inside a back-layer group and overlap it with a later back-layer root rectangle. The canvas buckets each mark by its own layer, so the front rectangle wins. SVG sorts only the starting roots, then emits the front rectangle inside its back-layer ancestor, before the later back-layer root. The overlapping back-layer rectangle covers it.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/export/regionSvgNodes.ts
- size: design
- cause: hierarchy traversal substitutes root layer order for descendant layer order
- confidence: sure

## A painter's over-children drawing is painted underneath the children
- where: packages/svg/src/export/painterLeaf.ts:57 (svgFromPainter)
- scenario: A custom frame painter returns a badge via core's overChildren and has an opaque child under the badge. The canvas paints the badge after the child, but SVG lowers the tagged command as an ordinary group in the frame's own drawing and emits all the children afterward. The badge disappears behind the child.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: design
- cause: painter lowering discards the scene paint-order tag
- confidence: sure

## An empty boolean result loses its identity and node metadata
- where: packages/svg/src/export/fromKit.ts:192 (svgNodesFromKit)
- scenario: Save a named or locked intersection of two disjoint rectangles. No result leaf is drawn, so the stamp that writes the boolean node's ID and metadata is skipped. The hidden operand group preserves the operation on reopening, but the rebuilt boolean node lacks its original ID, name and lock.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/unpack/draftReading.ts, packages/svg/src/unpack/draftLeaf.ts
- size: function
- cause: identity is attached only to a drawable result leaf
- confidence: sure

## A world-space radial gradient stretches with nonuniformly scaled text
- where: packages/svg/src/export/kitLeaf.ts:221 (svgTextFromKit)
- scenario: Give a text node a world-space radial fill and stretch the node horizontally with a pose transform. The canvas keeps the gradient circular in world coordinates. The export's inverse paint mapping reduces the inverse stretch to a scalar radius, then the text transform stretches that circle into an ellipse. Strict export receives no diagnostic for the approximation.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts
- size: design
- cause: inverse affine paint placement is reduced to a scalar radius
- confidence: sure

## A derived mark's world-space paint rotates with the mark
- where: packages/svg/src/export/sceneSvgWalk.ts:174 (walkWith)
- scenario: A derived mark with a nonzero rotation has a world-space horizontal linear gradient. The canvas rotates the shape and samples the gradient in document coordinates. SVG writes the paint in document coordinates inside the group that rotates the derived path, so the gradient also rotates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: derived frame wrapper does not compensate document-space paints
- confidence: sure

## A caller's namespace mapping can silently erase scene metadata on reopen
- where: packages/svg/src/export/documentSvg.ts:74 (exportDocumentSvg)
- scenario: Supply a consumer namespace map containing wzs for its own URI while exporting a paged document with a locked mark. The export relabels the generated page and lock metadata with that URI. The reader recognizes the scene URI, so it fails to recover those fields.
- evidence: read
- severity: low
- fix:
- size: line
- cause: caller namespaces overwrite the reserved scene prefix
- confidence: sure

## Nearest-neighbor image commands export as smoothed images
- where: packages/svg/src/export/commandLeaves.ts:114 (imageLeavesOf)
- scenario: A painter returns an image command with sampling set to nearest to magnify a small pixel-art bitmap. The canvas produces square pixels. Lowering drops the sampling field and the SVG image has default interpolation, with no warning even in strict mode.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/write/serialize.ts
- size: function
- cause: image lowering omits sampling
- confidence: sure

## Cropped painter images lose edge pixels when the source extends outside the bitmap
- where: packages/svg/src/export/commandLeaves.ts:124 (imageLeavesOf)
- scenario: A painter pans an image source window one pixel past the bitmap's left edge. ImageDrawCommand documents that the canvas repeats the nearest edge pixel in that part of the window. The SVG nested viewport shows transparent space there because the image stops at its own edge.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: SVG crop viewport does not implement clamp-to-edge sampling
- confidence: sure

## Region export can cull text before warming the face that puts it inside the region
- where: packages/svg/src/export/regionSvg.ts:72 (exportRegionSvg)
- scenario: A left-aligned unwrapped label has its box to the left of the export region, but its text overflows into the region in its registered face. On a cold export, fallback metrics put its entire ink box outside the region. The warm pass culls the label before gathering face requests, so it never loads the face and the label remains absent from the output. Once that face is loaded elsewhere, exporting the same scene includes it.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/regionSvgNodes.ts
- size: function
- cause: font loading depends on culling with cold metrics
- confidence: likely

## A no-op color matrix makes a strict SVG export fail
- where: packages/svg/src/export/painterLeaf.ts:119 (lowerGroup)
- scenario: A painter initializes an adjustable tint group with IDENTITY_COLOR_MATRIX.slice() and exports while the tint is neutral. The canvas renders the unmodified children. The SVG path reports an unsupported color matrix because identity is outside the constant-color cases, causing a strict export to reject although the commands can be represented exactly.
- evidence: read
- severity: low
- fix: packages/svg/src/export/constantColor.ts
- size: function
- cause: identity matrix classified as an unsupported effect
- confidence: sure

## Files read

packages/svg/src/export/commandLeaves.ts
packages/svg/src/export/constantColor.ts
packages/svg/src/export/documentSvg.ts
packages/svg/src/export/documentSvgNodes.ts
packages/svg/src/export/fromKit.ts
packages/svg/src/export/givenPainters.ts
packages/svg/src/export/kitInherits.ts
packages/svg/src/export/kitLeaf.ts
packages/svg/src/export/kitPaint.ts
packages/svg/src/export/painterLeaf.ts
packages/svg/src/export/regionSvg.ts
packages/svg/src/export/regionSvgNodes.ts
packages/svg/src/export/sceneSvgWalk.ts

<!-- done: 19 findings, files read: 13 -->
