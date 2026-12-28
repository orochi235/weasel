## Explicit export roots can expose content under hidden ancestors
- where: packages/svg/src/export/fromKit.ts:224 (svgNodesFromKit)
- scenario: Request a rectangle below a hidden group as an explicit root of document export. The rectangle is emitted visible because the ancestor chain contributes only frame and paint. The same problem affects region export when contentRoots strips a hidden page from above its content.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/export/regionSvgNodes.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: export roots bypass ancestor visibility
- confidence: sure

## Selection bounds are fixed before fonts load
- where: packages/svg/src/export/documentSvg.ts:84 (exportDocumentSvg)
- scenario: Export a selection with an unwrapped text node whose registered font is still loading and whose loaded glyphs run farther past its box than the fallback glyphs. The selection viewBox is measured before warmSvg, then serialization can lay out the wider text with the loaded font. The selection SVG can cut off its own text.
- evidence: read
- severity: medium
- size: function
- cause: pre-warm bounds retained for post-warm serialization
- confidence: sure

## Painter text wraps at its alignment width instead of its wrap width
- where: packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)
- scenario: A painter emits text with maxWidth 100 and width 200 so that wrapping uses a narrower measure than alignment. Export only carries one width plus a wrap flag, so text that wraps on the canvas can stay on one line in SVG.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts
- size: design
- cause: independent layout widths collapsed into one
- confidence: sure

## Nearest-neighbor image commands become smoothed SVG images
- where: packages/svg/src/export/commandLeaves.ts:114 (imageLeavesOf)
- scenario: A painter magnifies pixel art or a framebuffer readback with sampling set to nearest on its image or sprites command. The exported images lose the sampling preference and render with normal smoothing, without an unsupported diagnostic.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: sampling discarded during lowering
- confidence: sure

## Painted fallback rectangles disappear from SVG
- where: packages/svg/src/export/kitLeaf.ts:137 (svgLeafFromKit)
- scenario: Insert a rect-posed mark with data.fill set to a solid red and no path, shape, text, image, or custom painter. The canvas's kit:rect-fallback draws the red pose box. SVG recognizes the painter as built-in, then svgLeafFromKit returns null because shapePathOf requires an explicit shape.
- evidence: read
- severity: medium
- size: function
- cause: built-in fallback painter has no corresponding lowering
- confidence: sure

## Region export drops page clips
- where: packages/svg/src/export/regionSvgNodes.ts:58 (regionSvgNodes)
- scenario: Put a red rectangle across the right edge of a page and export a region spanning that edge and the gap to the next page. contentRoots strips the page group and therefore its clip. The SVG shows the red portion in the gap, where the canvas clips it.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: page flattening drops the page's clip
- confidence: sure

## Outline clips resolve painters against a stripped-down node
- where: packages/svg/src/export/fromKit.ts:132 (svgNodesFromKit)
- scenario: Register a painter that matches a particular scene id and returns a circular silhouette, then give that mark clip: 'outline' and a child that extends outside the circle. The visible mark uses the right painter, but the clip lookup receives a synthetic node lacking id and layer, so it can fall back to a rectangular outline and expose the child's corners.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: outline resolution receives a different node than paint resolution
- confidence: sure

## Document export bypasses custom painters on live path effects
- where: packages/svg/src/export/sceneSvgWalk.ts:222 (walkWith)
- scenario: Give both SVG export entry points a painter that claims a live effect and paints its derived geometry with a custom style. Region export asks that painter, but document export takes the marks.effect branch first and uses the built-in derived parts instead. The document can retain live-effect metadata while showing the same painting as the canvas.
- evidence: read
- severity: medium
- size: function
- cause: metadata branch runs before painter selection
- confidence: sure

## Justification changes the alignment of painter text's last line
- where: packages/svg/src/export/commandLeaves.ts:32 (textLeafOf)
- scenario: Emit a multi-line text command with justify true, align right and a short last line. The canvas uses right alignment for the line it does not justify. The export replaces align with justify and loses the requested fallback alignment.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts
- size: design
- cause: independent justification and fallback alignment collapsed
- confidence: sure

## A cropped image loses edge pixels when its source extends outside the bitmap
- where: packages/svg/src/export/commandLeaves.ts:124 (imageLeavesOf)
- scenario: Use the documented image-command behavior of a source rectangle partly outside the bitmap. The renderer uses CLAMP_TO_EDGE for the outside portion, but the exported nested SVG shows transparency there because its image ends at the bitmap edge. Strict export receives no diagnostic.
- evidence: read
- severity: low
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: SVG viewport crop omits edge-extension sampling
- confidence: sure

## Masked painter text can break shaped ligatures
- where: packages/svg/src/export/commandLeaves.ts:28 (textLeafOf)
- scenario: Draw a command containing an fi ligature in a shaping face and ink the cell that owns the ligature glyph while leaving its continuation cell uninked. The canvas shapes the run first and paints the complete glyph. Export splits the run on the mask transition, then re-lays it out with a run boundary between f and i. The layout shaper cannot form a ligature spanning two runs, so the result can show only the f and change the spacing.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/text/serializeText.ts
- size: design
- cause: ink mask implemented as run boundaries before shaping
- confidence: likely

## Copy transforms move world-space gradients
- where: packages/svg/src/export/fromKit.ts:204 (svgNodesFromKit)
- scenario: Give a group a translated copy and fill its child with a world-space linear gradient crossing both the original and the copy. The canvas samples both children in the same document coordinate system. The SVG copy transform moves its child's gradient coordinates by the copy offset, so it repeats the original's colors instead of sampling the gradient at the new position.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/kitLeaf.ts, packages/svg/src/export/painterLeaf.ts
- size: design
- cause: copy transform added after paint placement
- confidence: sure

## Built-in text stretches world-space radial gradients under a skew or uneven scale
- where: packages/svg/src/export/kitLeaf.ts:219 (svgTextFromKit)
- scenario: Apply a horizontal stretch to text filled with a world-space radial gradient. The canvas samples a circular gradient in world space. SVG lowers the inverse transform to a paint with one scalar radius, then applies the text frame, so the gradient seen through the glyphs is elliptical. The exporter already has a held gradient representation for this case on paths.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts
- size: design
- cause: inverse affine gradient mapping reduced to one radius
- confidence: sure

## Core's labels are absent from SVG rendering
- where: packages/svg/src/export/sceneSvgWalk.ts:216 (walkWith)
- scenario: Give a rectangle or group a nonempty data.label. defaultDrawOne overlays the name as text, but region SVG never lowers that drawing, and document SVG stores a metadata label that a browser does not display. A region exported as SVG can therefore lose labels visible in the same region on the canvas.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts
- size: function
- cause: export bypasses the label drawing pass
- confidence: sure

## Overlapping selection roots produce duplicate element IDs
- where: packages/svg/src/export/fromKit.ts:223 (svgNodesFromKit)
- scenario: Pass roots containing a group and one of its children to exportDocumentSvg. The child is stamped with its scene id in the group and again at the top level. nameCopies only renames copyOf nodes, so the file has duplicate IDs and draws the selected child twice.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: overlapping root subtrees emitted independently
- confidence: sure

## A framed text mark loses its children on reopen
- where: packages/svg/src/export/fromKit.ts:214 (svgNodesFromKit)
- scenario: Save a text mark with a background and a child rectangle. The text mark's own drawing is a textFrame group, so the mark-with-children wrapper is skipped and the parent is exported as an anonymous ordinary group. On import the textFrame becomes a text mark, but the rectangle is its sibling under the anonymous group. Moving the reopened text mark no longer moves its original child.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftReading.ts, packages/svg/src/unpack/draftWalk.ts
- size: design
- cause: mark wrapper only supports an SVG leaf as the mark's drawing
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

<!-- done: 16 findings, files read: 13 -->
