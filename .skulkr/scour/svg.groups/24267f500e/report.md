# svg.groups: saturation

Repeated blind reviews of the area `svg.groups` (45 files, 1297 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report svg.groups` rewrites this file from the ledger.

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
|   8 | claude |        4 |   2 |       11 |   7 |   2 |       21.7 |   10.7 |    32.4% | $1.17 |    $0.76 |     3.6 |
|   9 | codex  |        0 |   0 |       11 |   7 |   2 |       21.9 |   10.9 |    32.7% | $0.14 |    $0.78 |     0.0 |
|  10 | codex  |        7 |   7 |       18 |  14 |   2 |       62.1 |   44.1 |    50.3% | $0.41 |    $0.50 |     1.2 |
|  11 | codex  |        8 |   2 |       20 |  10 |   8 |       25.7 |    5.7 |    24.6% | $0.49 |    $0.47 |     2.0 |
|  12 | codex  |        8 |   4 |       24 |  13 |   6 |       36.9 |   12.9 |    27.9% | $0.50 |    $0.41 |     1.8 |
|  13 | codex  |       10 |   3 |       27 |  14 |   6 |       42.1 |   15.1 |    24.7% | $0.48 |    $0.39 |     1.8 |
|  14 | codex  |        9 |   4 |       31 |  17 |   5 |       57.8 |   26.8 |    26.2% | $0.56 |    $0.35 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       20 |       33.9 |   13.9 |    21.3% |       – |
| all sources    | Chao2     |        15 |       32 |       14.0 |  219.0 |    87.3% |       – |
| claude × codex | Chapman   |         – |       31 |      251.0 |  220.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                                            | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Generated definition IDs are not reserved against authored node IDs, producing duplicate IDs and ambiguous fragment references on export                           | packages/svg/src/serialize.ts:47                                                                 |     8 |      1 |     0 | medium   |
| D2  | Symbol branch of use skips systemLanguage/requiredExtensions checks, so a symbol with failing conditions still imports                                             | packages/svg/src/use.ts:55                                                                       |     – |      0 |     0 | low      |
| D3  | A container with a zero-width stroke lets an ancestor's stroke reach its 'inherit' children on export                                                              | packages/svg/src/kitInherits.ts:57 (markInherits), also :41 (groupPaintFromKit)                  |     1 |      2 |     0 | medium   |
| D4  | A path's private wzl:d overrides its d even after another editor changes d                                                                                         | packages/svg/src/lowerLeaf.ts:87 (shapeGeometry)                                                 |     1 |      1 |     0 | medium   |
| D5  | A hidden <text> whose visible run sits in a <textPath> or <a> is dropped                                                                                           | packages/svg/src/hiddenElement.ts:22 (showsRun)                                                  |     1 |      5 |     0 | low      |
| D6  | Common media features (forced-colors, prefers-contrast, color-gamut, scripting) are always unknown, so their negations never match                                 | packages/svg/src/media.ts:115 (FEATURES)                                                         |     1 |      4 |     0 | low      |
| D7  | Geometry lengths in vw/vh/vmin/vmax are read as bare user-unit numbers rather than resolved against the viewport, unlike media queries                             | packages/svg/src/lengths.ts:139 (lengthOf)                                                       |     3 |      1 |     0 | low      |
| D8  | svgStrokeFromKit writes a paintless stroke even when it has no marker, contrary to its doc                                                                         | packages/svg/src/kitPaint.ts:33 (svgStrokeFromKit)                                               |     3 |      1 |     0 | low      |
| D9  | The media environment ignores a root font-size set in the root's style attribute                                                                                   | packages/svg/src/media.ts:66 (mediaEnvironmentFor)                                               |     4 |      2 |     0 | low      |
| D10 | A group's fill="currentColor" is resolved at the group, so a child that sets its own color is imported as inheriting the group's resolved color instead of its own | packages/svg/src/groupPaint.ts:24 (setsFill / inheritsFrom, groupPaint)                          |     7 |      1 |     0 | low      |
| D11 | Zero- or negative-size circle/ellipse/rect is lowered as a drawn shape instead of being skipped                                                                    | packages/svg/src/lowerLeaf.ts:89 (shapePath)                                                     |     8 |      1 |     0 | medium   |
| D12 | Percentages inside a <symbol> or <marker> with a viewBox resolve against the outer <svg> viewport instead of the symbol's own                                      | packages/svg/src/lengths.ts:22 (viewportOf)                                                      |     8 |      1 |     0 | low      |
| D13 | font-size in rem, vw or vh reads as that bare number of user units                                                                                                 | packages/svg/src/fontSize.ts:71 (fontSizeOf), packages/svg/src/fontSize.ts:53 (computedFontSize) |     – |      0 |     0 | medium   |
| D14 | Unpainted groups with copies lose inherited paint in the copies on export                                                                                          | packages/svg/src/fromKit.ts:206 (svgNodesFromKit)                                                |    10 |      0 |     5 | medium   |
| D15 | Combined horizontal position lists use the definition's font size for tspan lengths inside a use instance                                                          | packages/svg/src/glyphShifts.ts:272 (foldTextPositions)                                          |    10 |      0 |     2 | medium   |
| D16 | Percentage geometry cannot be resolved when the root viewport is sized by CSS                                                                                      | packages/svg/src/lengths.ts:95 (outerSide)                                                       |    10 |      0 |     4 | medium   |
| D17 | A live path effect can reference a draft that was skipped during import                                                                                            | packages/svg/src/draftSpecs.ts:57 (svgDraftSpecs)                                                |    10 |      0 |     5 | medium   |
| D18 | Framed text recovery ignores the inner group's opacity                                                                                                             | packages/svg/src/draftWalk.ts:124 (visitFramedText)                                              |    10 |      0 |     3 | low      |
| D19 | Marker reference offsets treat absolute length units as raw numbers                                                                                                | packages/svg/src/markerAttrs.ts:18 (markerRef)                                                   |    10 |      0 |     1 | low      |
| D20 | Percent-escaped fragment URLs can resolve to an element whose ID is the literal percent-spelled string                                                             | packages/svg/src/fragment.ts:16 (atFragment)                                                     |    10 |      0 |     3 | low      |
| D21 | Framed text recovery drops the text element's own opacity                                                                                                          | packages/svg/src/draftWalk.ts:126 (visitFramedText)                                              |    11 |      0 |     3 | medium   |
| D22 | Zero-height media viewports compare as both below and above a finite aspect ratio                                                                                  | packages/svg/src/media.ts:171 (close)                                                            |    11 |      0 |     2 | low      |
| D23 | Framed text recovery drops opacity animation bindings                                                                                                              | packages/svg/src/draftWalk.ts:131 (visitFramedText)                                              |    12 |      0 |     3 | medium   |
| D24 | Glyph spacing conversion applies moves for nonexistent glyphs                                                                                                      | packages/svg/src/glyphShifts.ts:182 (placeRun)                                                   |    12 |      0 |     1 | medium   |
| D25 | Merging metadata can reverse the added document's cross-namespace order                                                                                            | packages/svg/src/mergeMeta.ts:31 (mergeMeta)                                                     |    12 |      0 |     1 | low      |
| D26 | Standard dynamic range matches a boolean HDR (dynamic-range) media query                                                                                           | packages/svg/src/mediaFeatures.ts:22 (dynamicRange)                                              |    12 |      0 |     1 | low      |
| D27 | Clipped mark import counts static opacity twice in an animated fade                                                                                                | packages/svg/src/draftWalk.ts:67 (visitFaded)                                                    |    13 |      0 |     1 | medium   |
| D28 | Paint server indexing can select a later duplicate id                                                                                                              | packages/svg/src/elements.ts:27 (collectElementsByTag)                                           |    13 |      0 |     2 | low      |
| D29 | Absolute glyph positions lose their individual text anchors                                                                                                        | packages/svg/src/glyphShifts.ts:295 (foldTextPositions)                                          |    13 |      0 |     1 | medium   |
| D30 | Cropped path metadata overrides an edited CSS path                                                                                                                 | packages/svg/src/lowerLeaf.ts:113 (shapeGeometry)                                                |    14 |      0 |     1 | medium   |
| D31 | Percent geometry and media queries use different default viewport sizes                                                                                            | packages/svg/src/lengths.ts:43 (viewportFrom)                                                    |    14 |      0 |     1 | medium   |
| D32 | An edited framed text group can discard unrelated artwork on import                                                                                                | packages/svg/src/framedText.ts:33 (framedTextParts)                                              |    14 |      0 |     1 | medium   |
| D33 | Rotated framed text can import with its box dimensions swapped                                                                                                     | packages/svg/src/draftWalk.ts:127 (visitFramedText)                                              |    14 |      0 |     1 | medium   |
