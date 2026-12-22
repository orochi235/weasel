## Metadata export groups interleaved children by namespace
- where: packages/svg/src/metaXml.ts:75 (metaElementsXml)
- scenario: Import an SVG group whose declared metadata children are ordered <a:step/>, <b:step/>, <a:step/>. Export writes both a:step elements before b:step, changing the order promised by the lossless metadata model.
- evidence: read
- severity: medium
- fix: packages/svg/src/namespaceMeta.ts, packages/svg/src/readMeta.ts
- size: design
- cause: document order is stored only within individual prefix buckets
- confidence: sure

## Nested tspan positions drift after a preserved space
- where: packages/svg/src/nestedTspans.ts:137 (tspanStretches)
- scenario: Import <text><tspan x="10 20 30 40 50"><tspan xml:space="preserve">A </tspan> B<tspan>C</tspan></tspan></text>. The preserved run leaves KeptChars in its after-space state. The following default-space run keeps its leading space in collapseRunWhitespace, which explicitly resets that state after preserved text, but the tspan position slicer counts only B. C gets x=40 instead of x=50.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: function
- cause: the positioning counter and run whitespace collapse disagree at preserve boundaries
- confidence: sure

## Splitting a path strips the explicit no-fill from its first stroke piece
- where: packages/svg/src/openSubpathFill.ts:192 (pathAsSvgDraws)
- scenario: Serialize a child with inherits.fill=true under a group with a red fill. Give the child two open triangular subpaths, an open-subpath fill policy of none, and an end marker so the exporter splits the stroke. The synthetic group's first stroke path has fill=none, but the original leaf's inherited fill is still passed to fitLeafXml, which removes fill=none. The enclosing red fill then paints the first open triangle, which should be transparent.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: line
- cause: original leaf fill inheritance applied to a synthetic group's first child
- confidence: sure

## Scoped custom marker definitions lose their registered keys on reimport
- where: packages/svg/src/paintServers.ts:162 (toDefsXml)
- scenario: Register an unsized marker named badge with a toSvg hook that writes a standard marker using the supplied ID. Serialize a path using badge with idPrefix="icon-". The hook emits id="icon-badge", but the custom branch does not record the key badge as the normal marker writer does. Import then has no registered marker under icon-badge and reads the definition as an anonymous drawn marker instead of recovering the badge reference. A node ID collision also triggers this without idPrefix.
- evidence: read
- severity: medium
- size: function
- cause: custom marker writer bypasses the key annotation after ID rewriting
- confidence: sure

## Metadata drops significant whitespace between its nested elements
- where: packages/svg/src/namespaceMeta.ts:6 (NamespaceMeta)
- scenario: Import declared metadata such as <m:label xml:space="preserve"><m:word>one</m:word> <m:word>two</m:word></m:label>. The reader's orderedContent drops the text-only separator because trim() makes it empty and both children have the same key. Export joins the children without the space, violating the documented lossless round trip.
- evidence: read
- severity: low
- fix: packages/svg/src/readMeta.ts
- size: line
- cause: mixed-content detection ignores whitespace-only text nodes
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
<!-- done: 5 findings, files read: 8 -->
