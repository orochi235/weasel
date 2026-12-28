## Selection SVG measures text before its fonts are ready
- where: packages/svg/src/export/documentSvg.ts:84 (exportDocumentSvg)
- scenario: Copy a text selection from a document whose web font is still loading. The selection's viewBox and dimensions are measured using the fallback layout, then the SVG writes the text using the loaded face. A wider face can extend past the exported viewport. The geometry and text should both use the warmed face while keeping the selected content captured at invocation.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvg.ts
- size: function
- cause: bounds captured before font warmup
- confidence: sure

## Document export bypasses the supplied painter on live path effects
- where: packages/svg/src/export/sceneSvgWalk.ts:222 (walkWith)
- scenario: Supply an export painter that claims a live path effect and draws it with a distinct fill. The region walk invokes the painter, but the document walk returns the built-in derived parts as soon as it sees the effect metadata hook. The document should mark the effect without bypassing the painter.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: metadata branch takes precedence over painter dispatch
- confidence: sure

## Region SVG lets page content spill onto the pasteboard or neighboring pages
- where: packages/svg/src/export/regionSvgNodes.ts:58 (regionSvgNodes)
- scenario: Put a shape across a page edge and export a region spanning the page and the adjacent pasteboard. The canvas and PNG walk apply the page's clipFromPose. The SVG starts at contentRoots below the page, so the shape stays visible outside its page up to the region edge.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: flattening page structure also drops its clip
- confidence: sure

## Painter text wraps at its alignment width in SVG
- where: packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)
- scenario: Return textCommandFromRuns with maxWidth 80 and width 200, for a right-aligned label with several short words. The renderer wraps at 80 and aligns each line in 200. SVG keeps width 200 as its box and turns on wrap, so layoutTextPose wraps at 200 and the label has fewer lines.
- evidence: read
- severity: medium
- fix: packages/svg/src/types.ts, packages/svg/src/text/serializeText.ts
- size: design
- cause: wrap threshold and alignment width collapsed into one dimension
- confidence: sure

## Justifying wrapped painter text resets the alignment of its last line
- where: packages/svg/src/export/commandLeaves.ts:32 (textLeafOf)
- scenario: A painter emits a TextDrawCommand with justify true, align right, and width and maxWidth both set to the same finite box width. The canvas spreads wrapped lines and right-aligns the last line. SVG replaces right with justify, so the last line uses the default alignment for justified text.
- evidence: read
- severity: low
- fix: packages/svg/src/types.ts, packages/svg/src/text/serializeText.ts
- size: design
- cause: independent justification flag replaced the alignment
- confidence: sure

## An explicit identity color matrix fails strict SVG export
- where: packages/svg/src/export/painterLeaf.ts:119 (lowerGroup)
- scenario: A painter initializes a group matrix with the recommended IDENTITY_COLOR_MATRIX.slice() and exports with strict enabled. constantColorOf rejects the identity as reading input color, so the group emits an unsupported diagnostic and the export rejects even though the SVG renders identically without the matrix.
- evidence: read
- severity: low
- fix: packages/svg/src/export/painterLeaf.ts
- size: line
- cause: no-op matrix classified as unsupported
- confidence: sure

## Painter images silently lose nearest-neighbor sampling
- where: packages/svg/src/export/commandLeaves.ts:117 (imageLeavesOf)
- scenario: Magnify pixel art using an image or sprite command with sampling nearest, as createImage accepts. The canvas preserves individual texels. The SVG carries no sampling preference and the viewer may smooth the image, even in strict export.
- evidence: read
- severity: low
- fix: packages/svg/src/types.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: sampling field omitted from image lowering
- confidence: sure

## Selecting a child directly exports it visibly through a hidden ancestor
- where: packages/svg/src/export/fromKit.ts:224 (svgNodesFromKit)
- scenario: Pass the id of a visible mark under a hidden group as the selection roots to exportDocumentSvg. The root walk reads the ancestors only for paint and frame, so the child writes visibly and contributes to the viewBox. A full document export hides the same mark through its ancestor, and the selection export promises to leave hidden content out.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts, packages/svg/src/export/fromKit.ts
- size: function
- cause: walk rooted below a group loses ancestor visibility
- confidence: sure

## A built-in framed text mark reopens as a sibling of its children
- where: packages/svg/src/export/fromKit.ts:214 (svgNodesFromKit)
- scenario: Export a mark containing text and a background with an authored child. The text leaf is a textFrame group, so the mark-with-children branch is skipped. The importer recognizes the frame as a text mark only inside an ordinary outer group and drafts the child under that outer group, changing the mark's parent-child relationship.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftReading.ts, packages/svg/src/export/fromKit.ts
- size: design
- cause: mark wrapper excludes group-shaped leaves
- confidence: sure

## SVG paints a painter's overChildren badge underneath the children
- where: packages/svg/src/export/painterLeaf.ts:55 (svgFromPainter)
- scenario: Return a badge wrapped with core's overChildren from a painter for a mark whose child overlaps the badge. The canvas splits the command and draws it last. The SVG lowers it as a normal group inside the mark's own drawing, then appends the child's drawing over it.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: design
- cause: overChildren command treated as an ordinary command group
- confidence: sure

## Region SVG omits labels drawn on named marks and groups
- where: packages/svg/src/export/sceneSvgWalk.ts:216 (walkWith)
- scenario: Name a rectangle or a group with data.label and use a painter that leaves label drawing to the canvas. The default canvas and raster paths draw the label at the pose anchor, while SVG writes only shape geometry. A document export can retain the name as metadata, but SVG viewers still do not see the label.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts, packages/svg/src/export/fromKit.ts
- size: design
- cause: export bypasses the default label overlay
- confidence: sure

## Custom outlines can receive a different node from the one their painter draws
- where: packages/svg/src/export/fromKit.ts:132 (svgNodesFromKit)
- scenario: A registered custom painter matches a mark on a particular layer and supplies a rounded silhouette. Give that mark clip outline and children. sceneSvgWalk selects its paint using the real node, but clipOf calls the silhouette lookup with a projection that has no layer or id. The export can fall back to a rectangular outline and show corners the canvas clips.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts, packages/svg/src/export/fromKit.ts
- size: function
- cause: clip painter lookup uses a reduced tree node
- confidence: sure

## Painter context exposes ancestor paint the node never inherited
- where: packages/svg/src/export/painterLeaf.ts:55 (svgFromPainter)
- scenario: A custom painter uses ctx.inherited?.fill when present and falls back to its own default color. Put its mark with no fill field inside a red group. The canvas does not supply inherited paint unless the node declares inherit, but the SVG passes the enclosing red fill, changing the mark's color. When a node inherits only stroke, SVG also supplies the enclosing fill.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts, packages/svg/src/export/painterLeaf.ts
- size: function
- cause: potential inherited paint passed as declared inheritance
- confidence: sure

## Region culling drops custom drawings that extend beyond their pose
- where: packages/svg/src/export/regionSvgNodes.ts:70 (regionSvgNodes)
- scenario: A consumer painter draws a callout beside its mark and leaves the optional bounds hooks unspecified. Export a region covering the callout but missing the mark's pose. The raster walk cannot cull the painter without known bounds and draws the callout. SVG uses contentBoxes, which falls back to the pose for missing drawn bounds, and skips the mark before invoking its painter.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/regionSvgNodes.ts, packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: missing paint bounds interpreted as pose bounds
- confidence: sure

## Painter image crops show transparent borders where the canvas smears edge pixels
- where: packages/svg/src/export/commandLeaves.ts:125 (imageLeavesOf)
- scenario: Pan a painter's source rect a few pixels past the left edge of the bitmap. ImageDrawCommand explicitly defines the overhang as clamp-to-edge sampling. SVG normalizes the same out-of-range crop into the nested viewBox, but the image ends at its original normalized edge, leaving the overhang transparent.
- evidence: read
- severity: low
- fix: packages/svg/src/types.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: out-of-range crop treated as viewport over a finite image
- confidence: sure

## Shrink-to-fit painter text restores relative runs to their original size
- where: packages/svg/src/export/commandLeaves.ts:98 (styledRuns)
- scenario: A painter returns textCommandFromPose for shrink-to-fit text with a fontScale run. The command has scaled fontSize and strutSize, while cmd.style retains the original node size. SVG divides the two scaled values to get the original ratio and applies it to the original node size, undoing the shrink for that run.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/commandLeaves.ts
- size: function
- cause: scaled run serialized relative to an unscaled base style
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
