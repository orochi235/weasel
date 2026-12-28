## Overlapping selection roots produce duplicate SVG IDs and duplicate content
- where: packages/svg/src/export/fromKit.ts:223 (svgNodesFromKit)
- scenario: Export a selection with a group and one of its children in roots. The child is written inside the group and again as a top-level element with the same ID. It should appear once as part of the selected subtree.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: roots are emitted independently, and copy naming only handles copy-marked nodes
- confidence: sure

## Selection export keeps bounds measured before fonts load
- where: packages/svg/src/export/documentSvg.ts:84 (exportDocumentSvg)
- scenario: Copy a text node whose requested face is still loading and has wider glyphs than the fallback. The viewBox is fitted using the fallback before warmSvg, while serialization lays the text out with the loaded face. The selection can open clipped instead of fitting the final ink.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection bounds captured before resource warmup
- confidence: sure

## Region SVG drops page clips when starting at page content
- where: packages/svg/src/export/regionSvgNodes.ts:58 (regionSvgNodes)
- scenario: On a 100-unit-wide page place a rectangle from x=90 to x=110 and export a region spanning x=80 to x=120. The region walk starts below the page and draws through x=110. The canvas clips the rectangle at x=100.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: contentRoots flattens away the clipping container
- confidence: sure

## SVG wraps painter text at its alignment width
- where: packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)
- scenario: A custom painter supplies maxWidth: 100 and width: 200 to wrap a paragraph in a narrow measure and align its lines in a wider box. The renderer uses both widths, but SVG lays the paragraph out using 200 for both and wraps words onto different lines.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts
- size: design
- cause: distinct wrap and alignment widths collapse into one SVG text box
- confidence: sure

## Justified painter text loses its last-line alignment
- where: packages/svg/src/export/commandLeaves.ts:32 (textLeafOf)
- scenario: Paint a wrapped English paragraph with justify: true and align: 'right'. The renderer right-aligns the final line while the SVG relayout uses align: 'justify' and puts that line at the start edge.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: justification replaces the independently declared alignment
- confidence: sure

## Document export ignores custom painters for path effects
- where: packages/svg/src/export/sceneSvgWalk.ts:222 (walkWith)
- scenario: Supply an export painter that claims a derived path-effect node and paints it in a different color. Region export and the canvas use that painter. Document export returns the generic derived parts before asking the painter, so the same effect looks different in the saved SVG.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effect metadata branch bypasses painter selection
- confidence: sure

## Filled marks handled by the rectangle fallback disappear from SVG
- where: packages/svg/src/export/kitLeaf.ts:138 (svgLeafFromKit)
- scenario: Add a rect-posed mark whose data contains a solid fill and no path, shape, text, or image. The canvas's kit:rect-fallback painter fills its box. The SVG walk skips the built-in painter and svgLeafFromKit returns null, losing the mark entirely.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: leaf lowering omits the rectangle fallback
- confidence: sure

## Painter text with an explicit infinite wrap width writes an infinite SVG box
- where: packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)
- scenario: Emit a centered TextDrawCommand with maxWidth: Infinity and no width, using the renderer's supported unbounded layout. The renderer centers the line on x. The exporter records Infinity as the width, which trimNumber serializes as zero. On reopening the SVG, its text box has zero width instead of the ink width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the no-wrap sentinel is treated as a geometric extent
- confidence: sure

## Sampled painter images silently lose nearest-neighbor filtering
- where: packages/svg/src/export/commandLeaves.ts:123 (imageLeavesOf)
- scenario: A custom painter enlarges pixel art with sampling: 'nearest', as allowed for image and sprite commands. Its SVG emits the image with default smoothing and reports no loss, even for a strict export.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: image and sprite sampling is dropped during lowering
- confidence: sure

## Source windows outside painter bitmaps turn clamped texels into transparency
- where: packages/svg/src/export/commandLeaves.ts:125 (imageLeavesOf)
- scenario: Use the documented clamp-to-edge behavior on a 16-pixel bitmap with source x: -2 and width: 16. The renderer extends the first column into the left two pixels. The SVG writes a crop window that extends outside its image and those pixels are transparent, with no diagnostic.
- evidence: read
- severity: low
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: SVG cropping substitutes for texture sampling with edge clamping
- confidence: sure

## Selection export makes descendants of hidden groups visible
- where: packages/svg/src/export/fromKit.ts:225 (svgNodesFromKit)
- scenario: Hide a group and call documentSvgNodes with its otherwise visible child as the only root. The walk uses the group to resolve the child's frame and paint but ignores the group's hidden flag. The child is emitted visibly despite being hidden in the scene.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: root ancestry initializes paint and frame without visibility
- confidence: sure

## Export rotates document-space gradients on ordinary derived paths
- where: packages/svg/src/export/sceneSvgWalk.ts:174 (walkWith)
- scenario: Attach a world-space linear gradient to a derived connector and rotate the connector's own pose. The renderer rotates its geometry while keeping the gradient fixed. SVG wraps the entire lowered path in the derived frame, taking the unchanged gradient coordinates with it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the effective frame is applied after paint lowering
- confidence: sure

## Padded text resolves bounds-relative paints against the outer frame
- where: packages/svg/src/export/kitLeaf.ts:220 (svgTextFromKit)
- scenario: Put a bounds-relative horizontal gradient on text with 20 units of padding. The canvas maps the gradient across the inset text box. SVG maps it across the full frame, shifting the gradient stops relative to the glyphs. Background paint should still use the outer frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: glyph paint placement uses pose instead of textBoxOf
- confidence: sure

## Export repeats and re-encodes the entire atlas for every sprite
- where: packages/svg/src/export/commandLeaves.ts:142 (imageLeavesOf)
- scenario: Export a sprites command with 1,000 thumbnail quads sharing one 1 MB PNG atlas. Every sprite becomes a separate SVG image with the same runtime bitmap href. Serialization creates a canvas and PNG for every occurrence and embeds over 1 GB of duplicate data, enough to run into string or memory limits. The SVG can embed one atlas and reference it from each crop.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/paint/bitmapHref.ts
- size: design
- cause: per-sprite cropped images independently embed a shared bitmap
- confidence: sure

## A page on a hidden layer loses its page marker in document SVG
- where: packages/svg/src/export/sceneSvgWalk.ts:213 (walkWith)
- scenario: Put pages on a paper layer and their marks on a visible ink layer, then hide the paper layer. The canvas still shows the marks clipped to their pages. Document export writes the clips through the children-only branch, bypassing the group callback that adds page-id. Reopening reads these as ordinary clipped groups instead of content of the named pages.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: omitting a layer's own paint also omits structural page metadata
- confidence: sure

## Region SVG omits the labels that the default canvas painter overlays
- where: packages/svg/src/export/sceneSvgWalk.ts:229 (walkWith)
- scenario: Export a region containing an ordinary shape with data.label set to 'North entrance'. The canvas's defaultDrawOne adds a text command for the label. The SVG walk lowers only the shape and never emits that text, so the exported region shows an unlabeled shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the walk bypasses defaultDrawOne's label overlay
- confidence: sure

## A derived node with no result shows its authored fallback path only in document SVG
- where: packages/svg/src/export/sceneSvgWalk.ts:233 (walkWith)
- scenario: A non-effect derived mark has authored path data and its derivePath returns null. The built-in derived painter emits no drawing and region export omits it. Document export falls back to svgLeafFromKit and paints the authored path, making the saved SVG show geometry absent from the canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preserving a derived node for reopening falls through to visible ordinary geometry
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

<!-- done: 17 findings, files read: 13 -->
