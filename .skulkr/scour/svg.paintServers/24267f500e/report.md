# svg.paintServers: saturation

Repeated blind reviews of the area `svg.paintServers` (8 files, 1308 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.27, or 40 occasions have run.
Stopped: D44 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report svg.paintServers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       22 |  22 |       23 |  22 |   1 |       80.8 |   57.8 |    84.0% | $0.55 |    $0.02 |     4.1 |
|   3 | codex  |       22 |   7 |       30 |  15 |  14 |       35.4 |    5.4 |    16.9% | $0.48 |    $0.03 |     3.6 |
|   4 | codex  |       22 |   5 |       35 |  16 |   6 |       51.0 |   16.0 |    18.8% | $0.46 |    $0.04 |     3.3 |
|   5 | codex  |       21 |   2 |       37 |  14 |   5 |       52.7 |   15.7 |    13.2% | $0.41 |    $0.05 |     2.8 |
|   6 | codex  |        9 |   9 |       46 |  23 |   5 |       90.1 |   44.1 |    21.4% | $0.58 |    $0.05 |     2.7 |
|   7 | codex  |        6 |   2 |       48 |  21 |   9 |       69.0 |   21.0 |    17.5% | $0.55 |    $0.06 |     2.4 |
|   8 | codex  |        8 |   3 |       51 |  23 |   6 |       89.6 |   38.6 |    18.9% | $0.57 |    $0.07 |     2.8 |
|   9 | codex  |        5 |   1 |       52 |  22 |   8 |       78.9 |   26.9 |    17.1% | $0.39 |    $0.08 |     1.5 |
|  10 | codex  |        9 |   4 |       56 |  25 |   7 |       96.2 |   40.2 |    18.5% | $0.39 |    $0.08 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       43.2 |   24.2 |    27.3% |       – |
| all sources | Chao2     |        11 |       56 |       10.0 |   40.6 |    18.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Import can show artwork hidden by the outer SVG element.                                                    | packages/svg/src/parse.ts:109                                      |     1 |     5 | medium   |
| D2  | Export reorders interleaved siblings in namespaced metadata.                                                | packages/svg/src/metaXml.ts:15 (namespacedElementXml)              |     2 |     3 | medium   |
| D3  | Nested tspans lose CDATA text.                                                                              | packages/svg/src/nestedTspans.ts:95 (tspanStretches)               |     2 |     4 | medium   |
| D4  | Splitting a path assigns vertex widths to the wrong anchors.                                                | packages/svg/src/openSubpathFill.ts:94 (pathAsSvgDraws)            |     2 |     4 | medium   |
| D5  | Splitting a path changes the bounds used to position its object-bounding-box gradient.                      | packages/svg/src/openSubpathFill.ts:78 (pathAsSvgDraws)            |     2 |     4 | medium   |
| D6  | Generated paint and clip IDs can collide with node IDs.                                                     | packages/svg/src/paintServers.ts:36 (PaintServerRegistry.register) |     2 |     4 | medium   |
| D7  | Baking a rotation leaves the stroke nib at its original orientation.                                        | packages/svg/src/paintThroughMatrix.ts:101 (strokeThroughMatrix)   |     2 |     3 | medium   |
| D8  | Baking a mirror puts asymmetric stroke widths on the wrong side.                                            | packages/svg/src/paintThroughMatrix.ts:102 (strokeThroughMatrix)   |     2 |     1 | medium   |
| D9  | SVG export isolates the alpha of painter groups that draw with inherited alpha.                             | packages/svg/src/painterLeaf.ts:97 (lowerGroup)                    |     2 |     4 | medium   |
| D10 | SVG import ignores the outermost SVG element's transform.                                                   | packages/svg/src/parse.ts:107 (readDocument)                       |     2 |     4 | medium   |
| D11 | A valid metadata element named parsererror causes SVG import to abort.                                      | packages/svg/src/parse.ts:82 (readDocument)                        |     2 |     3 | low      |
| D12 | SVG import rejects or drops prefixed SVG elements.                                                          | packages/svg/src/parse.ts:85 (readDocument)                        |     2 |     4 | medium   |
| D13 | Baked scaling fails to scale a stroke inherited by a leaf from its group.                                   | packages/svg/src/parse.ts:366 (parseLeaf)                          |     2 |     4 | medium   |
| D14 | SVG import drops declared namespace metadata on use and nested viewport elements.                           | packages/svg/src/parse.ts:254 (parseElement)                       |     2 |     4 | medium   |
| D15 | A clip wrapper prevents its leaf's geometry animation from binding.                                         | packages/svg/src/parse.ts:267 (parseElement)                       |     2 |     1 | medium   |
| D16 | Image pattern import treats dimensions as unitless numbers.                                                 | packages/svg/src/patterns.ts:136 (readImagePattern)                |     2 |     4 | medium   |
| D17 | Image pattern import stretches images that use default aspect-ratio fitting.                                | packages/svg/src/patterns.ts:145 (readImagePattern)                |     2 |     2 | medium   |
| D18 | Image pattern import ignores the image's opacity.                                                           | packages/svg/src/patterns.ts:148 (readImagePattern)                |     2 |     3 | medium   |
| D19 | Image pattern import ignores the image's display setting.                                                   | packages/svg/src/patterns.ts:148 (readImagePattern)                |     2 |     1 | medium   |
| D20 | Nested tspans with display:none still draw text and consume positions.                                      | packages/svg/src/nestedTspans.ts:93 (tspanStretches)               |     2 |     3 | medium   |
| D21 | A nested viewport can overwrite its only child's ID or lose its own ID.                                     | packages/svg/src/parse.ts:282 (parseElement)                       |     2 |     1 | medium   |
| D22 | Nested viewport transform animations lack a transform record.                                               | packages/svg/src/parse.ts:279 (parseElement)                       |     2 |     1 | medium   |
| D23 | Malformed tile attributes can pass import and then cause export to throw.                                   | packages/svg/src/patterns.ts:114 (readPattern)                     |     2 |     3 | medium   |
| D24 | SVG import ignores the root element's clip-path.                                                            | packages/svg/src/parse.ts:116 (readDocument)                       |     3 |     1 | medium   |
| D25 | A leaf loses its non-scaling stroke flag when it inherits its stroke from a group.                          | packages/svg/src/parse.ts:366 (parseLeaf)                          |     3 |     2 | medium   |
| D26 | Drawing a use copy overwrites the animated source shape's transform data.                                   | packages/svg/src/parse.ts:361 (parseLeaf)                          |     3 |     2 | medium   |
| D27 | Baking a reflection leaves the object-bounding-box gradient pointing in its original direction.             | packages/svg/src/paintThroughMatrix.ts:31 (fillThroughMatrix)      |     3 |     3 | medium   |
| D28 | A trimmed path loses its ID when SVG export wraps it in a group.                                            | packages/svg/src/openSubpathFill.ts:101 (drawsAsGroup)             |     3 |     1 | medium   |
| D29 | Exporting nested namespace metadata can emit unbound XML prefixes.                                          | packages/svg/src/metaXml.ts:18 (namespacedElementXml)              |     3 |     2 | medium   |
| D30 | Nested tspans consume position slots for whitespace the SVG renderer discards.                              | packages/svg/src/nestedTspans.ts:90 (tspanStretches)               |     3 |     1 | medium   |
| D31 | Splitting a stroke can change which subpath paints on top.                                                  | packages/svg/src/openSubpathFill.ts:113 (withFill)                 |     4 |     1 | low      |
| D32 | Absolute stroke trim distances remain in source units when geometry is scaled.                              | packages/svg/src/metricScale.ts:50 (scaleStroke)                   |     4 |     1 | medium   |
| D33 | Nested SVGs with many siblings can be rejected as too deeply nested.                                        | packages/svg/src/parse.ts:193 (readChildren)                       |     4 |     1 | low      |
| D34 | A clipped leaf loses its own ID inside the synthesized group.                                               | packages/svg/src/parse.ts:267 (parseElement)                       |     4 |     1 | medium   |
| D35 | Deep declared metadata bypasses the parser's nesting limit and error return.                                | packages/svg/src/parse.ts:93 (readDocument)                        |     4 |     2 | low      |
| D36 | An inherited fill can paint a path whose open geometry should remain unfilled.                              | packages/svg/src/openSubpathFill.ts:89 (pathAsSvgDraws)            |     5 |     1 | medium   |
| D37 | Leaf transforms are discarded for inherited user-space paints.                                              | packages/svg/src/parse.ts:366 (parseLeaf)                          |     5 |     1 | medium   |
| D38 | Splitting a path assigns vertex widths to the wrong anchors.                                                | packages/svg/src/openSubpathFill.ts:94 (pathAsSvgDraws)            |     – |     0 | medium   |
| D39 | Splitting a path changes the bounds used to position its object-bounding-box gradient.                      | packages/svg/src/openSubpathFill.ts:78 (pathAsSvgDraws)            |     – |     0 | medium   |
| D40 | A trimmed path loses its ID when SVG export wraps it in a group.                                            | packages/svg/src/openSubpathFill.ts:101 (drawsAsGroup)             |     – |     0 | medium   |
| D41 | Splitting a stroke can change which subpath paints on top.                                                  | packages/svg/src/openSubpathFill.ts:113 (withFill)                 |     – |     0 | low      |
| D42 | An inherited fill can paint a path whose open geometry should remain unfilled.                              | packages/svg/src/openSubpathFill.ts:89 (pathAsSvgDraws)            |     – |     0 | medium   |
| D43 | Generated paint and clip IDs can collide with node IDs.                                                     | packages/svg/src/paintServers.ts:36 (PaintServerRegistry.register) |     – |     0 | medium   |
| D44 | Metadata siblings from different namespaces change order on export                                          | packages/svg/src/metaXml.ts:74 (metaElementsXml)                   |     6 |     5 | medium   |
| D45 | A text-only metadata content list is silently dropped on export                                             | packages/svg/src/metaXml.ts:74 (metaElementsXml)                   |     6 |     1 | low      |
| D46 | Nested tspan rotation loses a value after a preserved space                                                 | packages/svg/src/nestedTspans.ts:139 (tspanStretches)              |     6 |     5 | medium   |
| D47 | Deeply nested tspans bypass the SVG nesting limit                                                           | packages/svg/src/nestedTspans.ts:151 (keptIn)                      |     6 |     3 | low      |
| D48 | Whitespace-only mixed metadata content loses significant spaces                                             | packages/svg/src/namespaceMeta.ts:36 (NamespacedElement.content)   |     6 |     2 | medium   |
| D49 | A decoration using currentColor can change color without an import warning                                  | packages/svg/src/own.ts:52 (ruled)                                 |     6 |     1 | low      |
| D50 | Splitting an outlined stroke erases zero-length subpaths reached by its trim                                | packages/svg/src/openSubpathFill.ts:131 (trimOnPart)               |     6 |     3 | medium   |
| D51 | An escaped fragment in a marker key points to the wrong SVG ID                                              | packages/svg/src/paintServers.ts:109 (markerId)                    |     6 |     1 | low      |
| D52 | Exported clips fill open subpaths that the renderer excludes                                                | packages/svg/src/paintServers.ts:171 (toDefsXml)                   |     6 |     3 | medium   |
| D53 | Splitting a marked stroke paints overlapping shafts twice                                                   | packages/svg/src/openSubpathFill.ts:109 (strokeParts)              |     7 |     2 | medium   |
| D54 | CSS transforms on clip shapes can disappear without a warning                                               | packages/svg/src/own.ts:92 (OWN.clipShape)                         |     7 |     1 | low      |
| D55 | IDs on metadata elements can collide with generated paint IDs on export.                                    | packages/svg/src/paintServers.ts:34 (PaintServerRegistry)          |     8 |     1 | medium   |
| D56 | Custom markers lose their registered identity when exported under an ID prefix.                             | packages/svg/src/paintServers.ts:162 (toDefsXml)                   |     8 |     3 | medium   |
| D57 | Explicit inherit inside a use instance resolves against the original DOM parent instead of the use element. | packages/svg/src/own.ts:104 (ownRaw)                               |     8 |     1 | medium   |
| D58 | Splitting a path strips the explicit no-fill from its first stroke piece, so an inherited fill can paint it | packages/svg/src/openSubpathFill.ts:192 (pathAsSvgDraws)           |     9 |     1 | medium   |
| D59 | Splitting a path can lose the original bounding box used to position a gradient it inherits.                | packages/svg/src/openSubpathFill.ts:190 (pathAsSvgDraws)           |    10 |     1 | medium   |
| D60 | Projecting a trim onto each part measures the entire path again every time.                                 | packages/svg/src/openSubpathFill.ts:131 (trimOnPart)               |    10 |     1 | medium   |
| D61 | A font-specified text decoration thickness is silently discarded on import.                                 | packages/svg/src/own.ts:52 (ruled)                                 |    10 |     1 | low      |
| D62 | Transparent paint-server fallback colors become fully opaque.                                               | packages/svg/src/paintServers.ts:207 (paintFallback)               |    10 |     1 | medium   |
