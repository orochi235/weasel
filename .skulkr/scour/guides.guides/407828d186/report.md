# guides.guides: saturation

Repeated blind reviews of the area `guides.guides` (13 files, 815 lines) at the frozen commit
`407828d186`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.13. `skulkr scour report guides.guides` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.17 |    $0.17 |     0.1 |
|   2 | claude |        4 |   4 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.29 |    $0.29 |     3.3 |
|   3 | claude |        2 |   1 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.40 |    $0.31 |     1.1 |
|   4 | claude |        4 |   2 |        8 |   5 |   3 |       11.1 |    3.1 |    32.5% | $0.62 |    $0.31 |     2.1 |
|   5 | claude |        3 |   1 |        9 |   5 |   3 |       12.3 |    3.3 |    27.5% | $0.60 |    $0.34 |     1.6 |
|   6 | claude |        2 |   0 |        9 |   5 |   1 |       13.2 |    4.2 |    28.9% | $0.40 |    $0.39 |     1.0 |
|   7 | claude |        2 |   0 |        9 |   5 |   0 |       17.6 |    8.6 |    25.6% | $0.74 |    $0.47 |     2.2 |
|   8 | claude |        4 |   1 |       10 |   5 |   1 |       14.4 |    4.4 |    21.5% | $0.89 |    $0.51 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude         | Chao2     |         7 |        9 |       11.6 |    2.6 |    17.6% |       – |
| all sources    | Chao2     |         8 |       10 |        8.0 |    4.4 |    21.5% |       – |
| codex × claude | Chapman   |         – |       10 |       19.0 |    9.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                                                  | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | worldBoundsOf ignores forNode-specialized pose descriptors, so guide bounds use the base descriptor's geometry                                             | packages/guides/src/guides/alignment/sceneBounds.ts:40 (worldBoundsOf)                                 |     1 |     1 |      0 | medium   |
| D2  | siblingBounds/worldBoundsOf measure pose boxes without stroke, while the kit's snap sources and deriveAlignmentGuides' doc measure drawn (stroked) boxes   | packages/guides/src/guides/alignment/sceneBounds.ts:30 (worldBoundsOf), :82 (siblingBounds)            |     2 |     0 |      3 | medium   |
| D3  | createGuidesLayer cannot hear getGaps change, so cleared gap marks can stay on screen                                                                      | packages/guides/src/guides/layer.ts:69 (createGuidesLayer)                                             |     2 |     0 |      3 | low      |
| D4  | sameGuide treats explicit span: undefined as different from a missing span, so an equal guide records an undo step and re-renders                          | packages/guides/src/guides/sameGuide.ts:6 (sameGuide)                                                  |     2 |     0 |      5 | low      |
| D5  | nearest-neighbor ties in gap measurement compare with exact ===, so boxes whose edges differ by float noise lose their gap                                 | packages/guides/src/guides/alignment/spacing.ts:72 (measureGapSpans), :180-184 (ownGaps)               |     2 |     0 |      4 | low      |
| D6  | sameGuide compares only a's keys, so a guide whose extra field is missing from a counts as equal to it (for example, one with an explicit span: undefined) | packages/guides/src/guides/sameGuide.ts:5 (sameGuide)                                                  |     3 |     0 |      1 | low      |
| D7  | Identical stacked targets produce duplicate gaps, and a duplicated own gap slips past the 'only gap of that size' guard                                    | packages/guides/src/guides/alignment/spacing.ts:166 (equalGaps), :190 (ownGaps), :70 (measureGapSpans) |     4 |     0 |      1 | low      |
| D8  | siblingIds returns nodes that move with the selection when the selection holds both a group and its child                                                  | packages/guides/src/guides/alignment/sceneBounds.ts:59 (siblingIds)                                    |     4 |     0 |      2 | low      |
| D9  | worldUnionOf returns NaN when any box has a non-finite coordinate                                                                                          | packages/guides/src/guides/alignment/sceneBounds.ts:53 (worldUnionOf)                                  |     5 |     0 |      1 | low      |
| D10 | createAddGuideOp's inverse, when taken before apply, removes the guide outright instead of restoring the prior state, unlike the other two guide ops       | packages/guides/src/guides/ops.ts:30 (createAddGuideOp invert)                                         |     8 |     0 |      1 | low      |
