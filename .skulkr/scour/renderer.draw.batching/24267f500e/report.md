# renderer.draw.batching: saturation

Repeated blind reviews of the area `renderer.draw.batching` (9 files, 1268 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.59, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.59. `skulkr ledger report renderer.draw.batching` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.2 |
|   2 | codex  |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.57 |    $0.20 |     2.7 |
|   3 | codex  |        3 |   1 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.48 |    $0.26 |     2.0 |
|   4 | codex  |        4 |   1 |        5 |   2 |   1 |        5.4 |    0.4 |    15.0% | $0.58 |    $0.37 |     2.5 |
|   5 | codex  |        3 |   2 |        7 |   4 |   1 |        9.4 |    2.4 |    29.6% | $0.62 |    $0.36 |     8.2 |
|   6 | codex  |        3 |   2 |        9 |   5 |   2 |       14.2 |    5.2 |    28.7% | $0.96 |    $0.38 |     4.1 |
|   7 | codex  |        4 |   1 |       10 |   3 |   5 |       10.8 |    0.8 |    10.2% | $0.76 |    $0.42 |     3.3 |
|   8 | codex  |        3 |   3 |       13 |   6 |   5 |       16.1 |    3.1 |    22.0% | $0.64 |    $0.37 |     3.5 |
|   9 | codex  |        2 |   1 |       14 |   6 |   6 |       16.7 |    2.7 |    20.0% | $0.65 |    $0.39 |     3.3 |
|  10 | codex  |        4 |   2 |       16 |   7 |   6 |       19.7 |    3.7 |    21.0% | $0.86 |    $0.40 |     4.6 |
|  11 | codex  |        2 |   0 |       16 |   6 |   7 |       18.3 |    2.3 |    16.2% | $0.67 |    $0.44 |     4.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        6 |        7.7 |    1.7 |    18.9% |       – |
| all sources | Chao2     |        16 |       16 |       11.0 |    1.7 |    12.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | A clip's stencil pop is flattened at a different tolerance than its push, leaving stale clip bits | packages/renderer/src/draw/clip.ts:239 (rasterizePathToStencil)        |     1 |     1 | medium   |
| D2  | A short interior trim takes its vertex colors from invisible stroke segments                      | packages/renderer/src/draw/clippedTrim.ts:112 (markAndCover)           |     2 |     3 | medium   |
| D3  | A custom stroke paint can leave trim coverage in stencil bit 0                                    | packages/renderer/src/draw/clippedTrim.ts:127 (markAndCover)           |     2 |     3 | medium   |
| D4  | Corner expansion turns empty vertex color arrays into invalid colors                              | packages/renderer/src/draw/cornersResolved.ts:26 (withCornersResolved) |     2 |     2 | medium   |
| D5  | A registered paint whose name ends in -gradient is wrongly given the ribbon's trim attribute      | packages/renderer/src/draw/clippedTrim.ts:125 (markAndCover)           |     3 |     1 | low      |
| D6  | Large strokes clip a registered paint's vertex displacement to the original ribbon                | packages/renderer/src/draw/clippedTrim.ts:99 (markAndCover)            |     4 |     2 | medium   |
| D7  | An unrelated preceding draw changes the opacity of a stroke at crossings                          | packages/renderer/src/draw/clippedTrim.ts:56 (drawClippedTrim)         |     5 |     2 | medium   |
| D8  | Corner expansion changes the meaning of anchor-based stroke trims                                 | packages/renderer/src/draw/cornersResolved.ts:35 (withCornersResolved) |     5 |     2 | medium   |
| D9  | Sharing an array between stroke colors and widths applies RGBA data as widths at shaped corners   | packages/renderer/src/draw/cornersResolved.ts:10 (remapped)            |     6 |     2 | low      |
| D10 | Stretching an emoji can leave it on a bake too soft for the stretched axis                        | packages/renderer/src/draw/colorGlyphs.ts:33 (drawColorGlyphs)         |     6 |     2 | low      |
| D11 | Large trimmed strokes can lose multisample coverage at the join to the end geometry               | packages/renderer/src/draw/clippedTrim.ts:57 (drawClippedTrim)         |     7 |     1 | low      |
| D12 | A distant subpath can make an overlapping translucent stroke blend twice                          | packages/renderer/src/draw/coversTwice.ts:14 (coversTwice)             |     8 |     4 | medium   |
| D13 | A trimmed vertex-colored stroke can paint a later segment over an earlier one                     | packages/renderer/src/draw/clippedTrim.ts:171 (markAndCoverColored)    |     8 |     2 | medium   |
| D14 | Sharp emoji bakes can pick up neighboring glyphs under a nonuniform scale                         | packages/renderer/src/draw/colorGlyphs.ts:33 (drawColorGlyphs)         |     8 |     2 | medium   |
| D15 | Mipmap sampling gives up the extra detail from the sharper emoji bake                             | packages/renderer/src/draw/colorGlyphs.ts:52 (drawColorGlyphs)         |     9 |     1 | medium   |
| D16 | Sharpening an emoji changes the visible box under an alpha-bias color matrix                      | packages/renderer/src/draw/colorGlyphs.ts:87 (sharper)                 |    10 |     1 | low      |
| D17 | Closed vertex-colored strokes are judged against the batch cap with both ribbon variants counted  | packages/renderer/src/draw/clippedTrim.ts:63 (drawClippedTrim)         |    10 |     1 | low      |
