# kernel3d.lines: saturation

Repeated blind reviews of the area `kernel3d.lines` (11 files, 957 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report kernel3d.lines` rewrites this file from the ledger.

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
|   6 | codex  |        8 |   8 |       34 |  16 |   7 |       49.2 |   15.2 |    18.7% | $0.44 |    $0.05 |     2.0 |
|   7 | codex  |        7 |   4 |       38 |  17 |  10 |       50.4 |   12.4 |    17.8% | $0.42 |    $0.06 |     1.9 |
|   8 | codex  |        6 |   2 |       40 |  17 |  10 |       52.6 |   12.6 |    16.9% | $0.36 |    $0.06 |     1.5 |
|   9 | codex  |       10 |   2 |       42 |  15 |  12 |       50.3 |    8.3 |    13.0% | $0.37 |    $0.07 |     1.6 |
|  10 | codex  |        8 |   2 |       44 |  16 |  11 |       54.5 |   10.5 |    13.3% | $0.35 |    $0.07 |     1.5 |
|  11 | codex  |        5 |   4 |       48 |  20 |  11 |       64.5 |   16.5 |    16.5% | $0.43 |    $0.08 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        5 |          – |      – |        – |       – |
| all sources | Chao2     |        12 |       48 |       11.0 |   16.7 |    16.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                     | where                                                                                                                              | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The 3D line pass inherits the previous draw's blend equation, which can produce incorrect line color or opacity.           | packages/kernel3d/src/lines/pass.ts (createLinePass.draw)                                                                          |     1 |     5 | medium   |
| D2  | A fully visible closed run can lose its closing join.                                                                      | packages/kernel3d/src/lines/pack.ts:90 (windowRun)                                                                                 |     2 |     4 | medium   |
| D3  | Trimming by subpath targets the wrong run after a one-point subpath.                                                       | packages/kernel3d/src/lines/pack.ts:69 (visibleRuns)                                                                               |     2 |     2 | medium   |
| D4  | A straight arrow can split into two pieces under perspective.                                                              | packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS)                                                                              |     2 |     4 | medium   |
| D5  | A depth-aligned last segment gives different shaft layouts within one arrow.                                               | packages/kernel3d/src/lines/pass.glsl.ts:74 (LINE_VS)                                                                              |     2 |     4 | medium   |
| D6  | A near-clipped neighbor can break the join at a visible corner.                                                            | packages/kernel3d/src/lines/pass.glsl.ts:117 (LINE_VS)                                                                             |     2 |     1 | medium   |
| D7  | Sharp turns leave a notch in an otherwise continuous shaft.                                                                | packages/kernel3d/src/lines/pass.glsl.ts:128 (LINE_VS)                                                                             |     2 |     1 | medium   |
| D8  | The arrowhead seam darkens on a translucent arrow.                                                                         | packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS)                                                                              |     2 |     4 | medium   |
| D9  | A shader compilation failure leaks the partially built program.                                                            | packages/kernel3d/src/lines/pass.ts:56 (link)                                                                                      |     2 |     4 | low      |
| D10 | A tip beyond the far plane cuts off the visible shaft early.                                                               | packages/kernel3d/src/lines/pass.glsl.ts:91 (LINE_VS)                                                                              |     2 |     1 | medium   |
| D11 | The arrowhead can exceed its configured share of the visible line.                                                         | packages/kernel3d/src/lines/pass.glsl.ts:93 (LINE_VS)                                                                              |     2 |     3 | medium   |
| D12 | A short segment can disappear late in a long line.                                                                         | packages/kernel3d/src/lines/pack.ts:181 (packRun)                                                                                  |     2 |     4 | medium   |
| D13 | Log depth can make distinct near surfaces share a depth.                                                                   | packages/kernel3d/src/logDepth.ts:41 (weaselLogDepth)                                                                              |     2 |     2 | low      |
| D14 | The box collector turns pencil previews into rectangles.                                                                   | packages/kernel3d/src/overlays.ts:28 (collectOverlayBoxes)                                                                         |     2 |     3 | low      |
| D15 | An identity pose keeps facing sideways on a vertical path.                                                                 | packages/kernel3d/src/pathMotion3.ts:61 (facing)                                                                                   |     2 |     4 | medium   |
| D16 | Path motion drops the receiver of descriptor specialization.                                                               | packages/kernel3d/src/pathMotion3.ts:81 (pathMotion3)                                                                              |     2 |     2 | low      |
| D17 | A node's screen box ignores data shown by an override.                                                                     | packages/kernel3d/src/pickIndex.ts:45 (screenBoxOf)                                                                                |     2 |     4 | medium   |
| D18 | Ray and marquee queries ignore the spatial regions of the pick index.                                                      | packages/kernel3d/src/pickIndex.ts:139 (WorldIndex.nearestOnRay), packages/kernel3d/src/pickIndex.ts:160 (WorldIndex.inScreenRect) |     2 |     2 | medium   |
| D19 | The lines README describes a behind-eye clipping rule that differs from the shader's behavior.                             | packages/kernel3d/src/lines/pass.glsl.ts:50 (LINE_VS main)                                                                         |     3 |     2 | low      |
| D20 | Replacing a world's scene leaves the pick index using cached geometry from the old scene.                                  | packages/kernel3d/src/pickIndex.ts:185 (worldPickIndex)                                                                            |     3 |     2 | medium   |
| D21 | Path motion drops methods inherited from the pose descriptor's prototype.                                                  | packages/kernel3d/src/pathMotion3.ts:75 (pathMotion3)                                                                              |     3 |     1 | low      |
| D22 | The arrowhead base depth-tests at the tip's depth.                                                                         | packages/kernel3d/src/lines/pass.glsl.ts:103 (main)                                                                                |     4 |     2 | medium   |
| D23 | An arrowhead can detach from its shaft at a sharp bend.                                                                    | packages/kernel3d/src/lines/pass.glsl.ts:96 (main)                                                                                 |     4 |     1 | medium   |
| D24 | A nearly end-on final segment can shrink the arrowhead even when the visible line is long.                                 | packages/kernel3d/src/lines/pass.glsl.ts:93 (main)                                                                                 |     4 |     1 | medium   |
| D25 | A large log-depth knee can collapse depth normalization.                                                                   | packages/kernel3d/src/logDepth.ts:23 (logDepthAt)                                                                                  |     4 |     1 | low      |
| D26 | An infinite property-test run count reaches the runner and timeout calculation.                                            | packages/kernel3d/src/pbt.fixture.ts:14 (runs)                                                                                     |     5 |     1 | low      |
| D27 | An arrow whose path retraces itself can have its head point sideways from its final leg.                                   | packages/kernel3d/src/lines/pass.glsl.ts:114 (headVertex)                                                                          |     6 |     1 | low      |
| D28 | Drawing a translucent span followed by an opaque span leaves stencil state changed.                                        | packages/kernel3d/src/lines/pass.ts:184 (createLinePass, draw)                                                                     |     6 |     4 | medium   |
| D29 | The last measured segment can end at a nonzero distance from its own tip.                                                  | packages/kernel3d/src/lines/screen.ts:54 (writeRunScreenLengths)                                                                   |     6 |     4 | low      |
| D30 | The browser drawing fixture silently uses standard depth for log-depth cameras.                                            | packages/kernel3d/src/lines/testing/drawLines.ts:52 (drawLines)                                                                    |     6 |     2 | low      |
| D31 | The browser drawing fixture defeats the camera's relative-origin precision.                                                | packages/kernel3d/src/lines/testing/drawLines.ts:52 (drawLines)                                                                    |     6 |     1 | low      |
| D32 | Children of a custom LOD rung that draws none can still be picked.                                                         | packages/kernel3d/src/pickIndex.ts:176 (WorldIndex.asDrawn)                                                                        |     6 |     1 | medium   |
| D33 | A folded group can become unpickable with a conforming custom LOD state.                                                   | packages/kernel3d/src/pickIndex.ts:172 (WorldIndex.asDrawn)                                                                        |     6 |     5 | medium   |
| D34 | Broad-phase padding leaks into the rendered and picked LOD boxes.                                                          | packages/kernel3d/src/pickIndex.ts:163 (WorldIndex.reachOf)                                                                        |     6 |     3 | medium   |
| D35 | A tight bend can leave the arrowhead base protruding off the path.                                                         | packages/kernel3d/src/lines/pass.glsl.ts:115 (headVertex)                                                                          |     7 |     1 | medium   |
| D36 | A depth-only segment breaks the join between the visible segments on either side of it.                                    | packages/kernel3d/src/lines/pass.glsl.ts:157 (shaftVertex)                                                                         |     7 |     5 | medium   |
| D37 | A tip beyond the far plane still cuts and narrows the visible shaft.                                                       | packages/kernel3d/src/lines/pass.glsl.ts:80 (layoutOf)                                                                             |     7 |     2 | medium   |
| D38 | Path motion discards the supplied descriptor's scale and rotation interpolation.                                           | packages/kernel3d/src/pathMotion3.ts:84 (pathMotion3)                                                                              |     7 |     1 | medium   |
| D39 | The packed layout documentation promises a segment count the buffer never contains.                                        | packages/kernel3d/src/lines/pack.ts:160 (packLines)                                                                                |     8 |     3 | low      |
| D40 | The same viewport can project a node differently for its screen box and for a rectangle pick.                              | packages/kernel3d/src/pickIndex.ts:249 (WorldIndex.inScreenRect)                                                                   |     8 |     2 | medium   |
| D41 | When the path makes a near-plane excursion, the arrowhead can bridge visible pieces that are disconnected from each other. | packages/kernel3d/src/lines/pass.glsl.ts:103 (headVertex)                                                                          |     9 |     1 | medium   |
| D42 | The browser drawing fixture's pixel reader can return a pixel from the wrong row.                                          | packages/kernel3d/src/lines/testing/drawLines.ts:81 (pixelAt)                                                                      |     9 |     2 | low      |
| D43 | The shaft cap protrudes from both sides of a default straight arrowhead.                                                   | packages/kernel3d/src/lines/pass.glsl.ts:91 (layoutOf)                                                                             |    10 |     1 | medium   |
| D44 | A shaft that doubles back under its arrowhead can extend beyond the tip.                                                   | packages/kernel3d/src/lines/pass.glsl.ts:137 (shaftVertex)                                                                         |    10 |     1 | medium   |
| D45 | A line that leaves the far plane and returns can lose visible shaft sections.                                              | packages/kernel3d/src/lines/screen.ts:37 (writeRunScreenLengths)                                                                   |    11 |     1 | medium   |
| D46 | A bent arrow's shaft can protrude outside its head.                                                                        | packages/kernel3d/src/lines/screen.ts:61 (writeRunScreenLengths)                                                                   |    11 |     1 | low      |
| D47 | A consuming node's skip rung picks against child geometry the renderer did not use as a stand-in.                          | packages/kernel3d/src/pickIndex.ts:195 (WorldIndex.asDrawn)                                                                        |    11 |     1 | medium   |
| D48 | Insert preview boxes omit the copies published by the gesture.                                                             | packages/kernel3d/src/overlays.ts:31 (collectOverlayBoxes)                                                                         |    11 |     1 | low      |
