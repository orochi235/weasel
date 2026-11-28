# core.core.geometry: saturation

Repeated blind reviews of the area `core.core.geometry` (12 files, 1068 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 5.6 known defects per thousand lines, at least 5. The next defect should cost about $2.78. `skulkr scour report core.core.geometry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | claude |        3 |   2 |        5 |   4 |   1 |        9.0 |    4.0 |    44.4% | $0.91 |    $0.21 |     1.4 |
|   3 | claude |        3 |   1 |        6 |   3 |   3 |        7.0 |    1.0 |    16.7% | $0.70 |    $0.30 |     1.8 |
|   4 | claude |        2 |   0 |        6 |   2 |   3 |        6.5 |    0.5 |     9.1% | $0.66 |    $0.41 |     1.8 |
|   5 | claude |        1 |   0 |        6 |   2 |   3 |        6.5 |    0.5 |     9.5% | $0.55 |    $0.50 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        4 |        4.2 |    0.2 |     4.8% |       – |
| all sources    | Chao2     |         5 |        6 |        6.5 |    0.5 |     9.5% |       – |
| codex × claude | Chapman   |         – |        6 |        9.0 |    3.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                             | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An explicit descriptor rotation of zero leaves the bounds' old rotation in effect for visual bounds and frame consumers                                                   | packages/core/src/core/geometry/poseDescriptor.ts:265                             |     1 |     1 |      1 | medium   |
| D2  | Coarse box >= check rejects exact boundary contact before outline intersection is tested in intersect mode                                                                | packages/core/src/core/geometry/regionHit.ts:121                                  |     1 |     1 |      0 | low      |
| D3  | Union of two finite boxes overflows to an infinite extent in the final width subtraction                                                                                  | packages/core/src/core/geometry/unionBounds.ts:127 (unionBounds, unionAabb)       |     1 |     1 |      0 | low      |
| D4  | RECT_POSE_DESCRIPTOR.axes omits `transform`, so an animated skew/flip jumps instead of interpolating while `lerp` interpolates it                                         | packages/core/src/core/geometry/poseDescriptor.ts:139 (RECT_POSE_DESCRIPTOR.axes) |     2 |     0 |      4 | medium   |
| D5  | booleanOfPaths 'subtract' with one operand subtracts an empty union, and with no operands reads undefined `paths[0]`                                                      | packages/core/src/core/geometry/booleanOfPaths.ts:18 (booleanOfPaths)             |     2 |     0 |      2 | low      |
| D6  | poseOutline reads rotation straight off the raw pose fields, while regionBoundsOf reads it through the descriptor, so the outline and the bounds can disagree on rotation | packages/core/src/core/geometry/regionHit.ts:101 (poseOutline)                    |     3 |     0 |      2 | low      |
