# svg.readers: saturation

Repeated blind reviews of the area `svg.readers` (9 files, 1467 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (9.7%). The next defect should cost about $0.13. `skulkr scour report svg.readers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       34 |  33 |       34 |  33 |   1 |      166.0 |  132.0 |    88.9% | $0.66 |    $0.02 |     4.5 |
|   3 | codex  |       26 |   6 |       40 |  19 |  21 |       45.7 |    5.7 |    14.8% | $0.43 |    $0.03 |     3.2 |
|   4 | codex  |       34 |   8 |       48 |  18 |  13 |       57.3 |    9.3 |    12.8% | $0.59 |    $0.04 |     4.0 |
|   5 | codex  |       24 |   1 |       49 |  15 |  11 |       57.2 |    8.2 |     9.2% | $0.42 |    $0.04 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       49 |       57.5 |    8.5 |     9.7% |       – |
| all sources | Chao2     |         6 |       49 |        5.0 |    8.5 |     9.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                              | where                                                      | first | codex | severity |
|-----|-------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | SVG text import ignores individual spans’ xml:space overrides.                      | packages/svg/src/readRuns.ts:96                            |     1 |     3 | medium   |
| D2  | Prefixed SVG marker definitions cannot be resolved.                                 | packages/svg/src/readMarkers.ts:55 (ingestMarkers)         |     2 |     1 | low      |
| D3  | Percentage marker references are used as raw coordinates.                           | packages/svg/src/readMarkers.ts:154 (markerRef)            |     2 |     2 | medium   |
| D4  | Zero-sized marker viewports still produce drawable markers.                         | packages/svg/src/readMarkers.ts:237 (markerEntryFrom)      |     2 |     4 | medium   |
| D5  | Marker child transforms scale geometry but leave outline width unchanged.           | packages/svg/src/readMarkers.ts:292 (markerEntryFrom)      |     2 |     3 | medium   |
| D6  | Explicit positive marker angles fall back to zero.                                  | packages/svg/src/readMarkers.ts:169 (markerOrient)         |     2 |     4 | low      |
| D7  | Metadata attributes beginning with xmlns are discarded.                             | packages/svg/src/readMeta.ts:62 (collectNamespacedElement) |     2 |     4 | low      |
| D8  | Standalone CDATA text disappears when there is no x or dx attribute.                | packages/svg/src/readRuns.ts:66 (readRuns)                 |     2 |     4 | medium   |
| D9  | Display-none tspans contribute visible text and advance.                            | packages/svg/src/readRuns.ts:58 (readRuns)                 |     2 |     4 | medium   |
| D10 | A nested relative font size resolves against the text root.                         | packages/svg/src/readRuns.ts:181 (readTspanRun)            |     2 |     4 | medium   |
| D11 | Normal letter spacing on a tspan inherits the surrounding tracking.                 | packages/svg/src/readRuns.ts:185 (readTspanRun)            |     2 |     2 | medium   |
| D12 | A tspan cannot reset an outer tspan's baseline shift to zero.                       | packages/svg/src/readRuns.ts:186 (readTspanRun)            |     2 |     3 | medium   |
| D13 | Absolute baseline shifts inside nested tspans use the wrong em denominator.         | packages/svg/src/readRuns.ts:187 (readTspanRun)            |     2 |     3 | medium   |
| D14 | Tspan color overrides leave inherited currentColor paints unchanged.                | packages/svg/src/readRuns.ts:201 (readTspanRun)            |     2 |     4 | medium   |
| D15 | Tspan non-scaling stroke is ignored on its own.                                     | packages/svg/src/readRuns.ts:205 (readTspanRun)            |     2 |     4 | medium   |
| D16 | A first tspan's absolute x is ignored.                                              | packages/svg/src/readRuns.ts:85 (readRuns)                 |     2 |     2 | medium   |
| D17 | Region SVG export omits pose-driven clips.                                          | packages/svg/src/regionSvgNodes.ts:126 (regionSvgNodes)    |     2 |     4 | medium   |
| D18 | Region export draws the operands of boolean groups.                                 | packages/svg/src/regionSvgNodes.ts:121 (regionSvgNodes)    |     2 |     4 | high     |
| D19 | Region export loses inherited paint on derived paths.                               | packages/svg/src/regionSvgNodes.ts:81 (derivedNodes)       |     2 |     3 | medium   |
| D20 | Region export ignores a derived node's own rotation and transform.                  | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)    |     2 |     1 | medium   |
| D21 | Region culling ignores bounds from an explicitly supplied painter.                  | packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)    |     2 |     2 | medium   |
| D22 | Region culling discards children that reach the region through copies.              | packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)    |     2 |     4 | medium   |
| D23 | Dash density is decided before marker insets shorten the shaft.                     | packages/svg/src/resolvedDashes.ts:34 (pathDashes)         |     2 |     4 | low      |
| D24 | A seated head that consumes the whole shaft leaves the full stroke visible.         | packages/svg/src/seatedHeads.ts:44 (cutShaft)              |     2 |     4 | medium   |
| D25 | Seating markers moves a bounds-relative stroke gradient.                            | packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)       |     2 |     1 | medium   |
| D26 | Marker opacity is discarded for a single filled part.                               | packages/svg/src/readMarkers.ts:290 (markerEntryFrom)      |     2 |     3 | medium   |
| D27 | Metadata collection reorders interleaved namespaced siblings.                       | packages/svg/src/readMeta.ts:78 (collectNamespacedElement) |     2 |     2 | medium   |
| D28 | Mixed text and elements lose the surrounding metadata text.                         | packages/svg/src/readMeta.ts:82 (collectNamespacedElement) |     2 |     1 | medium   |
| D29 | Explicit inheritance of vector-effect loses non-scaling strokes.                    | packages/svg/src/readPaint.ts:118 (isNonScalingStroke)     |     2 |     1 | low      |
| D30 | Fixed-angle seated markers shift along the head angle instead of the shaft tangent. | packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)       |     2 |     3 | medium   |
| D31 | Text measures its box before defaulting SVG direction to ltr.                       | packages/svg/src/readText.ts:154 (parseTextElement)        |     2 |     1 | low      |
| D32 | Cutting a shaft for an end marker removes mid markers on the cut segment.           | packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)       |     2 |     3 | medium   |
| D33 | Marker viewport dimensions ignore SVG length units.                                 | packages/svg/src/readMarkers.ts:239 (markerEntryFrom)      |     2 |     3 | low      |
| D34 | Region export bypasses a supplied painter for a node with a derived path.           | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)    |     2 |     2 | medium   |
| D35 | A declared line count can make SVG text import exhaust memory.                      | packages/svg/src/readRuns.ts:84 (readRuns)                 |     3 |     1 | low      |
| D36 | Initial typography declarations on a tspan fail to reset the parent's settings.     | packages/svg/src/readRuns.ts:171 (readTspanRun)            |     3 |     2 | medium   |
| D37 | SVG import drops tspan opacity.                                                     | packages/svg/src/readRuns.ts:198 (readTspanRun)            |     3 |     2 | medium   |
| D38 | Marker paths ignore the SVG fill-rule.                                              | packages/svg/src/readMarkers.ts:303 (markerEntryFrom)      |     3 |     2 | medium   |
| D39 | Text from an undeclared metadata child is copied into its parent.                   | packages/svg/src/readMeta.ts:83 (collectNamespacedElement) |     3 |     3 | low      |
| D40 | Fontless text width estimation ignores styled run sizes.                            | packages/svg/src/readText.ts:46 (laidOutWidth)             |     3 |     2 | medium   |
| D41 | Explicit baseline-shift inheritance drops the enclosing text's shift.               | packages/svg/src/readRuns.ts:61 (readRuns)                 |     4 |     1 | low      |
| D42 | SVG text is measured before the declared tab size takes effect.                     | packages/svg/src/readText.ts:188 (parseTextElement)        |     4 |     1 | low      |
| D43 | Context-stroke marker paint ignores its own paint opacity.                          | packages/svg/src/readMarkers.ts:187 (markerPaint)          |     4 |     1 | medium   |
| D44 | SVG region export passes a reduced node to the copy callback.                       | packages/svg/src/regionSvgNodes.ts:127 (regionSvgNodes)    |     4 |     1 | medium   |
| D45 | Reused text can compute its vertical position from the wrong font size.             | packages/svg/src/readText.ts:136 (parseTextElement)        |     4 |     2 | medium   |
| D46 | Whitespace-only metadata text disappears during round-trip.                         | packages/svg/src/readMeta.ts:83 (collectNamespacedElement) |     4 |     1 | low      |
| D47 | A derived mark with no current path exports its authored fallback.                  | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)    |     4 |     1 | medium   |
| D48 | Strict SVG export silently drops vertex colors on derived geometry.                 | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)    |     4 |     1 | medium   |
| D49 | Deeply nested metadata can exhaust the call stack during SVG import.                | packages/svg/src/readMeta.ts:80 (collectNamespacedElement) |     5 |     1 | low      |
