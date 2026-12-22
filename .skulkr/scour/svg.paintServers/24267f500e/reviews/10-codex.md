## Metadata export changes sibling order across declared namespaces
- where: packages/svg/src/metaXml.ts:77 (metaElementsXml)
- scenario: Parse a group with metadata children `<a:item/><b:item/><a:item/>` and both namespaces configured. The reader preserves order within each prefix bucket. Export writes both a elements together before or after the b element, losing the source sequence promised by NamespaceMeta.
- evidence: read
- severity: medium
- fix: packages/svg/src/namespaceMeta.ts, packages/svg/src/readMeta.ts
- size: design
- cause: sibling order stored per namespace
- confidence: sure

## Nested position lists lose a slot after preserved whitespace
- where: packages/svg/src/nestedTspans.ts:136 (tspanStretches)
- scenario: Import `<text><tspan x="10 20 30 40"><tspan xml:space="preserve">A </tspan> B</tspan></text>`. The counter treats the leading space in the second stretch as already collapsed into the preserved trailing space, so the second stretch receives only x=30. The run whitespace pass explicitly keeps a space following preserved text, so that stretch has two characters and B needs x=40.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: function
- cause: position slicing and run collapse use different whitespace state
- confidence: sure

## Nested text bypasses the SVG nesting limit
- where: packages/svg/src/nestedTspans.ts:154 (keptIn)
- scenario: Import a text element containing more than 512 nested tspans. Text recursion goes directly through shownText, keptIn and the stretch walk, so over-limit content is still visited and drawn, and a sufficiently deep tree can exhaust the JS stack instead of returning a bounded import with a warning.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts, packages/svg/src/readText.ts
- size: function
- cause: text traversals bypass the parser depth guard
- confidence: sure

## A split path can lose the original bounding box of its inherited gradient
- where: packages/svg/src/openSubpathFill.ts:190 (pathAsSvgDraws)
- scenario: Serialize a group with a bounds-relative gradient fill and a child inheriting it whose polygon combines a first open triangular subpath and a second closed one, with open-subpath fill disabled and an end marker. Export emits a closed fill-only path and separate stroke paths. framedOn sets the fill-only path to the gradient in the original whole-path box, but nodeXml passes the original fill inheritance flag to fitLeafXml for the generated group. The fit removes the first path's explicit gradient and restores the ancestor's box-relative gradient in the smaller closed path's box.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: line
- cause: original fill inheritance retained across grouped lowering
- confidence: sure

## Splitting a translucent stroke darkens overlapping subpaths
- where: packages/svg/src/openSubpathFill.ts:110 (strokeParts)
- scenario: Serialize a path with two crossing open subpaths, stroke opacity 0.5 and an end marker. Each subpath becomes an independently painted path with stroke opacity 0.5. The crossing now receives both applications, producing 0.75 coverage where a single stroke operation paints the union at 0.5.
- evidence: read
- severity: medium
- size: design
- cause: splitting the stroke also splits its paint compositing
- confidence: likely

## Part trim projection repeatedly measures the entire path
- where: packages/svg/src/openSubpathFill.ts:131 (trimOnPart)
- scenario: Export a marked, trimmed compound path containing many disconnected segments, such as a diagram imported as one path. Every emitted subpath recomputes the full trim resolution, splits the original path again and measures all subpaths again. Preparation grows quadratically even when each emitted part selects one simple segment.
- evidence: read
- severity: medium
- size: function
- cause: whole-path trim measurements rebuilt per piece
- confidence: sure

## Font-specified decoration thickness is silently discarded
- where: packages/svg/src/own.ts:52 (ruled)
- scenario: Import SVG text with `text-decoration:underline;text-decoration-thickness:from-font`. The thickness rule declares this value harmless even when the font's underline metric differs from the kit's chosen thickness. The underline is imported with the kit thickness and the unsupported feature warning is suppressed.
- evidence: read
- severity: low
- size: line
- cause: thickness value treated as an equivalent default
- confidence: sure

## Custom marker definitions lose their registered identity when their IDs change
- where: packages/svg/src/paintServers.ts:159 (PaintServerRegistry.toDefsXml)
- scenario: Register a marker with toSvg that emits an ordinary SVG marker definition and export a path referencing it with idPrefix set. The writer passes the scoped ID to the handler and emits its markup without the private marker key. On reimport the scoped ID is absent from the marker registry, so the marker is reconstructed from SVG or dropped if its drawing is unsupported. The original registered entry should still be selected.
- evidence: read
- severity: medium
- fix: packages/svg/src/markerDefs.ts
- size: function
- cause: custom marker branch bypasses logical key metadata
- confidence: sure

## Transparent paint-server fallbacks become fully opaque
- where: packages/svg/src/paintServers.ts:207 (paintFallback)
- scenario: Export a conic gradient fading from transparent blue (#0000ff00). The kind supplies its first stop as fallback, whose alpha the writer strips. A viewer without the private paint server draws opaque blue instead of the transparent fallback color.
- evidence: read
- severity: medium
- size: function
- cause: fallback conversion discards alpha
- confidence: sure

## Files read

packages/svg/src/metaXml.ts
packages/svg/src/metricScale.ts
packages/svg/src/namespaceMeta.ts
packages/svg/src/nestedTspans.ts
packages/svg/src/nestingLimit.ts
packages/svg/src/openSubpathFill.ts
packages/svg/src/own.ts
packages/svg/src/paintServers.ts

<!-- done: 9 findings, files read: 8 -->
