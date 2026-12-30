# core.affordances: saturation

Repeated blind reviews of the area `core.affordances` (8 files, 1618 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.41, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.41. `skulkr ledger report core.affordances` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.22 |     0.1 |
|   3 | codex  |        7 |   7 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $0.29 |    $0.09 |     1.3 |
|   4 | codex  |        6 |   0 |        6 |   1 |   5 |        6.1 |    0.1 |     2.1% | $0.29 |    $0.13 |     1.4 |
|   5 | codex  |        9 |   3 |        9 |   4 |   0 |       13.8 |    4.8 |    18.0% | $0.36 |    $0.13 |     1.9 |
|   6 | codex  |        6 |   0 |        9 |   3 |   1 |       10.3 |    1.3 |    11.5% | $0.29 |    $0.16 |     1.1 |
|   7 | codex  |        6 |   0 |        9 |   2 |   2 |        9.9 |    0.9 |     5.4% | $0.30 |    $0.19 |     1.1 |
|   8 | codex  |        6 |   5 |       14 |   7 |   2 |       24.7 |   10.7 |    19.6% | $0.47 |    $0.16 |     3.2 |
|   9 | codex  |        6 |   2 |       16 |   5 |   6 |       17.9 |    1.9 |     9.9% | $0.42 |    $0.16 |     3.0 |
|  10 | codex  |        5 |   0 |       16 |   4 |   4 |       17.8 |    1.8 |     7.6% | $0.42 |    $0.19 |     3.0 |
|  11 | codex  |        5 |   1 |       17 |   5 |   3 |       20.8 |    3.8 |     9.3% | $0.52 |    $0.21 |     3.1 |
|  12 | codex  |        6 |   2 |       19 |   6 |   4 |       23.1 |    4.1 |     9.9% | $0.53 |    $0.22 |     4.3 |
|  13 | codex  |        2 |   2 |       21 |   8 |   4 |       28.4 |    7.4 |    13.2% | $0.47 |    $0.22 |     2.2 |
|  14 | codex  |        5 |   3 |       24 |  10 |   5 |       33.3 |    9.3 |    15.5% | $0.59 |    $0.22 |     2.9 |
|  15 | codex  |        5 |   5 |       29 |  15 |   5 |       50.0 |   21.0 |    22.0% | $0.56 |    $0.20 |     2.8 |
|  16 | codex  |        4 |   1 |       30 |  13 |   8 |       39.9 |    9.9 |    17.4% | $0.41 |    $0.20 |     1.9 |
|  17 | codex  |        4 |   0 |       30 |  11 |   9 |       36.3 |    6.3 |    13.9% | $0.53 |    $0.22 |     2.5 |
|  18 | codex  |        4 |   2 |       32 |  12 |   9 |       39.6 |    7.6 |    14.5% | $0.59 |    $0.23 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       13 |       16.0 |    3.0 |    20.5% |       – |
| all sources | Chao2     |        19 |       32 |       18.0 |    7.6 |    14.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Square-painted point affordance on a small-body corner draws the full square while hit testing clips to the outward half, so the inward half is unclickable | packages/core/src/affordances/hitAffordanceRegions.ts (point region clipping) vs composeAffordanceLayer.ts (square paint) |     2 |     1 | low      |
| D2  | Outline regions always beat overlapping point and rect regions in the same affordance                                                                       | packages/core/src/affordances/hitAffordanceRegions.ts:99 (regionDistance2)                                                |     3 |     4 | medium   |
| D3  | The region type accepts built-in paint that the layer silently discards                                                                                     | packages/core/src/affordances/types.ts:116 (AffordanceRegion)                                                             |     3 |     5 | medium   |
| D4  | The minimum rotation band narrows to under four pixels outside a square corner                                                                              | packages/core/src/affordances/hitAffordanceRegions.ts:197 (annulusSemiAxes)                                               |     3 |     6 | medium   |
| D5  | A visible fillet widget loses its hit target when anchor chrome is disabled                                                                                 | packages/core/src/affordances/pathAnchors.ts:234 (extensionParts)                                                         |     3 |     5 | medium   |
| D6  | The debug overlay shows fillet hitboxes for widgets culled at the current zoom                                                                              | packages/core/src/affordances/pathAnchors.ts:236 (extensionParts)                                                         |     3 |     5 | low      |
| D7  | Composed layers drop the region's routing kind                                                                                                              | packages/core/src/affordances/composeAffordanceLayer.ts:92 (composeAffordanceLayer)                                       |     3 |     3 | medium   |
| D8  | A clipped annulus stroke uses different boundaries for its two sets of edges                                                                                | packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)                                                        |     3 |     5 | medium   |
| D9  | Small corner handles consume the body under a sheared target frame                                                                                          | packages/core/src/affordances/hitAffordanceRegions.ts:140 (pointRegionFrame)                                              |     5 |     2 | medium   |
| D10 | Toggling provider isolation remounts the whole canvas subtree                                                                                               | packages/core/src/WeaselProvider.tsx:48 (WeaselProvider)                                                                  |     5 |     2 | medium   |
| D11 | Unturned corner handles clip the inward half when a view mirrors the x axis                                                                                 | packages/core/src/affordances/hitAffordanceRegions.ts:146 (pointRegionFrame)                                              |     5 |     1 | low      |
| D12 | An aligned annulus stroke puts the cutout border on the wrong side                                                                                          | packages/core/src/affordances/annulusPaint.ts:90 (ringContours)                                                           |     8 |     5 | medium   |
| D13 | The annulus hit region extends beyond the visible polygon at high zoom                                                                                      | packages/core/src/affordances/annulusPaint.ts:10 (annulusCommands)                                                        |     8 |     5 | low      |
| D14 | Path-edit hits survive when the view hides the edited path's layer                                                                                          | packages/core/src/affordances/pathAnchors.ts:98 (editablePaths)                                                           |     8 |     5 | medium   |
| D15 | The Bend Segment binding and action use different segment reaches                                                                                           | packages/core/src/affordances/pathAnchors.ts:197 (createPathAnchorAffordances)                                            |     8 |     2 | medium   |
| D16 | Outline hitbox debug draws a zero-width box for a lane divider                                                                                              | packages/core/src/affordances/composeAffordanceLayer.ts:152 (recordRegionHitbox)                                          |     8 |     1 | low      |
| D17 | A point region with a zero hit radius captures presses anywhere                                                                                             | packages/core/src/affordances/hitAffordanceRegions.ts:190 (areaHolds)                                                     |     9 |     3 | medium   |
| D18 | Corner clipping shifts off the body edge when a handle has standoff                                                                                         | packages/core/src/affordances/hitAffordanceRegions.ts:144 (pointRegionFrame)                                              |     9 |     1 | low      |
| D19 | Outline hits drift from the visible curve as the view zooms in                                                                                              | packages/core/src/affordances/hitAffordanceRegions.ts:281 (hitRegion)                                                     |    11 |     2 | medium   |
| D20 | The annulus inset erases paint next to the cutout                                                                                                           | packages/core/src/affordances/annulusPaint.ts:32 (annulusCommands)                                                        |    12 |     1 | low      |
| D21 | Shared claims accept a gesture restriction the dispatcher ignores                                                                                           | packages/core/src/affordances/types.ts:68 (AffordanceRegionBase)                                                          |    12 |     1 | low      |
| D22 | A rounded corner claims a segment hit that the bend segment action cannot start                                                                             | packages/core/src/affordances/pathAnchors.ts:196 (createPathAnchorAffordances)                                            |    13 |     2 | medium   |
| D23 | A singular target can paint a rotation stroke that has no hit target                                                                                        | packages/core/src/affordances/composeAffordanceLayer.ts:226 (paintRegion)                                                 |    13 |     2 | low      |
| D24 | The isolation documentation promises that icon registries are isolated                                                                                      | packages/core/src/WeaselProvider.tsx:17 (WeaselProviderProps)                                                             |    14 |     1 | low      |
| D25 | A segment drag can start on a different segment after the path changes between press and drag                                                               | packages/core/src/affordances/pathAnchors.ts:202 (segments.regions)                                                       |    14 |     2 | medium   |
| D26 | An exclusive region claim works in a registered layer and is silently dropped by canvas chrome                                                              | packages/core/src/affordances/types.ts:149 (AffordanceRegion)                                                             |    14 |     2 | medium   |
| D27 | The annulus inset falls short of its screen-pixel distance between the axes                                                                                 | packages/core/src/affordances/composeAffordanceLayer.ts:230 (paintRegion)                                                 |    15 |     1 | low      |
| D28 | Custom outline paint gets the bounds of the transformed local box instead of the outline's own bounds                                                       | packages/core/src/affordances/composeAffordanceLayer.ts:272 (worldOf)                                                     |    15 |     3 | low      |
| D29 | Quadratic path controls are hit at the wrong coordinates                                                                                                    | packages/core/src/affordances/pathAnchors.ts:167 (createPathAnchorAffordances, controls.regions)                          |    15 |     1 | medium   |
| D30 | An overlapping control steals presses on the anchor painted above it                                                                                        | packages/core/src/affordances/pathAnchors.ts:207 (createPathAnchorAffordances)                                            |    15 |     3 | medium   |
| D31 | A visible fillet widget loses its hit when a custom selection layer is hidden                                                                               | packages/core/src/affordances/hitAffordanceRegions.ts:93 (regionShown)                                                    |    15 |     2 | medium   |
| D32 | A stroked annulus draws a seam along a zero-width cutout that spans the ellipse                                                                             | packages/core/src/affordances/annulusPaint.ts:91 (ringContours)                                                           |    16 |     1 | low      |
| D33 | A fillet press can round a different corner when the path is edited between press and drag start                                                            | packages/core/src/affordances/pathAnchors.ts:244 (extensionParts)                                                         |    18 |     1 | medium   |
| D34 | The custom resize affordance example binds a hit kind its layer never returns                                                                               | packages/core/src/affordances/composeAffordanceLayer.ts:94 (composeAffordanceLayer)                                       |    18 |     1 | low      |
