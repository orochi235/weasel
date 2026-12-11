# stroke.ribbon: saturation

Repeated blind reviews of the area `stroke.ribbon` (6 files, 871 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.93. `skulkr scour report stroke.ribbon` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.82 |        – |     2.2 |
|   2 | claude |        3 |   3 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.97 |    $0.60 |     7.5 |
|   3 | claude |        4 |   2 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $1.44 |    $0.65 |     5.9 |
|   4 | claude |        3 |   1 |        6 |   4 |   0 |       10.5 |    4.5 |    32.7% | $0.66 |    $0.65 |     2.0 |
|   5 | claude |        1 |   0 |        6 |   4 |   0 |       10.8 |    4.8 |    31.2% | $0.58 |    $0.75 |     1.7 |
|   6 | claude |        2 |   0 |        6 |   3 |   1 |        7.3 |    1.3 |    20.4% | $0.88 |    $0.89 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude      | Chao2     |         6 |        6 |        7.3 |    1.3 |    20.4% |       – |
| all sources | Chao2     |         7 |        8 |        6.0 |    4.3 |    31.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                       | first | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Metric normalization yields NaN when squaring a large anisotropic coefficient overflows while the determinant is finite                               | packages/stroke/src/tessellate/metric.ts:69                                                                                 |     – |      0 | low      |
| D2  | A large finite uniform similarity overflows the determinant and is reported singular                                                                  | packages/stroke/src/tessellate/metric.ts:69                                                                                 |     – |      0 | low      |
| D3  | A rect's inner/outer stroke with vertexWidths or a nib is offset by the uniform width but still reported as aligned                                   | packages/stroke/src/tessellate/stroke.ts:127 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:166 (ribbonAligns) |     2 |      5 | medium   |
| D4  | A nib's direction is read in the metric's space for a rect but in world space for every other path                                                    | packages/stroke/src/tessellate/stroke.ts:136 (strokePolylines), packages/stroke/src/tessellate/nib.ts:30 (applyNib)         |     2 |      3 | low      |
| D5  | Miter limit is sized only by the incoming segment's outer edge, so a corner between two widths gets a miter or a bevel depending on drawing direction | packages/stroke/src/tessellate/ribbon.ts:178 (emitJoin)                                                                     |     2 |      2 | medium   |
| D6  | The varying-width bevel test compares taper within one segment, but varyingWidthJoinThreshold is documented as a ratio between adjacent segments      | packages/stroke/src/tessellate/ribbon.ts:163 (emitJoin)                                                                     |     3 |      1 | low      |
| D7  | A NaN nib ratio or angle makes every width, and so every vertex, NaN                                                                                  | packages/stroke/src/tessellate/nib.ts:13 (nibWidthScale)                                                                    |     3 |      1 | low      |
| D8  | When the outer edge is offset past half width, the miter limit is compared against a negative half width and every miter join becomes a bevel         | packages/stroke/src/tessellate/ribbon.ts:172 (emitJoin)                                                                     |     4 |      1 | low      |
