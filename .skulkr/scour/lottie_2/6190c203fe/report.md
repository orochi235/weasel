# lottie_2: saturation

Repeated blind reviews of the area `lottie_2` (8 files, 1137 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report lottie_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   6 |        7 |   7 |   0 |          – |      – |        – | $0.39 |    $0.06 |     2.1 |
|   2 | codex  |        8 |   3 |       10 |   5 |   5 |       11.3 |    1.3 |    11.1% | $0.39 |    $0.08 |     1.6 |
|   3 | codex  |        6 |   0 |       10 |   3 |   3 |       11.0 |    1.0 |     7.1% | $0.34 |    $0.11 |     1.4 |
|   4 | codex  |       10 |   5 |       15 |   8 |   1 |       25.5 |   10.5 |    23.8% | $0.36 |    $0.10 |     1.5 |
|   5 | codex  |       12 |   5 |       20 |  11 |   3 |       36.1 |   16.1 |    22.5% | $0.35 |    $0.09 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        10 |       25 |        5.0 |   25.3 |    26.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | A trim's edges are swapped at rest but not in their tracks                                                            | packages/lottie/src/read/shapes.ts:96 (trimFor)            |     1 |     3 | medium   |
| D2  | A trim with no `m` field is read as trimming all shapes as one path, where lottie-web trims each shape on its own     | packages/lottie/src/read/shapes.ts:44 (readTrim)           |     – |     0 | low      |
| D3  | A shape group that draws nothing still leaves its moving transforms in `animatedTransforms`                           | packages/lottie/src/read/shapes.ts:126 (groupOf)           |     – |     0 | low      |
| D4  | A still transform part that cannot be inverted (static scale of 0) still feeds the matrices the binder lowers against | packages/lottie/src/read/transform.ts:133 (chainOf, flush) |     – |     0 | low      |
| D5  | writeLottie silently writes a screen-space stroke width as a world width                                              | packages/lottie/src/write.ts:104 (strokeOf)                |     – |     0 | low      |
| D6  | The writer drops a group's clip path and nothing warns                                                                | packages/lottie/src/write.ts:41 (leavesOf)                 |     – |     0 | medium   |
| D7  | The trim offset pushes keyed edges past the path's end and nothing warns                                              | packages/lottie/src/read/shapes.ts:86 (trimFor)            |     1 |     1 | medium   |
| D8  | Hard gradient edges disappear on import                                                                               | packages/lottie/src/read/styles.ts:49 (stopsOf)            |     1 |     5 | medium   |
| D9  | Animated stroke width stops at the first subgroup painted by a shared stroke                                          | packages/lottie/src/read/shapes.ts:135 (leafOf)            |     1 |     1 | medium   |
| D10 | A simultaneous trim starts over in each subgroup                                                                      | packages/lottie/src/read/shapes.ts:145 (leafOf)            |     1 |     5 | medium   |
| D11 | An inherited gradient moves with each child group                                                                     | packages/lottie/src/read/shapes.ts:148 (leafOf)            |     1 |     2 | medium   |
| D12 | The writer silently drops trim tracks when a stroke is skipped                                                        | packages/lottie/src/write.ts:226 (layerOf)                 |     1 |     4 | low      |
| D13 | Round-capped SVG dots disappear during export                                                                         | packages/lottie/src/shape.ts:10 (lottieShapesOf)           |     1 |     5 | medium   |
| D14 | A whole-turn trim offset is not reduced to no offset, so an ordinary partial stroke is cut off                        | packages/lottie/src/read/shapes.ts:111 (trimFor)           |     2 |     4 | medium   |
| D15 | Export turns a collapsed group into a visible line                                                                    | packages/lottie/src/write.ts:105 (leafOf)                  |     2 |     1 | medium   |
| D16 | Paint opacity animations that start at zero never reveal the paint                                                    | packages/lottie/src/read/styles.ts:109 (readStyle)         |     2 |     1 | high     |
| D17 | Trim edges can cross between keys without detection on import                                                         | packages/lottie/src/read/shapes.ts:76 (ordered)            |     4 |     2 | medium   |
| D18 | A scale animation that starts at zero opens at full size in the imported SVG                                          | packages/lottie/src/read/transform.ts:146 (chainOf)        |     4 |     1 | medium   |
| D19 | Subframe playback can render a trim crossing that the exporter never checks                                           | packages/lottie/src/write.ts:199 (trimOf)                  |     4 |     1 | low      |
| D20 | Anchor-paced trim animation is exported as distance-paced                                                             | packages/lottie/src/write.ts:229 (layerOf)                 |     4 |     1 | medium   |
| D21 | A layer with masks can be drawn unclipped without a warning                                                           | packages/lottie/src/read/vocabulary.ts:78 (LAYER_KEYS)     |     4 |     2 | medium   |
| D22 | Reordering trim edges turns held steps into sweeps                                                                    | packages/lottie/src/read/shapes.ts:97 (ordered)            |     5 |     1 | medium   |
| D23 | Animated miter limits fall back to the scalar limit instead of holding their first key                                | packages/lottie/src/read/styles.ts:83 (strokeOf)           |     5 |     1 | low      |
| D24 | Export draws fills above their strokes                                                                                | packages/lottie/src/write.ts:234 (layerOf)                 |     5 |     1 | medium   |
| D25 | A full-length trim with a partial-turn offset cuts away part of the stroke                                            | packages/lottie/src/read/shapes.ts:113 (trimFor)           |     5 |     1 | medium   |
| D26 | Default export bounds can crop paths that were written unclipped                                                      | packages/lottie/src/write.ts:288 (writeLottie)             |     5 |     1 | low      |
