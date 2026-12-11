# guides.guides: saturation

Repeated blind reviews of the area `guides.guides` (13 files, 815 lines) at the frozen commit
`407828d186`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.41. `skulkr scour report guides.guides` rewrites this file from the ledger.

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
|   9 | claude |        1 |   0 |       10 |   4 |   2 |       13.6 |    3.6 |    15.5% | $1.04 |    $0.62 |     2.7 |
|  10 | claude |        0 |   0 |       10 |   4 |   2 |       13.6 |    3.6 |    15.7% | $0.48 |    $0.66 |     2.2 |
|  11 | claude |        3 |   3 |       13 |   7 |   2 |       24.1 |   11.1 |    25.5% | $0.60 |    $0.56 |     2.6 |
|  12 | claude |        1 |   1 |       14 |   8 |   2 |       28.7 |   14.7 |    28.3% | $0.62 |    $0.56 |     2.4 |
|  13 | claude |        1 |   0 |       14 |   7 |   3 |       21.5 |    7.5 |    23.3% | $0.90 |    $0.63 |     1.8 |
|  14 | claude |        2 |   1 |       15 |   8 |   2 |       29.9 |   14.9 |    25.7% | $0.52 |    $0.62 |     1.5 |
|  15 | claude |        1 |   0 |       15 |   7 |   3 |       22.6 |    7.6 |    21.3% | $0.42 |    $0.65 |     1.4 |
|  16 | claude |        2 |   0 |       15 |   5 |   5 |       17.3 |    2.3 |    13.4% | $0.48 |    $0.68 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         8 |        6 |        6.6 |    0.6 |    12.7% |       – |
| all sources    | Chao2     |        16 |       15 |       16.0 |   14.0 |    48.3% |       – |
| codex × claude | Chapman   |         – |       15 |       29.0 |   14.0 |        – |       0 |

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
| D7  | Identical stacked targets produce duplicate gaps, and a duplicated own gap slips past the 'only gap of that size' guard                                    | packages/guides/src/guides/alignment/spacing.ts:166 (equalGaps), :190 (ownGaps), :70 (measureGapSpans) |     4 |     0 |      2 | medium   |
| D8  | siblingIds returns nodes that move with the selection when the selection holds both a group and its child                                                  | packages/guides/src/guides/alignment/sceneBounds.ts:59 (siblingIds)                                    |     4 |     0 |      2 | low      |
| D9  | worldUnionOf returns NaN when any box has a non-finite coordinate                                                                                          | packages/guides/src/guides/alignment/sceneBounds.ts:53 (worldUnionOf)                                  |     5 |     0 |      1 | low      |
| D10 | createAddGuideOp's inverse, when taken before apply, removes the guide outright instead of restoring the prior state, unlike the other two guide ops       | packages/guides/src/guides/ops.ts:30 (createAddGuideOp invert)                                         |     8 |     0 |      1 | low      |
| D11 | A resize's 'equal to my other gap' offer picks a different neighbor than the gap check does, so it misses the offer when the box overlaps a sibling        | packages/guides/src/guides/alignment/spacing.ts:118 (spacingOffers)                                    |    11 |     0 |      3 | medium   |
| D12 | siblingIds treats a moving node's own ancestor as a sibling when the selection spans nesting levels                                                        | packages/guides/src/guides/alignment/sceneBounds.ts:73 (siblingIds)                                    |    11 |     0 |      2 | medium   |
| D13 | The doc for `color` says it fills the gap labels, but the labels use `gapColor`                                                                            | packages/guides/src/guides/layer.ts:118 (createGuidesLayer draw)                                       |    11 |     0 |      2 | low      |
| D14 | When the moving box sits exactly on a sibling, equalGaps offers that sibling's gap as an equal spacing and the box snaps onto it                           | packages/guides/src/guides/alignment/spacing.ts:195 (equalGaps)                                        |    12 |     0 |      2 | medium   |
| D15 | matchSpacing re-measures every sibling gap on each call, though its own helper says a per-frame caller should keep them                                    | packages/guides/src/guides/alignment/spacing.ts:233 (matchSpacing)                                     |    14 |     0 |      1 | low      |
