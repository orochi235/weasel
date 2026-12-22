## Metadata siblings from different namespaces change order on export
- where: packages/svg/src/metaXml.ts:74 (metaElementsXml)
- scenario: Parse an SVG group with children <a:item/><b:item/><a:item/> and both namespaces configured, then serialize its metadata with the same configuration. The two a:item elements come out together because export iterates namespace buckets. Opaque XML consumers can depend on the original sibling order promised by NamespaceMeta.
- evidence: read
- severity: medium
- fix: packages/svg/src/namespaceMeta.ts, packages/svg/src/readMeta.ts
- size: design
- cause: document order stored only within each prefix
- confidence: sure

## A text-only metadata content list is silently dropped
- where: packages/svg/src/metaXml.ts:74 (metaElementsXml)
- scenario: A caller supplies documentMeta with a declared prefix bucket containing content: [{ text: 'caption' }] and no elements. NamespaceMeta permits this and documents that export follows content when present. Export skips the whole bucket before inspecting content.
- evidence: read
- severity: low
- fix: packages/svg/src/namespaceMeta.ts
- size: design
- cause: bucket content accepts text without an element map
- confidence: sure

## Nested tspan rotation loses a value after a preserved space
- where: packages/svg/src/nestedTspans.ts:139 (tspanStretches)
- scenario: In <text><tspan rotate="10 20 30 40"><tspan xml:space="preserve">A </tspan> B</tspan></text>, the counter skips the leading space in the following stretch because the preceding preserved span ends in a space. Run whitespace processing explicitly keeps that leading space. The proxy gets a one-value list containing 30, which the glyph reader repeats, so B takes 30 degrees instead of 40.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: function
- cause: preserved runs reset collapse state differently from position indexing
- confidence: sure

## Deeply nested tspans bypass the SVG nesting limit
- where: packages/svg/src/nestedTspans.ts:151 (keptIn)
- scenario: Parse an SVG text element with generated nested tspans deeper than 512. Once the outer tspan reaches tspanStretches, its pre-count, shown-text scan and recursive walk have no depth guard. Text below the documented cap still participates, and sufficiently deep input can overflow the stack.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts
- size: design
- cause: nested text traversal bypasses bounded element traversal
- confidence: sure

## Whitespace-only mixed metadata content loses significant spaces
- where: packages/svg/src/namespaceMeta.ts:36 (NamespacedElement.content)
- scenario: Parse a declared metadata element <app:label xml:space="preserve"><app:word>A</app:word> <app:word>B</app:word></app:label> and serialize it. The ASCII space is discarded because orderedContent only records mixed content that contains non-whitespace text or interleaved child names. The preserved label's child text then reads as AB instead of A B.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts
- size: function
- cause: mixed-content detection ignores significant whitespace
- confidence: sure

## A decoration using currentColor can change color without an import warning
- where: packages/svg/src/own.ts:52 (ruled)
- scenario: Import <text style="fill: red; color: blue; text-decoration-line: underline; text-decoration-color: currentColor">Label</text>. SVG resolves currentColor from color, so the underline is blue. The imported decoration uses the red text fill, and the currentColor exception suppresses the visual loss warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: decoration color compares a keyword without resolving the text fill
- confidence: sure

## Splitting an outlined stroke erases zero-length subpaths reached by its trim
- where: packages/svg/src/openSubpathFill.ts:131 (trimOnPart)
- scenario: Export a polygon path with a closed triangle followed by a zero-length open line, openFill set to none, a visible fill, and a round-cap variable-width stroke with trim: {}. The closed fill and open stroke are split. The renderer includes adjacent zero-length runs at a covered trim boundary, but the open part's length interval cannot satisfy hi > lo, so it gets NOTHING_DRAWN and loses the dot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positive-length intersection discards reached dots
- confidence: sure

## An escaped fragment in a marker key points to the wrong SVG ID
- where: packages/svg/src/paintServers.ts:109 (markerId)
- scenario: Export an unsized marker with no inset and a key such as head%20tip, supplied as a marker drawing or a registered key. markerDefOf passes the percent escape through as the literal element ID. The emitted url(#head%20tip) resolves against the decoded fragment head tip, so the SVG viewer cannot find the marker.
- evidence: read
- severity: low
- fix: packages/svg/src/markerDefs.ts
- size: line
- cause: marker ID safety check permits URL escapes
- confidence: likely

## Exported clips fill open subpaths that the renderer excludes
- where: packages/svg/src/paintServers.ts:171 (toDefsXml)
- scenario: Serialize a clipped group whose clip is a polygon with openFill: 'none', a closed rectangle, and a separate open triangle. The engine's stencil fill excludes the open triangle. The exporter gives SVG the entire path, so SVG implicitly closes the triangle and reveals content in both regions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip definition omits the path's open-fill rule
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
