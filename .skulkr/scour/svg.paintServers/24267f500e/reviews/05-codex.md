## Visible CDATA disappears from nested tspans
- where: packages/svg/src/nestedTspans.ts:95 (tspanStretches)
- scenario: Import `<text><tspan><![CDATA[Hello ]]><tspan>world</tspan></tspan></text>`. The outer span enters the recursive walk, which discards the CDATA node. Only “world” survives, and any outer glyph-position list is indexed as if “Hello ” never existed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CDATA omitted from text-node cases
- confidence: sure

## Splitting a path changes the bounding box used for its paint
- where: packages/svg/src/openSubpathFill.ts:80 (pathAsSvgDraws)
- scenario: A closed square and a distant open segment share one polygon, with open-subpath fill disabled and a bounds-relative gradient. The renderer evaluates the gradient against the polygon's box. SVG export removes the segment from the filled element, so the entire gradient now spans just the square. Splitting marked strokes can similarly restart a bounds-relative stroke paint on every piece.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: split pieces reuse object-bounding-box paints
- confidence: likely

## Splitting a variable-width path assigns the first subpath's widths to later subpaths
- where: packages/svg/src/openSubpathFill.ts:57 (strokeParts)
- scenario: Export two marked two-anchor lines with vertex widths `[2, 2, 10, 10]`. Each split line receives the original stroke array. The outline writer indexes each new path from its first anchor, so the second line is exported at width 2 instead of 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original anchor-indexed widths reused on every piece
- confidence: sure

## Painter group alpha changes how overlapping children blend
- where: packages/svg/src/painterLeaf.ts:97 (lowerGroup)
- scenario: A consumer painter returns an ordinary group with alpha 0.5 and two overlapping opaque rectangles. The renderer fades each draw, giving the overlap alpha 0.75. SVG group opacity fades the composited children once, giving the overlap alpha 0.5. The renderer's isolated groups are the ones that match SVG's behavior.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: accumulated draw alpha exported as isolated group opacity
- confidence: sure

## Generated paint server IDs can collide with node IDs
- where: packages/svg/src/paintServers.ts:39 (PaintServerRegistry.register)
- scenario: Import a path whose original ID is `grad0` and whose fill references a gradient, then serialize it. The first registered gradient and the path both receive ID `grad0`. The output has duplicate IDs and references or selectors cannot distinguish the original path from the definition.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: generated IDs allocated independently of authored IDs
- confidence: sure

## Hiding the outer SVG leaves its children visible after import
- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: Parse an SVG with `display="none"` on the outer element and a visible rectangle inside. The parser applies hiding checks only to the rectangle and returns a visible node. With `keepHidden` the retained content should also be hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root bypasses display check
- confidence: sure

## A transform on the outer SVG is silently dropped
- where: packages/svg/src/parse.ts:107 (readDocument)
- scenario: Parse `<svg xmlns="http://www.w3.org/2000/svg" transform="translate(20 0)"><rect width="10" height="10"/></svg>`. The rectangle starts at x=0 after import instead of x=20, because parsing always starts descendants in the identity frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root transform absent from initial matrix
- confidence: sure

## Unit-bearing image pattern sizes are imported as bare numbers
- where: packages/svg/src/patterns.ts:136 (readImagePattern)
- scenario: A user-space tile and its image both specify a width of `1in` and height of `10px`. Import accepts them as matching but produces a tile one user unit wide instead of 96. Raw numeric comparisons also reject equivalent sizes spelled with different units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tile and image lengths read with parseFloat
- confidence: sure

## Default image aspect-ratio fitting is silently replaced by stretching in patterns
- where: packages/svg/src/patterns.ts:145 (readImagePattern)
- scenario: A user-space pattern puts a square bitmap in a 40-by-20 image without a preserveAspectRatio attribute. SVG's default centers the fitted image and leaves margins, but import stretches it to the tile and issues no warning. The same distortion with an explicit fit value does warn.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing attribute treated like explicit none
- confidence: sure

## Namespaced metadata changes the order of differently named siblings
- where: packages/svg/src/metaXml.ts:15 (namespacedElementXml)
- scenario: Round-trip a declared metadata element with children `<m:step>A</m:step><m:pause/><m:step>B</m:step>`. The reader buckets children by name, and the writer emits each bucket together. Both steps end up before the pause, changing a sequence that is documented to round-trip losslessly. The same grouping occurs for top-level metadata elements.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/types.ts
- size: design
- cause: XML siblings represented as name-keyed buckets
- confidence: sure

## Omitting a namespace from export can leave undeclared prefixes in metadata
- where: packages/svg/src/metaXml.ts:17 (namespacedElementXml)
- scenario: Read metadata `<a:item b:code="7"><b:detail/></a:item>` with both namespaces enabled, then serialize the parsed tree with just `a` enabled. The outer bucket passes the namespace filter, and its nested attribute and child still emit `b:` without a declaration. The resulting SVG cannot be parsed as XML.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: namespace filtering stops at the outer metadata bucket
- confidence: sure

## Baked rotations leave a broad nib pointing in the old direction
- where: packages/svg/src/paintThroughMatrix.ts:102 (strokeThroughMatrix)
- scenario: Import a weasel broad-nib horizontal line inside a group rotated 90 degrees. Its horizontal nib originally runs along the line and makes it thin. The line is baked vertical but the nib angle stays horizontal, so the line now draws at the nib's thick width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nib axis never transformed with the stroke
- confidence: sure

## Baking a rotation leaves object-bounding-box gradients facing the old direction
- where: packages/svg/src/paintThroughMatrix.ts:31 (fillThroughMatrix)
- scenario: Import a square with a left-to-right object-bounding-box gradient inside a group rotated 90 degrees. The gradient should run top to bottom. The group transform is baked into the square, while the gradient is passed through unchanged and still runs left to right in the new box.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: design
- cause: transformed object space replaced with the new axis-aligned bounding box
- confidence: sure

## Imported inherited strokes lose leaf scaling and screen-pinned widths
- where: packages/svg/src/parse.ts:366 (parseLeaf)
- scenario: A group sets stroke color and width 2; a child path sets only `transform="scale(3)"`. The importer computes width 6 on the leaf and then marks it as inheriting stroke. Scene import uses the group's width 2. A leaf specifying only `vector-effect="non-scaling-stroke"` similarly gets a resolved pixel width that is discarded in favor of the group's world width.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupPaint.ts
- size: design
- cause: inheritance flag ignores leaf-local stroke changes
- confidence: sure

## Deep declared metadata can throw out of parseSvg
- where: packages/svg/src/parse.ts:93 (readDocument)
- scenario: Parse a document containing thousands of nested elements in a caller-declared metadata namespace. The metadata walk runs recursively before the guarded geometry walk. If it exhausts the JavaScript stack, the RangeError escapes instead of returning the parse error used for other excessively deep SVG input.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: function
- cause: recursive metadata read outside nesting and error guards
- confidence: sure

## Image tile import drops the image element's opacity
- where: packages/svg/src/patterns.ts:148 (readImagePattern)
- scenario: A user-space pattern contains a tile-sized image with `opacity="0.25"`. Import recognizes the bitmap pattern and keeps its source and dimensions but paints it at full opacity. The pattern paint already has an opacity field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: image opacity omitted when creating the paint
- confidence: sure

## An inherited fill can paint a path whose open geometry should remain unfilled
- where: packages/svg/src/openSubpathFill.ts:89 (pathAsSvgDraws)
- scenario: Export an open triangular path with open-subpath fill disabled and a fill inherited from its group. This function replaces the leaf paint with `none` but retains the fill-inheritance flag. The serializer removes the explicit `fill="none"` because of the flag, so SVG implicitly closes the path and fills the triangle with the group's paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: rewritten fill keeps stale inheritance flag
- confidence: sure

## Leaf transforms are discarded for inherited user-space paints
- where: packages/svg/src/parse.ts:366 (parseLeaf)
- scenario: A group sets a user-space gradient spanning x=0 to x=10, and a child rectangle translates by 100. The parser maps the child's gradient to x=100 through x=110, then marks the child as inheriting it. Scene import and re-export use the group's original gradient instead, painting the translated rectangle with the gradient's end color.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupPaint.ts
- size: design
- cause: inheritance flag discards leaf-local paint coordinates
- confidence: sure

## Metadata attached to a use element vanishes during import
- where: packages/svg/src/parse.ts:255 (parseElement)
- scenario: Parse a `<use href="#shape" m:label="copy"/>` with `m` declared in the parse options. The referenced geometry imports, but the use's own label is never collected. With opacity, the importer creates a wrapper and still omits the metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: use lowering skips its element's metadata
- confidence: sure

## Explicitly prefixed SVG documents fail the root check
- where: packages/svg/src/parse.ts:85 (readDocument)
- scenario: Parse `<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:rect width="10" height="10"/></s:svg>`. This is SVG by namespace and local name, but the root check reads `s:svg` as its tag name and returns an error. Accepting the root alone would still leave prefixed children unrecognized.
- evidence: read
- severity: low
- fix: packages/svg/src/elements.ts, packages/svg/src/lowerLeaf.ts
- size: design
- cause: qualified tag names used for SVG element dispatch
- confidence: sure

## Invalid tile background values pass import and make export throw
- where: packages/svg/src/patterns.ts:114 (readPattern)
- scenario: Import a used tile with `data-weasel-tile='{"kind":"chunks","color":"#000","bg":123}'` and re-export. The reader accepts it as a TilePatternSpec. Tile geometry emits a background rectangle with numeric color, and XML escaping invokes string methods on that number, throwing instead of rejecting the malformed spec during import.
- evidence: read
- severity: low
- fix:
- size: function
- cause: optional tile fields accepted without type validation
- confidence: sure

## Files read

packages/svg/src/metaXml.ts
packages/svg/src/metricScale.ts
packages/svg/src/nestedTspans.ts
packages/svg/src/openSubpathFill.ts
packages/svg/src/paintServers.ts
packages/svg/src/paintThroughMatrix.ts
packages/svg/src/painterLeaf.ts
packages/svg/src/parse.ts
packages/svg/src/patterns.ts

<!-- done: 21 findings, files read: 9 -->
