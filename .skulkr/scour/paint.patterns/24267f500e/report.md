# paint.patterns: saturation

Repeated blind reviews of the area `paint.patterns` (17 files, 1547 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report paint.patterns` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.08 |     0.1 |
|   2 | codex  |        9 |   8 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.39 |    $0.05 |     1.7 |
|   3 | codex  |       10 |   4 |       14 |   8 |   5 |       18.3 |    4.3 |    23.4% | $0.37 |    $0.07 |     1.6 |
|   4 | codex  |        8 |   2 |       16 |   8 |   4 |       22.0 |    6.0 |    20.7% | $0.36 |    $0.08 |     1.5 |
|   5 | codex  |        8 |   1 |       17 |   7 |   3 |       23.5 |    6.5 |    15.6% | $0.38 |    $0.10 |     1.6 |
|   6 | codex  |        8 |   0 |       17 |   6 |   3 |       22.0 |    5.0 |    11.1% | $0.38 |    $0.12 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       18 |       25.0 |    7.0 |    13.3% |       – |
| all sources | Chao2     |         7 |       18 |        6.0 |    7.0 |    13.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                       | where                                                    | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|----------|
| D1  | Gradient CSS preview drops coincident stops at hard transitions, so the browser blends colors absent from the authored gradient                                                                              | packages/paint/src/paintPreview.ts:75                    |     – |     0 | low      |
| D2  | Gradient swatch preview samples at evenly spaced positions without forwarding stop offsets to the sampler, so a hard color transition becomes a band of blended colors                                       | packages/paint/src/paintPreview.ts:104                   |     1 |     1 | low      |
| D3  | Decomposing a pattern transform with zero X scale sets rotation to zero and keeps only the vertical component of the second column, so a rotated pattern's surviving axis changes direction on recomposition | packages/paint/src/patternTransform.ts:46                |     1 |     5 | low      |
| D4  | An unparseable gradient stop color can crash a layer chip                                                                                                                                                    | packages/paint/src/paintPreview.ts:165 (paintChipColor)  |     2 |     3 | medium   |
| D5  | A hard stop at the end of a gradient is smeared across the preview                                                                                                                                           | packages/paint/src/paintPreview.ts:75 (rampSamples)      |     2 |     5 | medium   |
| D6  | Rounding stop positions erases narrow gradient bands in the preview                                                                                                                                          | packages/paint/src/paintPreview.ts:105 (sampledStops)    |     2 |     2 | low      |
| D7  | A malformed eight-digit hex color can become a valid solid                                                                                                                                                   | packages/paint/src/paintDefaults.ts:75 (hasHexAlpha)     |     2 |     5 | medium   |
| D8  | Whitespace around an opaque hex alpha color changes recoloring behavior                                                                                                                                      | packages/paint/src/paintDefaults.ts:75 (hasHexAlpha)     |     2 |     1 | low      |
| D9  | The CSS ramp and numeric ramp disagree on a longer arc between equal hues                                                                                                                                    | packages/paint/src/ramp.ts:55 (colorRampCss)             |     2 |     4 | medium   |
| D10 | Mesh swatches apply opacity separately to each overlapping layer                                                                                                                                             | packages/paint/src/paintPreview.ts:48 (meshPreview)      |     2 |     2 | medium   |
| D11 | Indexed palette reads can replay generator prefixes exponentially                                                                                                                                            | packages/paint/src/palette.ts:94 (resolver)              |     2 |     1 | medium   |
| D12 | Indexed and bulk palette resolution disagree during sequence construction                                                                                                                                    | packages/paint/src/palette.ts:132 (resolvePaletteColors) |     3 |     4 | medium   |
| D13 | A palette color function that returns itself overflows the stack                                                                                                                                             | packages/paint/src/palette.ts:85 (visit)                 |     3 |     1 | low      |
| D14 | Stroke keys collapse marker-only strokes into absent strokes                                                                                                                                                 | packages/paint/src/paintKey.ts:89 (strokeKey)            |     3 |     4 | medium   |
| D15 | A zero-weight member can change the hue of a weighted mix                                                                                                                                                    | packages/paint/src/mix.ts:46 (mixRgbaWeighted)           |     3 |     1 | medium   |
| D16 | Scaling a dash returns a type that still promises the original literal values                                                                                                                                | packages/paint/src/paint.ts:329 (scaledDash)             |     4 |     3 | low      |
| D17 | The image preview can request a different SVG data URI from the one the image paint uses                                                                                                                     | packages/paint/src/paintPreview.ts:149 (paintPreviewCss) |     4 |     2 | low      |
| D18 | Image preview crops the picture it promises to show whole                                                                                                                                                    | packages/paint/src/paintPreview.ts:149 (paintPreviewCss) |     5 |     1 | low      |
