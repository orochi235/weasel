## Selection SVG fixes its viewBox before the selected fonts load
- where: packages/svg/src/export/documentSvg.ts:84 (exportDocumentSvg)
- scenario: Copy an unwrapped headline in a registered, unloaded face whose loaded glyph advances are wider than the fallback. The selection branch measures the export box before warmSvg, then serializes the warmed text into that old box. The right end can be clipped. The export should measure the captured text with the same font metrics it writes with.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: serialization dimensions captured before font warmup
- confidence: sure

## Document node loss warnings disappear without a callback
- where: packages/svg/src/export/documentSvgNodes.ts:69 (documentSvgNodes)
- scenario: Call documentSvgNodes directly on a document with nodes across two visible content layers. The layer loss reaches the local warn function, which drops the warning when onWarn is omitted. The public option says warnings fall back to console.warn.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: metadata warnings lack a default sink
- confidence: sure

## Painter text rewraps when its wrap width differs from its alignment width
- where: packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)
- scenario: A custom painter calls textCommandFromRuns with maxWidth 100 and width 200 to wrap a paragraph at 100 units and center each line in a 200-unit box. The renderer uses both widths separately. SVG stores width 200 with wrap enabled and lays the paragraph out again using 200 as its wrap width, combining lines that broke on the canvas.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts
- size: design
- cause: wrap and alignment widths collapsed into one field
- confidence: sure

## Scaled painter text loses the base size of relative runs
- where: packages/svg/src/export/commandLeaves.ts:97 (styledRuns)
- scenario: A painter uses textCommandFromRuns with fontSize { px: 20 }, a span with fontScale 0.75, and view scale 2. The command's resolved strut is 10 world units and the span is 7.5, while cmd.style still states 20 screen pixels. Export writes fontScale 0.75 and re-resolves the base at scale 1, so the span becomes 15 world units and the strut becomes 20.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: resolved strut converted against the authored base size
- confidence: sure

## Region export loses page clips at the start of its walk
- where: packages/svg/src/export/regionSvgNodes.ts:58 (regionSvgNodes)
- scenario: Put a rectangle on a page so it crosses the right edge and export a region that straddles that edge. contentRoots gives the walk the rectangle without its page ancestor. The rectangle is drawn past the page edge inside the export region, although the canvas clips it to the page.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: page frames removed along with their clips
- confidence: sure

## A framed text mark loses its children on document round-trip
- where: packages/svg/src/export/fromKit.ts:214 (svgNodesFromKit)
- scenario: Save a text mark with a colored background and a child shape, then reopen the SVG. The text leaf is a text-frame group, so the mark wrapper skips its mark metadata. The importer treats the wrapper as a structural group and places the text and shape under that group as siblings. Moving the text mark after reopening no longer carries its child.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftReading.ts, packages/svg/src/unpack/draftWalk.ts
- size: design
- cause: mark wrapper only recognizes leaf elements
- confidence: sure

## Overlapping export roots give the same scene node duplicate SVG IDs
- where: packages/svg/src/export/fromKit.ts:223 (svgNodesFromKit)
- scenario: Call exportDocumentSvg with roots [groupId, childId] for a group and its child. Both walks stamp the child's scene ID, and nameCopies only renames nodes marked as copies. The SVG has two elements with that ID, including two visible draws of the child. A selection of those nodes should emit the child once.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: overlapping authored walks are not normalized
- confidence: sure

## Built-in text shadows and equivalent painter commands produce different falloff
- where: packages/svg/src/export/kitLeaf.ts:123 (svgLeafFromKit)
- scenario: Give a text node a background and a blurred shadow at alpha 0.4. The canvas text painter builds opaque coverage and fades it once to 0.4. SVG draws separate 0.4-alpha layers with recalculated opacities. In the band covered by four of seven layers the canvas has alpha about 0.23, while the SVG accumulates about 0.21, making the visible penumbra fainter.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: shadow color applied to each layer instead of the coverage stack
- confidence: sure

## Explicit roots below a hidden group are exported visible
- where: packages/svg/src/export/fromKit.ts:224 (svgNodesFromKit)
- scenario: Export a document with roots containing a visible child of a hidden group. The walk uses the ancestor chain for frame and paint only, so the child's element draws and contributes to the viewBox. The same child is hidden by its parent in a whole-document export and on the canvas.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/documentSvgNodes.ts
- size: function
- cause: a below-root walk drops ancestor visibility
- confidence: sure

## Painter image commands silently lose nearest-neighbor sampling
- where: packages/svg/src/export/commandLeaves.ts:117 (imageLeavesOf)
- scenario: A custom painter scales up a pixel-art bitmap with sampling 'nearest', the same image option used by the HUD image and loupe code. The exporter emits a normal interpolated SVG image, so sharp source pixels become blurred. The export neither preserves the sampling preference nor reports its loss in strict mode.
- evidence: read
- severity: low
- fix: packages/svg/src/types.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: sampling omitted from the image lowering
- confidence: sure

## Exported connectors use parent-local coordinates as world coordinates
- where: packages/svg/src/export/sceneSvgWalk.ts:220 (walkWith)
- scenario: In a composing scene, translate a group containing two marks and a connector that derives a path from them. derivedDepOf resolves the connector from dependencies rebased to its frame. For ordinary derived marks, derivedNodes takes that local path as world geometry, and derivedFrameOf supplies no translation for the moved group. The connector exports at its old coordinates while the marks move.
- evidence: read
- severity: high
- fix: 
- size: function
- cause: document derivation used where a world-space derivation is needed
- confidence: sure

## Derived outline clips disappear from SVG
- where: packages/svg/src/export/fromKit.ts:132 (svgNodesFromKit)
- scenario: Give a derived path mark clip 'outline' and put a child that overlaps only part of that outline under it. The SVG clip lookup supplies no derived path to clipOutline, even though the built-in derived painter needs it to answer its silhouette. The SVG can draw the whole child while the canvas draws only the clipped part.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/sceneSvgWalk.ts
- size: function
- cause: clip resolution lacks the drawn derived path
- confidence: sure

## An explicit source-over blend isolates painter commands in SVG
- where: packages/svg/src/export/painterLeaf.ts:112 (isolates)
- scenario: A painter draws two overlapping opaque paths in a group with alpha 0.5 and composite { source: 'one', destination: 'one-minus-source-alpha' }. The renderer's isOwnComposite recognizes ordinary source-over, so it fades each path and the overlap reaches alpha 0.75. SVG isolates the group and fades the overlap once to 0.5. Strict export also rejects the equivalent source-over blend as unsupported.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: blend compared by representation instead of by factors
- confidence: sure

## Justifying wrapped painter text discards its separate alignment
- where: packages/svg/src/export/commandLeaves.ts:32 (textLeafOf)
- scenario: A TextDrawCommand with justify true and align 'right' spreads its wrapped lines but right-aligns the final line. The lowering replaces right alignment with 'justify', so the final line is placed at the start of the box in the export.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts
- size: design
- cause: separate justification and alignment collapsed into one style field
- confidence: sure

## Filled fallback rectangles vanish in export
- where: packages/svg/src/export/kitLeaf.ts:138 (svgLeafFromKit)
- scenario: Add a rect-posed mark with data containing a solid fill and no explicit shape or path. The canvas's kit:rect-fallback painter draws its pose box. SVG filters out the built-in painter and the leaf builder returns null instead, so the visible rectangle is missing from the saved file with no diagnostic.
- evidence: read
- severity: high
- fix: 
- size: function
- cause: missing lowering for the built-in rectangle fallback
- confidence: sure

## A rotated three-sided polygon turns around the wrong center
- where: packages/svg/src/export/kitLeaf.ts:184 (leafOnOutline)
- scenario: Draw a built-in three-sided polygon with a solid fill and a quarter-turn pose. Its path is inscribed around the pose center but its bounds are asymmetric about that point. SVG stores only the angle and serializes it around the path bounds center. The triangle shifts as it turns compared with the canvas, which rotates around the pose center.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: rotation stored without the pose pivot
- confidence: sure

## Custom silhouette clips resolve against a stripped scene node
- where: packages/svg/src/export/sceneSvgWalk.ts:189 (walkWith)
- scenario: A painter claims its node by ID, as in regionSvgNodes.test.ts, and gives it a silhouette smaller than its pose box. With clip 'outline' and a child extending outside that silhouette, canvas uses the custom outline. Export's clip lookup receives a reduced tree node with no ID, so the same painter does not claim it and the child can show through an incorrect fallback clip.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/fromKit.ts
- size: function
- cause: painter matching uses a projection that omits scene node fields
- confidence: sure

## A hidden page run becomes visible in document export
- where: packages/svg/src/export/documentSvgNodes.ts:35 (documentTops)
- scenario: Call scene.setHidden on the page run in a document with visible pages and marks. The canvas hides the run and its descendants. Whole-document export replaces the run with its page children before checking hidden, so all those marks are visible in the SVG.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: page run flattened before its visibility is read
- confidence: sure

## Document export bypasses a registered painter for a live path effect
- where: packages/svg/src/export/sceneSvgWalk.ts:222 (walkWith)
- scenario: Install a high-priority painter that claims a path-effect mark and uses its derived path to draw a custom appearance. The canvas and region export call that painter. Document export takes the effect-metadata branch first and draws the built-in appearance instead, so the same scene renders differently in its two SVG exports.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: metadata branch changes painter precedence
- confidence: sure

## Every exported sprite re-encodes and embeds its entire sheet
- where: packages/svg/src/export/commandLeaves.ts:141 (imageLeavesOf)
- scenario: Export a painter drawing hundreds of sprites from one atlas. Each lowered image references the same runtime bitmap name. imageXml independently calls exportedHref for every sprite, which allocates a canvas, encodes the full atlas as PNG, and inserts the whole data URL again. A 1 MB atlas used by 500 visible quads produces over 500 MB of image data in the SVG and can stall or exhaust the browser while saving.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/paint/bitmapHref.ts
- size: design
- cause: sprite atlas embedded separately for every cropped image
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

<!-- done: 20 findings, files read: 13 -->
