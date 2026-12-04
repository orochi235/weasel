# svg.part2_1: saturation

Repeated blind reviews of the area `svg.part2_1` (14 files, 1297 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.34. `skulkr scour report svg.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.31 |    $0.33 |     2.3 |
|   2 | claude |        0 |   0 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.38 |    $0.67 |     3.4 |
|   3 | claude |        2 |   2 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $1.01 |    $0.62 |     3.1 |
|   4 | claude |        2 |   1 |        7 |   6 |   1 |       12.6 |    5.6 |    67.5% | $0.81 |    $0.64 |     2.1 |
|   5 | claude |        3 |   0 |        7 |   4 |   2 |       10.2 |    3.2 |    29.1% | $0.78 |    $0.76 |     2.4 |
|   6 | claude |        2 |   0 |        7 |   4 |   1 |        9.5 |    2.5 |    28.0% | $1.22 |    $0.93 |     3.3 |
|   7 | claude |        3 |   1 |        8 |   4 |   2 |       11.4 |    3.4 |    21.4% | $0.72 |    $0.91 |     2.1 |
|   8 | claude |        4 |   3 |       11 |   7 |   2 |       21.7 |   10.7 |    32.4% | $1.17 |    $0.76 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         9 |       12 |        8.0 |    7.3 |    28.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                           | first | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Generated definition IDs are not reserved against authored node IDs, producing duplicate IDs and ambiguous fragment references on export                           | packages/svg/src/serialize.ts:47                                                |     8 |      1 | medium   |
| D2  | Symbol branch of use skips systemLanguage/requiredExtensions checks, so a symbol with failing conditions still imports                                             | packages/svg/src/use.ts:55                                                      |     – |      0 | low      |
| D3  | A container with a zero-width stroke lets an ancestor's stroke reach its 'inherit' children on export                                                              | packages/svg/src/kitInherits.ts:57 (markInherits), also :41 (groupPaintFromKit) |     1 |      2 | medium   |
| D4  | A path's private wzl:d overrides its d even after another editor changes d                                                                                         | packages/svg/src/lowerLeaf.ts:87 (shapeGeometry)                                |     1 |      1 | medium   |
| D5  | A hidden <text> whose visible run sits in a <textPath> or <a> is dropped                                                                                           | packages/svg/src/hiddenElement.ts:22 (showsRun)                                 |     1 |      5 | low      |
| D6  | Common media features (forced-colors, prefers-contrast, color-gamut, scripting) are always unknown, so their negations never match                                 | packages/svg/src/media.ts:115 (FEATURES)                                        |     1 |      4 | low      |
| D7  | Geometry lengths in vw/vh/vmin/vmax are read as bare user-unit numbers rather than resolved against the viewport, unlike media queries                             | packages/svg/src/lengths.ts:139 (lengthOf)                                      |     3 |      1 | low      |
| D8  | svgStrokeFromKit writes a paintless stroke even when it has no marker, contrary to its doc                                                                         | packages/svg/src/kitPaint.ts:33 (svgStrokeFromKit)                              |     3 |      1 | low      |
| D9  | The media environment ignores a root font-size set in the root's style attribute                                                                                   | packages/svg/src/media.ts:66 (mediaEnvironmentFor)                              |     4 |      2 | low      |
| D10 | A group's fill="currentColor" is resolved at the group, so a child that sets its own color is imported as inheriting the group's resolved color instead of its own | packages/svg/src/groupPaint.ts:24 (setsFill / inheritsFrom, groupPaint)         |     7 |      1 | low      |
| D11 | Zero- or negative-size circle/ellipse/rect is lowered as a drawn shape instead of being skipped                                                                    | packages/svg/src/lowerLeaf.ts:89 (shapePath)                                    |     8 |      1 | medium   |
| D12 | Percentages inside a <symbol> or <marker> with a viewBox resolve against the outer <svg> viewport instead of the symbol's own                                      | packages/svg/src/lengths.ts:22 (viewportOf)                                     |     8 |      1 | low      |
