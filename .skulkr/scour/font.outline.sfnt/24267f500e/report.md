# font.outline.sfnt: saturation

Repeated blind reviews of the area `font.outline.sfnt` (20 files, 876 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report font.outline.sfnt` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       14 |  14 |       15 |  15 |   0 |       67.5 |   52.5 |    87.5% | $0.42 |    $0.04 |     1.2 |
|   3 | codex  |       13 |   2 |       17 |   6 |  11 |       18.1 |    1.1 |     7.6% | $0.43 |    $0.06 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       16 |       16.6 |    0.6 |     3.4% |       – |
| all sources | Chao2     |         9 |       20 |        3.0 |    2.4 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                                         | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A subscriber reacting to the synchronous loading update reenters beginLoad before slot.load is set, which parses the source twice and publishes readiness twice | packages/font/src/outline/outlineRegistry.ts:277 (beginLoad)                  |     – |     0 | medium   |
| D2  | A .ttc whose member offsets all name one huge directory makes membersOf reread it per member, quadratic work on a damaged file                                  | packages/font/src/outline/sfnt.ts:212 (membersOf)                             |     – |     0 | medium   |
| D3  | A WOFF's output buffer is sized from recorded table lengths, up to 1032× the file size, before any table is inflated                                            | packages/font/src/outline/woff.ts:43 (sfntFromWoff)                           |     – |     0 | low      |
| D4  | Waiters on a replaced registration stay blocked on the obsolete slow load instead of moving to the ready replacement, so export can hang                        | packages/font/src/outline/outlineRegistry.ts:281                              |     1 |     1 | medium   |
| D5  | Extracted TTC members lack a standalone checksum adjustment                                                                                                     | packages/font/src/outline/sfnt.ts:244 (extractFont)                           |     2 |     2 | medium   |
| D6  | Scaled composite offsets are applied as unscaled translations                                                                                                   | packages/font/src/outline/variation/glyphOutline.ts:45 (placed)               |     2 |     2 | medium   |
| D7  | Composite instruction flags on earlier components are lost                                                                                                      | packages/font/src/outline/variation/glyf.ts:156 (parseComposite)              |     2 |     1 | low      |
| D8  | Zero-contour glyphs lose their hinting program                                                                                                                  | packages/font/src/outline/variation/glyf.ts:89 (parseGlyph)                   |     2 |     2 | low      |
| D9  | avar version 2 cross-axis adjustments are silently dropped                                                                                                      | packages/font/src/outline/variation/coordinates.ts:25 (readSegmentMaps)       |     2 |     2 | medium   |
| D10 | Freezing a vertical variable font drops its VVAR metrics                                                                                                        | packages/font/src/outline/variation/staticFont.ts:74 (staticFont)             |     2 |     2 | medium   |
| D11 | Freezing a font leaves HVAR side-bearing changes behind                                                                                                         | packages/font/src/outline/variation/staticFont.ts:69 (staticFont)             |     2 |     2 | medium   |
| D12 | MVAR edits unsigned Windows ascent and descent as signed values                                                                                                 | packages/font/src/outline/variation/staticFont.ts:160 (setFields)             |     2 |     2 | low      |
| D13 | Device-only GPOS fields lose their hinting adjustments                                                                                                          | packages/font/src/outline/variation/staticLayout.ts:69 (settledFormat)        |     2 |     2 | low      |
| D14 | Applying feature substitutions drops parameters from all features                                                                                               | packages/font/src/outline/variation/featureVariations.ts:80 (withFeatureList) |     2 |     2 | low      |
| D15 | A matching feature swap can silently disappear when a header offset is already large                                                                            | packages/font/src/outline/variation/featureVariations.ts:25 (withFeaturesAt)  |     2 |     2 | medium   |
| D16 | WOFF unpacking can produce a stale standalone checksum                                                                                                          | packages/font/src/outline/woff.ts:74 (sfntFromWoff)                           |     2 |     2 | medium   |
| D17 | Repeated waits on a ready outline accumulate promise reactions                                                                                                  | packages/font/src/outline/outlineRegistry.ts:289 (loadFontOutlines)           |     2 |     1 | medium   |
| D18 | A source thunk can reenter and start a second load before the first load is published                                                                           | packages/font/src/outline/outlineRegistry.ts:299 (beginLoad)                  |     2 |     1 | low      |
| D19 | Exported italic named instances keep the default face's style flags                                                                                             | packages/font/src/outline/variation/staticFont.ts:157 (setFields)             |     3 |     1 | medium   |
| D20 | Retired loads still invalidate layouts and publish registry updates                                                                                             | packages/font/src/outline/outlineRegistry.ts:311 (runLoad)                    |     3 |     1 | low      |
