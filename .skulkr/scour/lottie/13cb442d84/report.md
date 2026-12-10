# lottie: saturation

Repeated blind reviews of the area `lottie` (15 files, 1589 lines) at the frozen commit
`13cb442d84`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.72. `skulkr scour report lottie` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.16 |    $0.29 |     3.4 |
|   2 | claude |        5 |   2 |        6 |   3 |   3 |        6.8 |    0.8 |    11.1% | $0.92 |    $0.35 |     3.1 |
|   3 | claude |        5 |   0 |        6 |   1 |   2 |        6.2 |    0.2 |     2.4% | $0.92 |    $0.50 |     3.5 |
|   4 | claude |        4 |   2 |        8 |   3 |   2 |        9.7 |    1.7 |    11.5% | $0.96 |    $0.49 |     3.9 |
|   5 | claude |        5 |   3 |       11 |   6 |   2 |       18.2 |    7.2 |    22.4% | $1.41 |    $0.49 |     5.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       11 |        5.0 |    7.2 |    22.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                                                                   | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A layer's start time (`st`) shifts only a precomposition's children, not the layer's own keys or its time remap       | packages/lottie/src/read/layers.ts:70 (remapped), packages/lottie/src/read/layers.ts:155 (compOf)       |     1 |      5 | high     |
| D2  | A trim's edges are swapped at rest but not in their tracks                                                            | packages/lottie/src/read/shapes.ts:96 (trimFor)                                                         |     1 |      5 | medium   |
| D3  | Union-of-key-times eases are taken by index, misaligned when a prop has two keys at one time                          | packages/lottie/src/read/geometry.ts:139 (builtOutline), packages/lottie/src/read/shapes.ts:72 (joined) |     1 |      2 | low      |
| D4  | A precomposition layer's content is not clipped to the layer's `w`×`h`, and nothing warns                             | packages/lottie/src/read/layers.ts:111 (contentOf)                                                      |     1 |      3 | low      |
| D5  | A trim with no `m` field is read as trimming all shapes as one path, where lottie-web trims each shape on its own     | packages/lottie/src/read/shapes.ts:44 (readTrim)                                                        |     2 |      2 | low      |
| D6  | A shape group that draws nothing still leaves its moving transforms in `animatedTransforms`                           | packages/lottie/src/read/shapes.ts:126 (groupOf)                                                        |     2 |      1 | low      |
| D7  | A still transform part that cannot be inverted (static scale of 0) still feeds the matrices the binder lowers against | packages/lottie/src/read/transform.ts:133 (chainOf, flush)                                              |     4 |      1 | low      |
| D8  | writeLottie silently writes a screen-space stroke width as a world width                                              | packages/lottie/src/write.ts:104 (strokeOf)                                                             |     4 |      1 | low      |
| D9  | A rectangle whose size or radius keys pass through a zero corner radius jumps instead of morphing, and nothing warns  | packages/lottie/src/read/geometry.ts:66 (rectTriples), :137 (builtOutline)                              |     5 |      1 | medium   |
| D10 | The writer drops a group's clip path and nothing warns                                                                | packages/lottie/src/write.ts:41 (leavesOf)                                                              |     5 |      1 | medium   |
| D11 | The trim offset pushes keyed edges past the path's end and nothing warns                                              | packages/lottie/src/read/shapes.ts:86 (trimFor)                                                         |     5 |      1 | low      |
