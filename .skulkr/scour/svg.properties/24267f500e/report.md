# svg.properties: saturation

Repeated blind reviews of the area `svg.properties` (7 files, 1177 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report svg.properties` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | codex  |       15 |  14 |       15 |  14 |   1 |       37.8 |   22.8 |    76.6% | $0.52 |    $0.05 |     2.4 |
|   3 | codex  |       18 |   6 |       21 |   9 |  11 |       23.5 |    2.5 |    11.9% | $0.56 |    $0.06 |     4.2 |
|   4 | codex  |       19 |   5 |       26 |   9 |   8 |       29.8 |    3.8 |    10.7% | $0.56 |    $0.07 |     2.7 |
|   5 | codex  |       11 |   0 |       26 |   8 |   6 |       30.3 |    4.3 |     9.1% | $0.48 |    $0.09 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       26 |       30.4 |    4.4 |     9.5% |       – |
| all sources | Chao2     |         6 |       26 |        5.0 |    4.4 |     9.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | Clip reader skips display/visibility checks, so a hidden clip shape still clips imported content                                  | packages/svg/src/readClips.ts:49                           |     1 |     5 | medium   |
| D2  | A small skew can collapse a wide image to zero height                                                                             | packages/svg/src/placeBox.ts:37 (placeBox)                 |     2 |     4 | medium   |
| D3  | Valid CSS math declarations for opacity and miter limit lose their cascade position                                               | packages/svg/src/properties.ts:303 (PROPERTIES)            |     2 |     3 | medium   |
| D4  | A malformed dash list overrides a valid lower-ranked dash list                                                                    | packages/svg/src/properties.ts:133 (readDashArray)         |     2 |     4 | medium   |
| D5  | An invalid font-style value masks lower-ranked valid styles                                                                       | packages/svg/src/properties.ts:320 (PROPERTIES)            |     2 |     4 | medium   |
| D6  | An invalid paint-server fallback is reported as honored                                                                           | packages/svg/src/properties.ts:87 (readPaint)              |     2 |     2 | medium   |
| D7  | A clip definition with one unsupported child silently clips with a partial outline                                                | packages/svg/src/readClips.ts:33 (collectClipPaths)        |     2 |     4 | medium   |
| D8  | Namespace aliases make private gradient definitions disappear                                                                     | packages/svg/src/readGradients.ts:43 (collectGradients)    |     2 |     3 | low      |
| D9  | An inherited interpolation space overrides the derived gradient's own aliased attribute                                           | packages/svg/src/readGradients.ts:20 (readInterpolate)     |     2 |     4 | low      |
| D10 | A long gradient template chain can throw out of parseSvg                                                                          | packages/svg/src/readGradients.ts:89 (inheritedAttr)       |     2 |     3 | low      |
| D11 | A transform can turn an invalid negative image dimension into a painted image                                                     | packages/svg/src/readImage.ts:54 (imageNodeAt)             |     2 |     4 | medium   |
| D12 | Supports check rejects currentColor on stops that the gradient importer resolves                                                  | packages/svg/src/properties.ts:101 (readSolidColor)        |     2 |     2 | medium   |
| D13 | The invalid text-decoration value 'none underline' applies an underline                                                           | packages/svg/src/properties.ts:212 (readDecoration)        |     2 |     2 | low      |
| D14 | An absolute baseline shift under zero-size text divides by zero                                                                   | packages/svg/src/properties.ts:262 (shiftInEms)            |     2 |     3 | low      |
| D15 | Cropped-image recognition discards sibling artwork in an edited export                                                            | packages/svg/src/readImage.ts:78 (parseCroppedImage)       |     2 |     2 | medium   |
| D16 | Pretty printing inserts whitespace text into empty metadata elements                                                              | packages/svg/src/prettyXml.ts:38 (prettyXml)               |     3 |     1 | low      |
| D17 | An invalid display value overrides a valid hidden display, making hidden elements visible                                         | packages/svg/src/properties.ts:338 (PROPERTIES)            |     3 |     1 | medium   |
| D18 | An invalid text-transform declaration overrides a valid lower-ranked capitalization                                               | packages/svg/src/properties.ts:329 (PROPERTIES)            |     3 |     1 | low      |
| D19 | Percentage coordinates of userSpaceOnUse gradients resolve against the definition's viewport instead of the referencing element's | packages/svg/src/readGradients.ts:163 (coord)              |     3 |     3 | medium   |
| D20 | A degenerate linear gradient (zero-length vector) paints the first stop instead of the last                                       | packages/svg/src/readGradients.ts:180 (readLinearGradient) |     3 |     1 | medium   |
| D21 | Supports check accepts baseline alignment values that the text importer discards                                                  | packages/svg/src/properties.ts:322 (PROPERTIES)            |     3 |     2 | medium   |
| D22 | Setting clip-path to its initial value (none) emits an unsupported-clip warning                                                   | packages/svg/src/readClips.ts:70 (clipFor)                 |     4 |     1 | low      |
| D23 | A length with an unknown unit suffix is accepted and overrides a valid lower-ranked length                                        | packages/svg/src/properties.ts:63 (length)                 |     4 |     2 | medium   |
| D24 | A nested tspan cannot reset an enclosing baseline shift back to baseline                                                          | packages/svg/src/properties.ts:252 (readBaselineShift)     |     4 |     1 | medium   |
| D25 | Pretty printing reformats mixed content whose first child is an element, changing its text                                        | packages/svg/src/prettyXml.ts:38 (prettyXml)               |     4 |     1 | medium   |
| D26 | A clip path with no geometry leaves the whole target visible instead of clipping all of it                                        | packages/svg/src/readClips.ts:50 (collectClipPaths)        |     4 |     1 | medium   |
