# kernel3d.lines: saturation

Repeated blind reviews of the area `kernel3d.lines` (8 files, 957 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report kernel3d.lines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       18 |  17 |       18 |  17 |   1 |       52.0 |   34.0 |    80.1% | $0.34 |    $0.02 |     2.5 |
|   3 | codex  |       13 |   3 |       21 |  11 |   9 |       25.5 |    4.5 |    18.9% | $0.26 |    $0.03 |     2.0 |
|   4 | codex  |       18 |   4 |       25 |  11 |   5 |       34.1 |    9.1 |    17.2% | $0.36 |    $0.04 |     2.8 |
|   5 | codex  |       16 |   1 |       26 |   8 |   7 |       29.7 |    3.7 |     8.6% | $0.28 |    $0.05 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       26 |       29.8 |    3.8 |     9.1% |       – |
| all sources | Chao2     |         6 |       26 |        5.0 |    3.8 |     9.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                                                                                              | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The 3D line pass inherits the previous draw's blend equation, which can produce incorrect line color or opacity. | packages/kernel3d/src/lines/pass.ts (createLinePass.draw)                                                                          |     1 |     5 | medium   |
| D2  | A fully visible closed run can lose its closing join.                                                            | packages/kernel3d/src/lines/pack.ts:90 (windowRun)                                                                                 |     2 |     4 | medium   |
| D3  | Trimming by subpath targets the wrong run after a one-point subpath.                                             | packages/kernel3d/src/lines/pack.ts:69 (visibleRuns)                                                                               |     2 |     2 | medium   |
| D4  | A straight arrow can split into two pieces under perspective.                                                    | packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS)                                                                              |     2 |     4 | medium   |
| D5  | A depth-aligned last segment gives different shaft layouts within one arrow.                                     | packages/kernel3d/src/lines/pass.glsl.ts:74 (LINE_VS)                                                                              |     2 |     4 | medium   |
| D6  | A near-clipped neighbor can break the join at a visible corner.                                                  | packages/kernel3d/src/lines/pass.glsl.ts:117 (LINE_VS)                                                                             |     2 |     1 | medium   |
| D7  | Sharp turns leave a notch in an otherwise continuous shaft.                                                      | packages/kernel3d/src/lines/pass.glsl.ts:128 (LINE_VS)                                                                             |     2 |     1 | medium   |
| D8  | The arrowhead seam darkens on a translucent arrow.                                                               | packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS)                                                                              |     2 |     4 | medium   |
| D9  | A shader compilation failure leaks the partially built program.                                                  | packages/kernel3d/src/lines/pass.ts:56 (link)                                                                                      |     2 |     4 | low      |
| D10 | A tip beyond the far plane cuts off the visible shaft early.                                                     | packages/kernel3d/src/lines/pass.glsl.ts:91 (LINE_VS)                                                                              |     2 |     1 | medium   |
| D11 | The arrowhead can exceed its configured share of the visible line.                                               | packages/kernel3d/src/lines/pass.glsl.ts:93 (LINE_VS)                                                                              |     2 |     3 | medium   |
| D12 | A short segment can disappear late in a long line.                                                               | packages/kernel3d/src/lines/pack.ts:181 (packRun)                                                                                  |     2 |     4 | medium   |
| D13 | Log depth can make distinct near surfaces share a depth.                                                         | packages/kernel3d/src/logDepth.ts:41 (weaselLogDepth)                                                                              |     2 |     2 | low      |
| D14 | The box collector turns pencil previews into rectangles.                                                         | packages/kernel3d/src/overlays.ts:28 (collectOverlayBoxes)                                                                         |     2 |     3 | low      |
| D15 | An identity pose keeps facing sideways on a vertical path.                                                       | packages/kernel3d/src/pathMotion3.ts:61 (facing)                                                                                   |     2 |     4 | medium   |
| D16 | Path motion drops the receiver of descriptor specialization.                                                     | packages/kernel3d/src/pathMotion3.ts:81 (pathMotion3)                                                                              |     2 |     2 | low      |
| D17 | A node's screen box ignores data shown by an override.                                                           | packages/kernel3d/src/pickIndex.ts:45 (screenBoxOf)                                                                                |     2 |     4 | medium   |
| D18 | Ray and marquee queries ignore the spatial regions of the pick index.                                            | packages/kernel3d/src/pickIndex.ts:139 (WorldIndex.nearestOnRay), packages/kernel3d/src/pickIndex.ts:160 (WorldIndex.inScreenRect) |     2 |     2 | medium   |
| D19 | The lines README describes a behind-eye clipping rule that differs from the shader's behavior.                   | packages/kernel3d/src/lines/pass.glsl.ts:50 (LINE_VS main)                                                                         |     3 |     2 | low      |
| D20 | Replacing a world's scene leaves the pick index using cached geometry from the old scene.                        | packages/kernel3d/src/pickIndex.ts:185 (worldPickIndex)                                                                            |     3 |     2 | medium   |
| D21 | Path motion drops methods inherited from the pose descriptor's prototype.                                        | packages/kernel3d/src/pathMotion3.ts:75 (pathMotion3)                                                                              |     3 |     1 | low      |
| D22 | The arrowhead base depth-tests at the tip's depth.                                                               | packages/kernel3d/src/lines/pass.glsl.ts:103 (main)                                                                                |     4 |     2 | medium   |
| D23 | An arrowhead can detach from its shaft at a sharp bend.                                                          | packages/kernel3d/src/lines/pass.glsl.ts:96 (main)                                                                                 |     4 |     1 | medium   |
| D24 | A nearly end-on final segment can shrink the arrowhead even when the visible line is long.                       | packages/kernel3d/src/lines/pass.glsl.ts:93 (main)                                                                                 |     4 |     1 | medium   |
| D25 | A large log-depth knee can collapse depth normalization.                                                         | packages/kernel3d/src/logDepth.ts:23 (logDepthAt)                                                                                  |     4 |     1 | low      |
| D26 | An infinite property-test run count reaches the runner and timeout calculation.                                  | packages/kernel3d/src/pbt.fixture.ts:14 (runs)                                                                                     |     5 |     1 | low      |
