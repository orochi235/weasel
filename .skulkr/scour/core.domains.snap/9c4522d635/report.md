# core.domains.snap: saturation

Repeated blind reviews of the area `core.domains.snap` (27 files, 1689 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D16 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr ledger report core.domains.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | codex  |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.21 |    $0.19 |     0.2 |
|   3 | codex  |        6 |   6 |        8 |   7 |   1 |       15.0 |    7.0 |    68.1% | $0.35 |    $0.09 |     1.3 |
|   4 | codex  |        6 |   3 |       11 |   7 |   4 |       15.6 |    4.6 |    33.8% | $0.39 |    $0.10 |     1.6 |
|   5 | codex  |        7 |   2 |       13 |   7 |   3 |       19.5 |    6.5 |    26.2% | $0.39 |    $0.12 |     1.7 |
|   6 | codex  |        6 |   1 |       14 |   7 |   3 |       20.8 |    6.8 |    21.3% | $0.39 |    $0.13 |     1.6 |
|   7 | codex  |        7 |   1 |       15 |   7 |   3 |       22.0 |    7.0 |    17.5% | $0.37 |    $0.15 |     1.4 |
|   8 | codex  |        6 |   6 |       21 |  13 |   3 |       45.6 |   24.6 |    29.7% | $0.40 |    $0.13 |     2.7 |
|   9 | codex  |        7 |   4 |       25 |  14 |   6 |       39.5 |   14.5 |    26.3% | $0.54 |    $0.13 |     3.1 |
|  10 | codex  |        9 |   4 |       29 |  15 |   7 |       43.5 |   14.5 |    23.8% | $0.48 |    $0.13 |     4.0 |
|  11 | codex  |       10 |   3 |       32 |  16 |   6 |       51.4 |   19.4 |    22.2% | $0.57 |    $0.13 |     3.7 |
|  12 | codex  |        7 |   0 |       32 |  14 |   7 |       44.8 |   12.8 |    17.3% | $0.48 |    $0.15 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       21.9 |    4.9 |    14.0% |       – |
| all sources | Chao2     |        12 |       32 |       12.0 |   12.8 |    17.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                          | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Point candidate origin exclusion tolerance is one world unit at large coordinates, removing distinct candidates several screen pixels apart | packages/core/src/domains/snap/gather.ts:115                                   |     1 |     1 | low      |
| D2  | Rotation candidate cache keys ignore shown-pose override generation, so rotate snaps to an obsolete target angle                            | packages/core/src/domains/snap/rotationSource.ts:16                            |     1 |     2 | medium   |
| D3  | Rotation targets go stale when a draw record has no generation                                                                              | packages/core/src/domains/snap/rotationSource.ts:17 (nodeAngles)               |     3 |     5 | medium   |
| D4  | Debug markers project from the unconstrained pointer                                                                                        | packages/core/src/domains/snap/session2d.ts:85 (createSession2d)               |     3 |     5 | low      |
| D5  | Shift-resizing an edge offers snap targets for the wrong box                                                                                | packages/core/src/domains/snap/resizeBox.ts:59 (movedBox)                      |     3 |     1 | medium   |
| D6  | A required rotate source can override Shift's angle constraint                                                                              | packages/core/src/domains/snap/angle2d.ts:67 (collectAngles)                   |     3 |     2 | medium   |
| D7  | A new span can expose its previous end's landing                                                                                            | packages/core/src/domains/snap/spanSnap.ts:69 (place)                          |     3 |     5 | low      |
| D8  | The outcome store notifies with mismatched marks and held state                                                                             | packages/core/src/domains/snap/session2d.ts:89 (createSession2d)               |     3 |     1 | low      |
| D9  | A Shift-constrained rotate with zero press radius chooses the previous step                                                                 | packages/core/src/domains/snap/angle2d.ts:39 (snapAngle)                       |     4 |     4 | medium   |
| D10 | A rejected equal-gap target can still appear in the snap readout                                                                            | packages/core/src/domains/snap/gather.ts:107 (resolveHolding)                  |     4 |     3 | medium   |
| D11 | Placing a point clears the active trail's readout                                                                                           | packages/core/src/domains/snap/pointSnap.ts:38 (pointSnap)                     |     4 |     1 | low      |
| D12 | Standalone resize sessions never offer a probe to their sources                                                                             | packages/core/src/domains/snap/pointerSession.ts:31 (createPointerSnapSession) |     5 |     1 | medium   |
| D13 | A move can snap from an outline hidden by level of detail                                                                                   | packages/core/src/domains/snap/sceneSession2d.ts:49 (createSceneSession2d)     |     5 |     2 | medium   |
| D14 | Snap readout stroke width is ignored for point glyphs                                                                                       | packages/core/src/domains/snap/readoutLayer.ts:36 (createSnapReadoutLayer)     |     6 |     1 | low      |
| D15 | A geometry source's wider reach is ignored when placing the move probe                                                                      | packages/core/src/domains/snap/sceneSession2d.ts:49 (createSceneSession2d)     |     7 |     1 | medium   |
| D16 | Ending a writer from its first notification leaves its outcome claimed                                                                      | packages/core/src/domains/snap/outcomeStore.ts:57 (createSnapOutcomeStore)     |     8 |     5 | medium   |
| D17 | A temporary span end can hide all later marks from the regular end                                                                          | packages/core/src/domains/snap/spanSnap.ts:102 (createSpanSnap.end)            |     8 |     5 | medium   |
| D18 | A failed pair can discard a snap that would still hold on its own                                                                           | packages/core/src/domains/snap/gather.ts:131 (farthestAlone)                   |     8 |     2 | medium   |
| D19 | Aspect-locked edge snapping reports a single side rate at the flip                                                                          | packages/core/src/domains/snap/resizeBox.ts:142 (rateStep)                     |     8 |     1 | low      |
| D20 | Identical marks can be drawn twice when sources construct them in different property order                                                  | packages/core/src/domains/snap/marks.ts:11 (distinct)                          |     8 |     4 | low      |
| D21 | An end positioned at the start can inherit the start's exact host landing                                                                   | packages/core/src/domains/snap/spanSnap.ts:115 (createSpanSnap.landingAt)      |     8 |     1 | medium   |
| D22 | Shift prevents a zero-height resize box from gaining height                                                                                 | packages/core/src/domains/snap/inputSubspace.ts:25 (inputFlat)                 |     9 |     3 | medium   |
| D23 | Small invertible resize frames report a stationary box to snap sources                                                                      | packages/core/src/domains/snap/resizeBox.ts:70 (draggedBox)                    |     9 |     3 | low      |
| D24 | Debug dots can mark a point the snap never reaches                                                                                          | packages/core/src/domains/snap/debugCandidates.ts:23 (recordSnapCandidates)    |     9 |     4 | low      |
| D25 | Finishing a point placement erases the debug candidates of a live trail                                                                     | packages/core/src/domains/snap/session2d.ts:99 (createSession2d.end)           |     9 |     1 | low      |
| D26 | A stretched view gives rotation the wrong screen reach                                                                                      | packages/core/src/domains/snap/angle2d.ts:26 (snapAngle)                       |    10 |     2 | medium   |
| D27 | Shift rotation advertises a target hold with snapping disabled                                                                              | packages/core/src/domains/snap/angle2d.ts:51 (snapAngle)                       |    10 |     1 | medium   |
| D28 | An angle source at the Shift landing can lose its mark because reach is measured from the raw angle                                         | packages/core/src/domains/snap/angle2d.ts:37 (snapAngle)                       |    10 |     1 | low      |
| D29 | Shift drops the end probes of a zero-area edge resize even when its edge does not spread                                                    | packages/core/src/domains/snap/resizeBox.ts:47 (lockedResizeProbes)            |    10 |     2 | low      |
| D30 | Rotation snaps to nodes hidden by presentation overrides                                                                                    | packages/core/src/domains/snap/rotationSource.ts:21 (nodeAngles)               |    11 |     1 | medium   |
| D31 | The default rotation source retains the last rotated scene after teardown                                                                   | packages/core/src/domains/snap/rotationSource.ts:25 (nodeAngles)               |    11 |     2 | medium   |
| D32 | The debug overlay omits angle candidates                                                                                                    | packages/core/src/domains/snap/session2d.ts:96 (createSession2d)               |    11 |     1 | low      |
