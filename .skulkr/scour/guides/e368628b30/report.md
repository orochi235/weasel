# guides: saturation

Repeated blind reviews of the area `guides` (23 files, 1532 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report guides` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.15 |     0.1 |
|   3 | codex  |       11 |  11 |       13 |  13 |   0 |       65.0 |   52.0 |    92.3% | $0.35 |    $0.05 |     1.5 |
|   4 | codex  |        8 |   1 |       14 |   7 |   7 |       16.6 |    2.6 |    20.0% | $0.31 |    $0.07 |     1.3 |
|   5 | codex  |        8 |   3 |       17 |   8 |   6 |       21.3 |    4.3 |    20.1% | $0.37 |    $0.08 |     1.4 |
|   6 | codex  |       10 |   2 |       19 |   8 |   5 |       24.3 |    5.3 |    16.4% | $0.31 |    $0.09 |     1.3 |
|   7 | codex  |        8 |   3 |       22 |  10 |   4 |       32.7 |   10.7 |    18.8% | $0.35 |    $0.09 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       21 |       29.4 |    8.4 |    16.6% |       – |
| all sources | Chao2     |         7 |       22 |        7.0 |   10.7 |    18.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                              | where                                                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Containment branch draws both gaps at the inner box's cross-axis midpoint, so marker endpoints can fall outside the outer box they measure to                                                       | packages/guides/src/spacingHints/distance.ts:65 (containment branch)                       |     1 |     1 | low      |
| D2  | Containment branch places both dimension lines at the inner box's cross-axis midpoint, which can fall outside the shared extent and the outer box, so the lines end in empty space without a leader | packages/guides/src/spacingHints/distance.ts (measureAxis)                                 |     2 |     1 | low      |
| D3  | Cross-container grid snapping invents a world lattice from matching local pitch                                                                                                                     | packages/guides/src/sources/grid.ts:70 (gridSnapSource)                                    |     3 |     3 | medium   |
| D4  | Snap target filters stay stale during a drag                                                                                                                                                        | packages/guides/src/sources/targets.ts:51 (cachedPerScene)                                 |     3 |     2 | medium   |
| D5  | Moving a guide shifts it by the pointer's grab offset                                                                                                                                               | packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)                        |     3 |     4 | medium   |
| D6  | Releasing outside the canvas can delete a guide as if dropped on a ruler                                                                                                                            | packages/guides/src/rulers/actions.ts:122 (createRulersGuideAction)                        |     3 |     2 | medium   |
| D7  | A guide returns to its original position during its removal preview                                                                                                                                 | packages/guides/src/rulers/createRulers.ts:146 (settled)                                   |     3 |     3 | low      |
| D8  | Excluded nodes can redirect alignment and spacing to the wrong container                                                                                                                            | packages/guides/src/sources/targets.ts:16 (targetIds)                                      |     3 |     4 | medium   |
| D9  | Moving a group exposes stationary targets inside its moving subtree                                                                                                                                 | packages/guides/src/sources/targets.ts:18 (targetIds)                                      |     3 |     1 | low      |
| D10 | Unlimited reach disables equal-spacing candidates                                                                                                                                                   | packages/guides/src/sources/spacing.ts:80 (spacingSnapSource)                              |     3 |     1 | low      |
| D11 | Fine custom ruler steps repeat labels that differ on the scale bar                                                                                                                                  | packages/guides/src/rulers/ticks.ts:84 (rulerTicks)                                        |     3 |     5 | medium   |
| D12 | Framed grids apply the gesture plane's scale to already-local spacing                                                                                                                               | packages/guides/src/sources/grid.ts:91 (gridSnapSource)                                    |     3 |     3 | medium   |
| D13 | Detaching one distance readout clears the marks another readout owns                                                                                                                                | packages/guides/src/spacingHints/distanceReadout.ts:92 (createDistanceReadoutContribution) |     3 |     4 | medium   |
| D14 | Snap marks remain at the last canvas position while a dragged guide is over a ruler                                                                                                                 | packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)                        |     4 |     3 | medium   |
| D15 | Dragging a bounded guide previews a full-canvas line instead of its bounded extent                                                                                                                  | packages/guides/src/rulers/createRulers.ts:118 (createRulers)                              |     5 |     2 | low      |
| D16 | Moving nodes across two grid owners loses snapping on the axis their grids share                                                                                                                    | packages/guides/src/sources/grid.ts:70 (gridSnapSource)                                    |     5 |     2 | medium   |
| D17 | Containment distances disappear for a zero-width or zero-height subject                                                                                                                             | packages/guides/src/spacingHints/distance.ts:59 (measureAxis)                              |     5 |     1 | low      |
| D18 | Alignment and spacing reuse stale cached targets when the host cannot report a drawing generation                                                                                                   | packages/guides/src/sources/targets.ts:52 (cachedPerScene)                                 |     6 |     1 | medium   |
| D19 | A class-based guide store loses its receiver (this) during hit testing                                                                                                                              | packages/guides/src/rulers/createRulers.ts:131 (createRulers)                              |     6 |     1 | medium   |
| D20 | Insertion alignment uses root nodes instead of the destination container's children as targets                                                                                                      | packages/guides/src/sources/targets.ts:31 (targetBoxes)                                    |     7 |     1 | medium   |
| D21 | A guide draft can become a placed guide when released inside the ruler corner                                                                                                                       | packages/guides/src/rulers/actions.ts:113 (createRulersGuideAction)                        |     7 |     1 | medium   |
| D22 | Reusing a spacing preset across canvases leaves distance marks on the previous canvas                                                                                                               | packages/guides/src/spacingHints/distanceReadout.ts:86 (createDistanceReadoutContribution) |     7 |     1 | medium   |
