# guides.layout.strategies: saturation

Repeated blind reviews of the area `guides.layout.strategies` (8 files, 906 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.7%). The next defect should cost about $0.08. `skulkr scour report guides.layout.strategies` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       15 |  15 |       16 |  16 |   0 |       76.0 |   60.0 |    88.2% | $0.27 |    $0.02 |     2.6 |
|   3 | codex  |       11 |   2 |       18 |   9 |   9 |       21.0 |    3.0 |    16.7% | $0.17 |    $0.03 |     1.7 |
|   4 | codex  |       14 |   2 |       20 |   7 |   5 |       23.7 |    3.7 |    11.6% | $0.20 |    $0.03 |     2.2 |
|   5 | codex  |        9 |   2 |       22 |   9 |   4 |       30.1 |    8.1 |    14.7% | $0.17 |    $0.04 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       30.4 |    8.4 |    14.7% |       – |
| all sources | Chao2     |         6 |       22 |        5.0 |    8.4 |    14.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                                                                                                                                                                            | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Null cellRect passes the legacy metadata guard and throws in rectContainsPointHalfOpen instead of falling back to the target origin    | packages/guides/src/layout/snaps.ts:78                                                                                                                                                                           |     2 |     4 | medium   |
| D2  | Quadtree offers the root cell as a fit for a child larger than the root, which is then shrunk to root size                             | packages/guides/src/layout/strategies/quadtree.ts:158 (depthOf)                                                                                                                                                  |     2 |     4 | medium   |
| D3  | Quadtree drop preview can offer a lead target as valid even though placement with an offer-dependent snap policy drops the lead alone. | packages/guides/src/layout/strategies/followers.ts (wholeDropLandings); packages/guides/src/layout/strategies/quadtree.ts (getDropTargets, landed)                                                               |     1 |     1 | medium   |
| D4  | Wrapping a strategy changes what its fit hook sees during child replacement                                                            | packages/guides/src/layout/perContainer.ts:74 (createPerContainerStrategy)                                                                                                                                       |     2 |     3 | medium   |
| D5  | A NaN cache limit disables per-container eviction                                                                                      | packages/guides/src/layout/perContainer.ts:51 (createPerContainerStrategy)                                                                                                                                       |     2 |     4 | low      |
| D6  | Changing snap options gives the picker two different tolerances                                                                        | packages/guides/src/layout/snaps.ts:37 (nearestWithin)                                                                                                                                                           |     2 |     3 | low      |
| D7  | A fixed ring inset can push slots outside a resized container                                                                          | packages/guides/src/layout/strategies/arrangements.ts:98 (ringSlots)                                                                                                                                             |     2 |     4 | medium   |
| D8  | An elliptical slot's angle does not point outward from the center                                                                      | packages/guides/src/layout/strategies/arrangements.ts:107 (ringSlots)                                                                                                                                            |     2 |     2 | medium   |
| D9  | A shelf can wrap children whose widths exactly fit at decimal scale                                                                    | packages/guides/src/layout/strategies/pack.ts:69 (shelve)                                                                                                                                                        |     2 |     1 | low      |
| D10 | Narrowing a scrolling pack container can hide its remaining scrollable content                                                         | packages/guides/src/layout/strategies/pack.ts:109 (contentExtent)                                                                                                                                                |     2 |     2 | medium   |
| D11 | Quadtree arrival reserves moved sibling cells without moving the siblings                                                              | packages/guides/src/layout/strategies/quadtree.ts:217 (arrive)                                                                                                                                                   |     2 |     3 | medium   |
| D12 | A greedy sequence arrival rejects a batch that fits                                                                                    | packages/guides/src/layout/strategies/sequence.ts:190 (arrive)                                                                                                                                                   |     2 |     4 | medium   |
| D13 | Sequence drop commits omit sibling pose changes at the same center                                                                     | packages/guides/src/layout/strategies/sequence.ts:162 (commitDrop)                                                                                                                                               |     2 |     4 | medium   |
| D14 | Sharing a per-container strategy across documents can share the wrong state                                                            | packages/guides/src/layout/perContainer.ts:46 (createPerContainerStrategy)                                                                                                                                       |     2 |     1 | medium   |
| D15 | A zero-height shelf makes pack reorder itself on the next pass                                                                         | packages/guides/src/layout/strategies/pack.ts:54 (readingOrder)                                                                                                                                                  |     2 |     2 | medium   |
| D16 | Sequence placement loses the dragged child's node metadata                                                                             | packages/guides/src/layout/strategies/sequence.ts:144 (getDropTargets)                                                                                                                                           |     2 |     2 | medium   |
| D17 | Deleting a child can leave a gap in a reject-mode shelf layout.                                                                        | packages/guides/src/layout/strategies/pack.ts:94 (place)                                                                                                                                                         |     3 |     1 | medium   |
| D18 | A zero-width child can change shelf order on the next reflow.                                                                          | packages/guides/src/layout/strategies/pack.ts:51 (readingOrder)                                                                                                                                                  |     3 |     1 | low      |
| D19 | Sequence commits and arrivals call centerOf without its receiver.                                                                      | packages/guides/src/layout/strategies/sequence.ts:94 (sequenceLayout)                                                                                                                                            |     4 |     1 | medium   |
| D20 | Infinite counts make the built-in arrangements grow slot arrays until failure.                                                         | packages/guides/src/layout/strategies/arrangements.ts:37 (rowSlots), packages/guides/src/layout/strategies/arrangements.ts:69 (gridSlots), packages/guides/src/layout/strategies/arrangements.ts:102 (ringSlots) |     4 |     1 | low      |
| D21 | Reject-mode packing reports content extent for shelves it never places.                                                                | packages/guides/src/layout/strategies/pack.ts:108 (contentExtent)                                                                                                                                                |     5 |     1 | low      |
| D22 | Sequence arrivals can treat distinct slot positions far from the origin as equal and omit the move.                                    | packages/guides/src/layout/strategies/sequence.ts:102 (moved)                                                                                                                                                    |     5 |     1 | low      |
