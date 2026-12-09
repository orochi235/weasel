# kernel3d_2: saturation

Repeated blind reviews of the area `kernel3d_2` (10 files, 824 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report kernel3d_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.32 |    $0.04 |     2.0 |
|   3 | codex  |        8 |   3 |       11 |   5 |   5 |       12.7 |    1.7 |    13.9% | $0.30 |    $0.06 |     1.7 |
|   4 | codex  |        7 |   0 |       11 |   4 |   2 |       14.0 |    3.0 |    12.5% | $0.28 |    $0.08 |     1.4 |
|   5 | codex  |        7 |   3 |       14 |   6 |   2 |       21.2 |    7.2 |    15.6% | $0.30 |    $0.09 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       21.5 |    7.5 |    16.0% |       – |
| all sources | Chao2     |         6 |       14 |        5.0 |    7.5 |    16.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Insertion can give the node factory a footprint center off the inclined ground plane.                  | packages/kernel3d/src/insert.ts (footprintOf); packages/kernel3d/src/ground.ts (groundHit, groundAxes) |     1 |     5 | medium   |
| D2  | Projecting a 2D aim point produces a point off the tilted ground plane.                                | packages/kernel3d/src/ground.ts:43 (fromAimPoint)                                                      |     2 |     4 | medium   |
| D3  | A filtered foreground hit prevents picking the visible node behind it.                                 | packages/kernel3d/src/deps.ts:92 (createPickNearest)                                                   |     2 |     3 | medium   |
| D4  | An unrelated preview can restore a stale camera from an earlier gesture.                               | packages/kernel3d/src/deps.ts:49 (createCastableViewportReader)                                        |     2 |     4 | medium   |
| D5  | Camera option methods receive the returned dependency as their receiver.                               | packages/kernel3d/src/createCameraDep.ts:34 (createCameraDep)                                          |     2 |     4 | medium   |
| D6  | Insertion detaches a viewport method from its world receiver.                                          | packages/kernel3d/src/insert.ts:157 (createInsert3dDep)                                                |     2 |     1 | low      |
| D7  | Existing drag and insert dependencies keep using the old plane after the world's up direction changes. | packages/kernel3d/src/deps.ts:207 (createPoseDescriptor)                                               |     2 |     1 | low      |
| D8  | The node factory loses its options receiver during both build and commit.                              | packages/kernel3d/src/insert.ts:151 (createInsert3dDep)                                                |     2 |     3 | low      |
| D9  | Marquee selection includes hidden solids.                                                              | packages/kernel3d/src/deps.ts:126 (createAreaSelect3dDep)                                              |     3 |     2 | medium   |
| D10 | Insertion under a parent on a higher layer fails when the node factory omits the layer.                | packages/kernel3d/src/insert.ts:120 (nodeMinter)                                                       |     3 |     1 | medium   |
| D11 | The shaft protrudes through the sides of narrow arrowheads.                                            | packages/kernel3d/src/lines/head.ts:54 (headFor)                                                       |     3 |     2 | low      |
| D12 | Ray picking stops one world unit from the near plane.                                                  | packages/kernel3d/src/deps.ts:81 (pickOnRay)                                                           |     5 |     1 | high     |
| D13 | Ray picking can select hidden or locked solids.                                                        | packages/kernel3d/src/deps.ts:81 (pickOnRay)                                                           |     5 |     1 | medium   |
| D14 | Marquee selection can include locked solids.                                                           | packages/kernel3d/src/deps.ts:126 (createAreaSelect3dDep)                                              |     5 |     1 | medium   |
