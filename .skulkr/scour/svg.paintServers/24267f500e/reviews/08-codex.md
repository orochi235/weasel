## Position lists shift after a preserved span that ends in a space
- where: packages/svg/src/nestedTspans.ts:130 (tspanStretches)
- scenario: In an outer tspan with rotate="10 20 30 40", put "A " in a nested xml:space="preserve" tspan, then a default-space text node with one space, then "B" in another nested tspan. The run collapser keeps both spaces, but the list counter skips the default-space one and assigns B 30 degrees instead of 40.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: line
- cause: the two whitespace consumers disagree at the preserve boundary
- confidence: sure

## Nested text bypasses the SVG element nesting limit
- where: packages/svg/src/nestedTspans.ts:151 (keptIn)
- scenario: Import an SVG containing a text element with thousands of nested tspans around a label. The text helpers recursively descend independently of the scene traversal limit and can exhaust the call stack instead of warning and omitting content past the documented limit.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts
- size: design
- cause: text traversal has no depth budget
- confidence: sure

## Declared metadata namespaces lose their relative sibling order
- where: packages/svg/src/namespaceMeta.ts:11 (NamespaceMeta)
- scenario: Parse adjacent root children <a:step/>, <b:step/>, <a:step/> with a and b declared, then serialize with the same options. Both a steps are emitted together because each prefix gets its own bucket and content sequence. A consumer reading the metadata as an ordered sequence sees the b step move.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/metaXml.ts
- size: design
- cause: document order is stored only within each prefix
- confidence: sure

## Metadata element IDs can collide with generated paint IDs
- where: packages/svg/src/paintServers.ts:34 (PaintServerRegistry)
- scenario: Round-trip an SVG with a declared metadata child <app:record id="grad0"/> and a shape with a gradient. The metadata id survives import and is written verbatim, but the registry reserves only scene-node IDs and can assign grad0 to the first gradient. The output duplicates a document ID and changes what a lookup of grad0 can return.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: ID reservation excludes emitted metadata elements
- confidence: sure

## Custom markers lose their registered identity under an export prefix
- where: packages/svg/src/paintServers.ts:162 (toDefsXml)
- scenario: Register a marker with a toSvg callback that emits a standard marker under the supplied id. Export a stroke using that marker with idPrefix set, then reimport with the marker still registered. The callback receives the prefixed ID and the writer adds no key metadata. Import cannot resolve that ID to the registered marker, so it attempts to reconstruct a drawing instead of restoring the original key.
- evidence: read
- severity: medium
- fix: packages/svg/src/markerDefs.ts, packages/svg/src/readMarkers.ts
- size: function
- cause: custom marker output bypasses the marker key attribute
- confidence: sure

## Clip paths fill subpaths that the engine leaves open
- where: packages/svg/src/paintServers.ts:169 (toDefsXml)
- scenario: Export a group clipped by a closed contour plus a separate, concave open contour with openFill set to none. The renderer's stencil fill excludes the open contour. The exported SVG clip implicitly closes it and reveals the group's contents inside the extra region.
- evidence: read
- severity: medium
- size: function
- cause: clip geometry is serialized without applying its open-fill rule
- confidence: sure

## Explicit inheritance follows the original DOM parent inside a use instance
- where: packages/svg/src/own.ts:104 (ownRaw)
- scenario: Put a rect with opacity="inherit" in defs and reference it from a use with opacity=".5". In SVG the instance rect inherits .5 from the use, whose own .5 opacity then composites the instance. The importer follows the source rect's parent into defs, leaves the instance rect opaque, and gives the result only the use's .5 opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/use.ts, packages/svg/src/parse.ts
- size: design
- cause: explicit inheritance bypasses the instance parent
- confidence: sure

## Splitting an outlined trimmed stroke discards zero-length runs
- where: packages/svg/src/openSubpathFill.ts:143 (trimOnPart)
- scenario: Export an outlined stroke with per-vertex widths, round caps and end markers, on a path with a line and a zero-length subpath at the window's end. The full trim includes the dot adjoining the end of the selected line. Export splits the marked path and assigns the dot an empty trim because its intersection has zero length, so it disappears.
- evidence: read
- severity: low
- size: function
- cause: trim projection requires a positive-length overlap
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

<!-- done: 8 findings, files read: 8 -->
