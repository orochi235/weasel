## Custom leaf paint is discarded when its source node inherits paint
- where: packages/svg/src/fromKit.ts:185 (svgNodesFromKit)
- scenario: Export a scene with a red group and a child whose kit fill is 'inherit'. Have options.leaf return a blue SvgPathNode, for example to highlight that child in the export. The walk unconditionally marks the custom path's fill as inherited and the writer omits it, rendering the path red. The callback contract calls for marking the fill as inherited when the callback writes the resolved inherited paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/kitInherits.ts
- size: function
- cause: inheritance marker checks source paint alone
- confidence: sure

## An unrecognized MIME charset suppresses a usable XML encoding declaration
- where: packages/svg/src/fileText.ts:23 (encodingOf)
- scenario: Read a Windows-1252 SVG containing é, with a matching XML encoding declaration and a file MIME type carrying an unrecognized charset. The unsupported label triggers a UTF-8 fallback and corrupts é even though the XML declaration supplies a supported encoding.
- evidence: read
- severity: low
- size: function
- cause: fallback skips remaining encoding hints
- confidence: sure

## Clipping a gradient ramp can discard the color after its last hard stop
- where: packages/svg/src/gradientStops.ts:109 (sampledStops)
- scenario: Export a ramp with an eased span from -0.5 to 0.5 ending in red, followed by blue at the same 0.5 offset and no later stops. Cutting the eased span at 0 selects sampling. The sampler skips the zero-length red-to-blue span and emits no blue, leaving the second half padded with red where the authored ramp pads with blue.
- evidence: read
- severity: medium
- size: function
- cause: sampling skips coincident stops and padded tails
- confidence: sure

## A framed text marker accepts edited clips and replaces them with the text box
- where: packages/svg/src/framedText.ts:85 (framedTextDraft)
- scenario: Export a text node with overflow clip, then change the SVG group's clip reference to a smaller rectangle that cuts through the text. Import keeps the marked group eligible for collapse and turns any clip path into overflow clip at the original box. The draft reveals text the edited SVG clipped away.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftWalk.ts
- size: function
- cause: clip geometry is ignored when collapsing the group
- confidence: sure

## A hidden painted-group box is restored as visible paint
- where: packages/svg/src/groupBox.ts:33 (groupBoxParts)
- scenario: Edit the box path of an exported painted group to add display="none", then parse with keepHidden enabled and lower to drafts. The box still qualifies as a painted-group box, and draftWalk copies its fill and stroke into the visible group's background and border. The hidden path should stay hidden.
- evidence: read
- severity: medium
- size: function
- cause: group collapse checks the content wrapper but ignores box decorations
- confidence: sure


## A sibling drawn for an outlined stroke inherits the path's fill opacity
- where: packages/svg/src/groupPaintXml.ts:82 (fitLeafXml)
- scenario: Serialize a path inheriting its enclosing group's red fill at 50% opacity, with an opaque centered stroke that uses per-vertex widths. The serializer writes the stroke as a separate filled path. The reset logic skips fill-opacity on that sibling because the first path inherits fill, so the exported stroke is also translucent.
- evidence: read
- severity: medium
- size: function
- cause: inheritance exemptions for the first element also apply to siblings
- confidence: sure

## Text export clamps both padding axes to the shorter side
- where: packages/svg/src/kitLeaf.ts:206 (svgTextFromKit)
- scenario: Export a text node in a 120-by-40 box with padding 25. The canvas textBoxOf insets 25 horizontally and 20 vertically. SVG uses 20 for both, so its text starts five units too far left and gets a ten-unit wider layout box.
- evidence: read
- severity: medium
- fix: packages/svg/src/framedText.ts
- size: function
- cause: exporter uses a single clamped inset for independent axes
- confidence: sure

## Keeping a path frame for its stroke stretches a world-space radial fill
- where: packages/svg/src/kitLeaf.ts:164 (leafOnOutline)
- scenario: Export a rectangle with a world-space radial fill, a two-unit solid stroke, and a pose scaled 2× along x only. The stroke requires a retained frame. Taking the radial fill into that frame only changes its center and scalar radius, so the SVG transform stretches its rings into ellipses. The canvas keeps the world-space rings circular, and removing the stroke also makes SVG export keep them circular.
- evidence: read
- severity: medium
- fix: packages/svg/src/framedPath.ts, packages/svg/src/gradients.ts
- size: design
- cause: scalar radius cannot counteract a nonuniform frame
- confidence: sure

## Generated marker definitions pass a fake stroke to marker geometry callbacks
- where: packages/svg/src/markerDefs.ts:102 (markerDefXml)
- scenario: Export a line with the app-width-reader marker pattern exercised in packages/stroke/src/markerHeads.test.ts. Its callback draws a head four size units long when the resolved stroke width is a number and one unit long otherwise. SVG supplies a synthetic black stroke with no width and writes the one-unit head. The canvas supplies the resolved width and draws the four-unit head. The generated definition is also shared among strokes with different callback inputs.
- evidence: read
- severity: medium
- fix: packages/svg/src/paintServers.ts
- size: design
- cause: definition generation lacks the marker's source stroke
- confidence: sure

## Merging metadata can emit elements deliberately left out of the order list
- where: packages/svg/src/mergeMeta.ts:79 (mergeMeta)
- scenario: Export metadata with a prefix bucket containing one stored element and content: [], then merge attributes for the same prefix from export options. Before the merge the explicit empty list suppresses the element. Merge drops the empty list, so metaElementsXml falls back to emitting all stored elements. The NamespaceMeta contract says export follows the list whenever it is present.
- evidence: read
- severity: low
- size: function
- cause: empty explicit order is treated as absent
- confidence: sure

## Media queries with CSS comments are rejected by the public evaluator
- where: packages/svg/src/media.ts:261 (evaluateMediaQuery)
- scenario: Evaluate "screen and /* print override */ (min-width: 200px)" in the default 300px screen environment, or put that string in a style element's media attribute. The comment survives top-level splitting and reaches the condition parser, causing the rule to be skipped. The same CSS query with the comment replaced by whitespace matches.
- evidence: read
- severity: low
- size: line
- cause: the public query entry point leaves comments in the condition
- confidence: sure

## Files read

packages/svg/src/fadePaint.ts
packages/svg/src/fileText.ts
packages/svg/src/fillPaint.ts
packages/svg/src/fontSize.ts
packages/svg/src/fragment.ts
packages/svg/src/framedPath.ts
packages/svg/src/framedText.ts
packages/svg/src/framedWrite.ts
packages/svg/src/fromKit.ts
packages/svg/src/givenPainters.ts
packages/svg/src/glyphRises.ts
packages/svg/src/glyphShifts.ts
packages/svg/src/glyphTurns.ts
packages/svg/src/gradientChain.ts
packages/svg/src/gradientStops.ts
packages/svg/src/gradients.ts
packages/svg/src/groupBox.ts
packages/svg/src/groupPaint.ts
packages/svg/src/groupPaintXml.ts
packages/svg/src/hardBreaks.ts
packages/svg/src/hiddenElement.ts
packages/svg/src/hugeStrokeBounds.bench.ts
packages/svg/src/idPrefix.ts
packages/svg/src/index.ts
packages/svg/src/internal.ts
packages/svg/src/kitInherits.ts
packages/svg/src/kitLeaf.ts
packages/svg/src/kitPaint.ts
packages/svg/src/laidLines.ts
packages/svg/src/lengthUnits.ts
packages/svg/src/lengths.ts
packages/svg/src/lowerLeaf.ts
packages/svg/src/markerAttrs.ts
packages/svg/src/markerDefs.ts
packages/svg/src/markerViewport.ts
packages/svg/src/media.ts
packages/svg/src/mediaFeatures.ts
packages/svg/src/mergeMeta.ts

<!-- done: 11 findings, files read: 38 -->
