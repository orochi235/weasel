# kernel3d_2: saturation

Repeated blind reviews of the area `kernel3d_2` (11 files, 824 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report kernel3d_2` rewrites this file from the ledger.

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
|   6 | codex  |        5 |   5 |       19 |  11 |   2 |       44.2 |   25.2 |    27.0% | $0.35 |    $0.08 |     1.5 |
|   7 | codex  |        5 |   3 |       22 |  12 |   4 |       37.4 |   15.4 |    25.1% | $0.40 |    $0.09 |     1.7 |
|   8 | codex  |        6 |   2 |       24 |  12 |   4 |       39.8 |   15.8 |    22.4% | $0.36 |    $0.10 |     2.2 |
|   9 | codex  |        3 |   1 |       25 |  13 |   3 |       50.0 |   25.0 |    23.6% | $0.31 |    $0.11 |     1.2 |
|  10 | codex  |        5 |   0 |       25 |  10 |   5 |       34.0 |    9.0 |    15.8% | $0.33 |    $0.12 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       13.1 |    2.1 |    12.1% |       – |
| all sources | Chao2     |        11 |       25 |       10.0 |    9.1 |    15.9% |       – |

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
| D15 | An opaque line can leave the translucent coverage bit set                                              | packages/kernel3d/src/lines/cover.ts:100 (drawLineSpans)                                               |     6 |     3 | medium   |
| D16 | A rotated nested group lets its children escape a flattened ancestor                                   | packages/kernel3d/src/composePose3.ts:37 (POSE3_COMPOSITION.compose)                                   |     6 |     3 | medium   |
| D17 | Batched camera input loses earlier deltas when viewport reads return camera copies                     | packages/kernel3d/src/createCameraDep.ts:40 (createCameraDep.get)                                      |     6 |     2 | medium   |
| D18 | Viewport fallback loses the first valid drag sample                                                    | packages/kernel3d/src/deps.ts:53 (createCastableViewportReader)                                        |     6 |     2 | medium   |
| D19 | A node insert accepts a viewport-only world and throws during setup                                    | packages/kernel3d/src/insert.ts:77 (InsertOptions)                                                     |     6 |     5 | medium   |
| D20 | A move can lose its camera after the first preview frame                                               | packages/kernel3d/src/deps.ts:57 (createCastableViewportReader)                                        |     7 |     3 | medium   |
| D21 | The published layoutLine signature cannot accept the documented tip segment                            | packages/kernel3d/src/lines/head.ts:75 (layoutLine)                                                    |     7 |     1 | low      |
| D22 | A move with the default 3D snap dep can jump beyond the far plane                                      | packages/kernel3d/src/deps.ts:265 (createPoseDescriptor.translate)                                     |     7 |     1 | medium   |
| D23 | Publishing an intermediate camera discards a newer pending camera                                      | packages/kernel3d/src/createCameraDep.ts:40 (createCameraDep)                                          |     8 |     1 | medium   |
| D24 | A zero-width arrowhead erases the line it caps                                                         | packages/kernel3d/src/lines/head.ts:78 (layoutLine)                                                    |     8 |     1 | low      |
| D25 | A later nudge can reuse an ended drag's camera when another override holds the same node               | packages/kernel3d/src/deps.ts:57 (createCastableViewportReader)                                        |     9 |     2 | low      |
