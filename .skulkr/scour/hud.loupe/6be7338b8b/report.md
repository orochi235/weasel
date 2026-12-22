# hud.loupe: saturation

Repeated blind reviews of the area `hud.loupe` (16 files, 1426 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report hud.loupe` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.24 |    $0.14 |     0.1 |
|   3 | codex  |       17 |  17 |       20 |  20 |   0 |      146.7 |  126.7 |    95.0% | $0.56 |    $0.05 |     2.2 |
|   4 | codex  |       13 |   2 |       22 |  11 |  11 |       26.1 |    4.1 |    20.0% | $0.52 |    $0.07 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       20 |       22.5 |    2.5 |    13.1% |       – |
| all sources | Chao2     |         4 |       22 |        4.0 |    4.1 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                        | where                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Edge-clamped crop is stretched into the lens uncompensated, so the displayed center diverges from the aim and the sampled center color                                                                        | packages/hud/src/loupe/pixelReadback.ts:88                        |     1 |     1 | medium   |
| D2  | Shared contribution routes hover and leave to every attached surface, not just the dispatching canvas                                                                                                         | packages/hud/src/loupe/loupeRoutes.ts:37                          |     1 |     1 | medium   |
| D3  | When a refresh finds no readable framebuffer region or the bitmap conversion rejects, the previous bitmap stays installed and the pixel loupe keeps drawing a stale picture that may belong to an earlier aim | packages/hud/src/loupe/pixelReadback.ts (read, draw)              |     2 |     2 | low      |
| D4  | A loupe keeps reading the magnified image while hidden                                                                                                                                                        | packages/hud/src/loupe/createLoupe.ts:298 (createLoupe)           |     3 |     1 | medium   |
| D5  | Switching a parked loupe's mode leaves its color from the old source                                                                                                                                          | packages/hud/src/loupe/createLoupe.ts:280 (createLoupe)           |     3 |     2 | medium   |
| D6  | Vector mode cannot report framebuffer colors on WebGPU                                                                                                                                                        | packages/hud/src/loupe/createLoupe.ts:269 (createLoupe)           |     3 |     2 | medium   |
| D7  | Programmatic resize stretches a pixel loupe's old capture                                                                                                                                                     | packages/hud/src/loupe/createLoupe.ts:277 (createLoupe)           |     3 |     2 | medium   |
| D8  | An off-pane aim repeats the pane's edge pixels                                                                                                                                                                | packages/hud/src/loupe/pixelReadback.ts:69 (createPixelReadback)  |     3 |     1 | medium   |
| D9  | The remote pin target disappears on approach                                                                                                                                                                  | packages/hud/src/loupe/lensControls.ts:81 (addLensControls)       |     3 |     1 | medium   |
| D10 | A zoom callback can clear the press before pointer-up commits                                                                                                                                                 | packages/hud/src/loupe/zoomTrack.ts:120 (createZoomTrack)         |     3 |     2 | medium   |
| D11 | Two view-backed loupes recurse while resolving their cameras                                                                                                                                                  | packages/hud/src/loupe/vectorLens.ts:57 (createVectorLens)        |     3 |     2 | high     |
| D12 | An interactive pixel loupe edits through a different camera from its picture                                                                                                                                  | packages/hud/src/loupe/vectorLens.ts:66 (createVectorLens)        |     3 |     2 | medium   |
| D13 | Translucent pixels are multiplied by alpha twice in the magnified picture                                                                                                                                     | packages/hud/src/loupe/pixelReadback.ts:125 (createPixelReadback) |     3 |     2 | medium   |
| D14 | Picking can report a pixel different from the one displayed                                                                                                                                                   | packages/hud/src/loupe/createLoupe.ts:277 (createLoupe)           |     3 |     2 | medium   |
| D15 | A small rectangular loupe piles mode caption glyphs at the track ends                                                                                                                                         | packages/hud/src/loupe/textAlong.ts:85 (textAlong)                |     3 |     1 | medium   |
| D16 | Clicking the blank gap between modes changes the mode                                                                                                                                                         | packages/hud/src/loupe/modeSwitch.ts:46 (createModeSwitch)        |     3 |     2 | low      |
| D17 | Routing can aim a covered surface instead of the surface receiving input                                                                                                                                      | packages/hud/src/loupe/loupeRoutes.ts:50 (loupeAimActions)        |     3 |     1 | medium   |
| D18 | A loupe created pinned in pixel mode can remain blank                                                                                                                                                         | packages/hud/src/loupe/createLoupe.ts:298 (createLoupe)           |     3 |     1 | medium   |
| D19 | Color changes can leave the vector picture at the previous opacity                                                                                                                                            | packages/hud/src/loupe/createLoupe.ts:254 (createLoupe)           |     3 |     1 | medium   |
| D20 | The round loupe's pick API samples outside its visible circle                                                                                                                                                 | packages/hud/src/loupe/createLoupe.ts:147 (createLensSurface)     |     3 |     2 | low      |
| D21 | A click in the lens's cropped-out margin picks a canvas edge pixel instead of nothing                                                                                                                         | packages/hud/src/loupe/pixelReadback.ts:93 (createPixelReadback)  |     4 |     1 | medium   |
| D22 | Stopping over a different panel can make an exact-source color pick read the obscuring chrome                                                                                                                 | packages/hud/src/loupe/createLoupe.ts:274 (createLoupe)           |     4 |     1 | medium   |
