## Declared metadata siblings change order across namespaces
- where: packages/svg/src/metaXml.ts:77 (metaElementsXml)
- scenario: Parse a group with declared metadata children <a:step/>, <b:step/>, <a:step/> in that order, then serialize with the same namespace mapping. Export puts both a:step elements together, changing the order of an extension's steps despite the lossless round-trip contract.
- evidence: read
- severity: medium
- fix: packages/svg/src/namespaceMeta.ts, packages/svg/src/readMeta.ts
- size: design
- cause: sibling order is stored and emitted per namespace bucket
- confidence: sure

## Nested tspan position lists lose a space after a preserved run
- where: packages/svg/src/nestedTspans.ts:139 (tspanStretches)
- scenario: In <tspan x="10 20 30 40"><tspan xml:space="preserve">A </tspan> <tspan>B</tspan></tspan>, the counter ends the preserved run in afterSpace and gives the intervening space zero positions. The downstream run collapse preserves that space after the preserved run, so B receives x=30 where the fourth character should receive x=40.
- evidence: read
- severity: medium
- fix: packages/svg/src/textWhitespace.ts
- size: function
- cause: positioning and run collapse disagree at a preserve-to-collapse boundary
- confidence: sure

## Splitting a marked stroke paints overlapping shafts twice
- where: packages/svg/src/openSubpathFill.ts:109 (strokeParts)
- scenario: Export one path made of two crossing open subpaths with a half-opacity stroke and an end arrow. Each subpath becomes a separate SVG path with its own stroke opacity, darkening the crossing. A single stroke paints its combined shaft region at the specified opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts, packages/svg/src/strokeOutlineSvg.ts
- size: design
- cause: marker placement lowers the shaft to independently composited strokes
- confidence: likely

## Splitting a trimmed outline drops zero-length round caps inside the trim window
- where: packages/svg/src/openSubpathFill.ts:141 (trimOnPart)
- scenario: Export M0 0L20 0 M30 0L30 0 M40 0L60 0 with a round cap, variable widths, end arrows and trim from 0.25 to 0.75. The stroke window includes the round dot at x=30, but the per-subpath trim has no positive-length intersection there and marks it as drawing nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the length intersection discards zero-length runs that the stroke window keeps
- confidence: sure

## SVG clips fill open contours that the clip path excludes
- where: packages/svg/src/paintServers.ts:167 (PaintServerRegistry.toDefsXml)
- scenario: Serialize a group clipped by a path with one closed triangle and one open three-point contour under openFill='none'. The SVG clip includes both triangles because SVG implicitly closes the second contour, exposing content the clip should hide. The PDF clip test covers this exact mixed path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip definitions serialize raw geometry without applying the path's open-fill rule
- confidence: sure

## CSS transforms on clip shapes can disappear without a warning
- where: packages/svg/src/own.ts:92 (OWN.clipShape)
- scenario: Import a group clipped by a clipPath containing a rect with style="translate: 20px". The clip outline stays at the original position because the individual translate property is unsupported. The clipShape rule classifies it as inert and suppresses the warning that the equivalent declaration on a visible rect gets.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clip geometry inherits the diagnostic rules for properties with no effect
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

<!-- done: 6 findings, files read: 8 -->
