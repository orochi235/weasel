# apps.site.demos_19: saturation

Repeated blind reviews of the area `apps.site.demos_19` (18 files, 1386 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.35, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.35. `skulkr scour report apps.site.demos_19` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.00 |    $0.50 |     1.3 |
|   2 | claude |        3 |   1 |        4 |   2 |   2 |        4.5 |    0.5 |    11.1% | $0.82 |    $0.45 |     1.9 |
|   3 | claude |        4 |   2 |        6 |   3 |   1 |        7.0 |    1.0 |    20.5% | $0.66 |    $0.41 |     1.7 |
|   4 | claude |        3 |   2 |        8 |   5 |   1 |       11.8 |    3.8 |    29.4% | $0.84 |    $0.42 |     1.7 |
|   5 | claude |        1 |   0 |        8 |   5 |   0 |       16.0 |    8.0 |    27.8% | $0.64 |    $0.50 |     1.5 |
|   6 | claude |        2 |   1 |        9 |   6 |   0 |       21.5 |   12.5 |    29.2% | $0.90 |    $0.54 |     2.3 |
|   7 | claude |        1 |   0 |        9 |   5 |   1 |       13.3 |    4.3 |    23.4% | $0.62 |    $0.61 |     1.5 |
|   8 | claude |        3 |   1 |       10 |   6 |   1 |       16.6 |    6.6 |    23.9% | $0.73 |    $0.62 |     1.9 |
|   9 | claude |        2 |   0 |       10 |   6 |   0 |       23.3 |   13.3 |    22.0% | $0.94 |    $0.72 |     2.3 |
|  10 | claude |        0 |   0 |       10 |   6 |   0 |       23.5 |   13.5 |    22.1% | $0.32 |    $0.75 |     1.2 |
|  11 | claude |        3 |   1 |       11 |   6 |   1 |       17.8 |    6.8 |    19.4% | $1.01 |    $0.77 |     2.5 |
|  12 | claude |        2 |   1 |       12 |   6 |   2 |       20.3 |    8.3 |    17.7% | $1.09 |    $0.80 |     1.5 |
|  13 | claude |        1 |   0 |       12 |   5 |   3 |       15.8 |    3.8 |    13.8% | $0.66 |    $0.85 |     1.3 |
|  14 | claude |        0 |   0 |       12 |   5 |   3 |       15.9 |    3.9 |    13.9% | $0.39 |    $0.89 |     1.2 |
|  15 | claude |        2 |   2 |       14 |   7 |   3 |       21.6 |    7.6 |    18.8% | $0.64 |    $0.80 |     1.3 |
|  16 | claude |        1 |   0 |       14 |   6 |   4 |       18.2 |    4.2 |    15.3% | $0.61 |    $0.85 |     1.5 |
|  17 | claude |        1 |   0 |       14 |   6 |   3 |       19.6 |    5.6 |    15.3% | $0.66 |    $0.90 |     1.2 |
|  18 | claude |        0 |   0 |       14 |   6 |   3 |       19.7 |    5.7 |    15.3% | $0.59 |    $0.94 |     1.6 |
|  19 | claude |        1 |   0 |       14 |   6 |   2 |       22.5 |    8.5 |    15.2% | $0.60 |    $0.98 |     1.3 |
|  20 | claude |        0 |   0 |       14 |   6 |   2 |       22.5 |    8.5 |    15.3% | $0.58 |    $1.02 |     1.6 |
|  21 | claude |        1 |   0 |       14 |   6 |   2 |       22.6 |    8.6 |    14.9% | $0.79 |    $1.08 |     2.0 |
|  22 | codex  |        1 |   0 |       14 |   5 |   3 |       18.0 |    4.0 |    11.8% | $0.15 |    $1.09 |     0.1 |
|  23 | codex  |        1 |   0 |       14 |   5 |   3 |       18.0 |    4.0 |    11.6% | $0.14 |    $1.10 |     0.1 |
|  24 | codex  |        0 |   0 |       14 |   5 |   3 |       18.0 |    4.0 |    11.6% | $0.00 |    $1.10 |     0.0 |
|  25 | codex  |        7 |   7 |       21 |  12 |   3 |       44.0 |   23.0 |    24.5% | $0.37 |    $0.75 |     1.5 |
|  26 | codex  |        4 |   1 |       22 |  10 |   6 |       30.0 |    8.0 |    18.3% | $0.35 |    $0.73 |     1.3 |
|  27 | codex  |        4 |   0 |       22 |   8 |   6 |       27.1 |    5.1 |    13.5% | $0.37 |    $0.75 |     1.3 |
|  28 | codex  |        3 |   1 |       23 |   9 |   6 |       29.5 |    6.5 |    14.5% | $0.31 |    $0.73 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        9 |       11.0 |    2.0 |    14.8% |       – |
| all sources    | Chao2     |        29 |       23 |       28.0 |   36.0 |    61.0% |       – |
| claude × codex | Chapman   |         – |       23 |       59.0 |   36.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                                                                          | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | makeGraph never returns once distinct node pairs are exhausted (edges > capacity or a degenerate injected random), since it has no capacity check or attempt limit | apps/site/demos/forceGraph/graph.ts:49 (makeGraph)                                                                             |     2 |      5 |     0 | low      |
| D2  | rotatedResize demo re-implements core's edge-moving resize math instead of calling the kit's implementation                                                        | apps/site/demos/rotatedResize/math.ts:66 (computeProposedBounds)                                                               |     1 |      7 |     0 | low      |
| D3  | math.ts comment cites a kit source file (src/interactions/actions/defaults/resize.ts) that no longer exists as the resize math it mirrors                          | apps/site/demos/rotatedResize/math.ts:59 (section comment)                                                                     |     1 |      7 |     0 | low      |
| D4  | The pin-warp mesh layer and the model disagree on whether a NaN area ratio counts as turned over, so the drawn color can contradict the model's verdict            | apps/site/demos/pinWarpSolverLab/meshLayer.ts:35 (areaColor)                                                                   |     2 |      3 |     0 | low      |
| D5  | panels.tsx drawRect comment cites a source path that no longer exists                                                                                              | apps/site/demos/rotatedResize/panels.tsx:9 (drawRect comment)                                                                  |     3 |      1 |     0 | low      |
| D6  | A scrubber-picked solver step is kept as a raw index, so after a later pin drag the panel shows an arbitrary step instead of the result                            | apps/site/demos/pinWarpSolverLab/meshModel.ts:59 (meshModelOf), apps/site/demos/pinWarpSolverLab/SolverPanel.tsx:84 (onChange) |     3 |      1 |     1 | low      |
| D7  | visualOrder reverses European digits inside a right-to-left piece                                                                                                  | apps/site/demos/shapedVisualOrder.ts:15 (reverseClusters), :44 (visualOrder)                                                   |     4 |      3 |     0 | low      |
| D8  | Score roll draws the lowest and highest pitches half off the canvas                                                                                                | apps/site/demos/score/scoreRoll.ts:44 (scoreRoll)                                                                              |     4 |      1 |     0 | low      |
| D9  | SVG ghost and overlay rects disappear when a resize drags past the fixed corner, since the bounds go negative and are not normalized                               | apps/site/demos/rotatedResize/panels.tsx:58 (GhostRect), :174 (StackedOverlayPanel), :212 (MedianPanel)                        |     6 |      4 |     1 | medium   |
| D10 | A short note's bar in scoreRoll gets a negative width at narrow canvas sizes                                                                                       | apps/site/demos/score/scoreRoll.ts:46 (scoreRoll)                                                                              |     8 |      2 |     0 | low      |
| D11 | bakeGraphPoses clears every pose override on the scene, not only the ones the simulation set                                                                       | apps/site/demos/forceGraph/overrides.ts:44 (bakeGraphPoses)                                                                    |    11 |      1 |     0 | low      |
| D12 | visualOrder re-implements the shaper's right-to-left cluster reversal instead of sharing the shaper's implementation                                               | apps/site/demos/shapedVisualOrder.ts:15 (reverseClusters)                                                                      |    12 |      1 |     0 | low      |
| D13 | Path-edit lab Reset neither reopens the path nor clears its anchor selection, though the doc promises it does                                                      | apps/site/demos/pathEditLabScene.ts:50 (usePathEditTrial)                                                                      |    15 |      2 |     0 | medium   |
| D14 | OpeningSteps does not rerun on Reset, so the anchor labs lose their opening selection after a Reset                                                                | apps/site/demos/pathLab/pathLab.tsx:16 (OpeningSteps)                                                                          |    15 |      1 |     0 | low      |
| D15 | Graph sync publishes partially updated poses on the first simulation tick                                                                                          | apps/site/demos/forceGraph/overrides.ts:23 (syncGraphPoses)                                                                    |    25 |      0 |     1 | medium   |
| D16 | Turning Mesh Off leaves the turned-over triangle markers drawn on the canvas                                                                                       | apps/site/demos/pinWarpSolverLab/meshLayer.ts:159 (createMeshLayers)                                                           |    25 |      0 |     4 | low      |
| D17 | The solver panel can cover the pins on a narrow canvas                                                                                                             | apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css:23 (.panel)                                                       |    25 |      0 |     2 | medium   |
| D18 | A rotated resize committed at zero width cannot be reopened by dragging                                                                                            | apps/site/demos/rotatedResize/math.ts:105 (runResize)                                                                          |    25 |      0 |     1 | low      |
| D19 | The median panel's size claim no longer holds after consecutive resizes                                                                                            | apps/site/demos/rotatedResize/panels.tsx:220 (MedianPanel)                                                                     |    25 |      0 |     4 | low      |
| D20 | Bars for adjacent semitones merge in the score roll                                                                                                                | apps/site/demos/score/scoreRoll.ts:46 (scoreRoll)                                                                              |    25 |      0 |     2 | medium   |
| D21 | The solver panel labels a fallback result as another untangling round                                                                                              | apps/site/demos/pinWarpSolverLab/SolverPanel.tsx:83 (SolverPanel)                                                              |    25 |      0 |     1 | low      |
| D22 | Reset reopens anchor editing but leaves the path deselected                                                                                                        | apps/site/demos/pathEditLabScene.ts:50 (usePathEditTrial)                                                                      |    26 |      0 |     2 | medium   |
| D23 | Scrubbing to the last untangling attempt loses its identity after a solver fallback, so the picked step no longer refers to that attempt                           | apps/site/demos/pinWarpSolverLab/meshModel.ts:65 (meshModelOf)                                                                 |    28 |      0 |     1 | low      |
