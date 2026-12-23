# core.affordances: saturation

Repeated blind reviews of the area `core.affordances` (8 files, 1618 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report core.affordances` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.22 |     0.1 |
|   3 | codex  |        7 |   7 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $0.29 |    $0.06 |     1.3 |
|   4 | codex  |        6 |   0 |        8 |   2 |   6 |        8.3 |    0.3 |     4.8% | $0.29 |    $0.10 |     1.4 |
|   5 | codex  |        9 |   3 |       11 |   5 |   0 |       19.0 |    8.0 |    19.3% | $0.36 |    $0.11 |     1.9 |
|   6 | codex  |        6 |   0 |       11 |   3 |   2 |       12.9 |    1.9 |     8.2% | $0.29 |    $0.13 |     1.1 |
|   7 | codex  |        6 |   0 |       11 |   2 |   3 |       11.6 |    0.6 |     3.8% | $0.30 |    $0.16 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       10.1 |    0.1 |     1.2% |       – |
| all sources | Chao2     |         8 |       11 |        7.0 |    0.6 |     4.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Square-painted point affordance on a small-body corner draws the full square while hit testing clips to the outward half, so the inward half is unclickable | packages/core/src/affordances/hitAffordanceRegions.ts (point region clipping) vs composeAffordanceLayer.ts (square paint) |     2 |     1 | low      |
| D2  | Outline regions always beat overlapping point and rect regions in the same affordance                                                                       | packages/core/src/affordances/hitAffordanceRegions.ts:99 (regionDistance2)                                                |     3 |     4 | medium   |
| D3  | The region type accepts built-in paint that the layer silently discards                                                                                     | packages/core/src/affordances/types.ts:116 (AffordanceRegion)                                                             |     3 |     5 | medium   |
| D4  | The minimum rotation band narrows to under four pixels outside a square corner                                                                              | packages/core/src/affordances/hitAffordanceRegions.ts:197 (annulusSemiAxes)                                               |     3 |     5 | medium   |
| D5  | A visible fillet widget loses its hit target when anchor chrome is disabled                                                                                 | packages/core/src/affordances/pathAnchors.ts:234 (extensionParts)                                                         |     3 |     2 | medium   |
| D6  | The debug overlay shows fillet hitboxes for widgets culled at the current zoom                                                                              | packages/core/src/affordances/pathAnchors.ts:236 (extensionParts)                                                         |     3 |     5 | low      |
| D7  | Composed layers drop the region's routing kind                                                                                                              | packages/core/src/affordances/composeAffordanceLayer.ts:92 (composeAffordanceLayer)                                       |     3 |     3 | medium   |
| D8  | A clipped annulus stroke uses different boundaries for its two sets of edges                                                                                | packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)                                                        |     3 |     5 | medium   |
| D9  | Small corner handles consume the body under a sheared target frame                                                                                          | packages/core/src/affordances/hitAffordanceRegions.ts:140 (pointRegionFrame)                                              |     5 |     2 | medium   |
| D10 | Toggling provider isolation remounts the whole canvas subtree                                                                                               | packages/core/src/WeaselProvider.tsx:48 (WeaselProvider)                                                                  |     5 |     2 | medium   |
| D11 | Unturned corner handles clip the inward half when a view mirrors the x axis                                                                                 | packages/core/src/affordances/hitAffordanceRegions.ts:146 (pointRegionFrame)                                              |     5 |     1 | low      |
