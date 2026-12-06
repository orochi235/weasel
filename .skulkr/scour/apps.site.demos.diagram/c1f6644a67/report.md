# apps.site.demos.part1_2: saturation

Repeated blind reviews of the area `apps.site.demos.part1_2` (27 files, 2163 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.87). The next defect should cost about $2.86. `skulkr scour report apps.site.demos.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.45 |    $0.72 |     2.9 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.90 |    $0.59 |     2.7 |
|   3 | claude |        1 |   0 |        4 |   2 |   2 |        4.7 |    0.7 |    16.7% | $0.91 |    $0.82 |     2.7 |
|   4 | claude |        2 |   0 |        4 |   1 |   2 |        4.2 |    0.2 |     5.4% | $1.11 |    $1.09 |     2.8 |
|   5 | claude |        1 |   1 |        5 |   2 |   2 |        5.8 |    0.8 |    14.8% | $1.11 |    $1.10 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         5 |        5 |        5.8 |    0.8 |    14.8% |       – |
| all sources | Chao2     |         6 |        6 |        7.9 |    1.9 |    23.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                       | where                                                                                               | first | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Debug snapshot mixes frames: the camera is captured at click time, but the live debug arrays and the scene are read after the renderer's async warm-up, so the image shows new geometry under the old camera | apps/site/demos/DebugOverlayDemo.tsx:78                                                             |     – |      0 | low      |
| D2  | Under ?frozenTime the Plasma and Ripple panels never repaint on pointer moves or presses, because the layer subscribes only to clock.onFrame                                                                 | apps/site/demos/CustomShaderDemo.tsx:98 (Panel, layer subscribe: clock.onFrame)                     |     1 |      2 | low      |
| D3  | Clicking the already-selected sort order deselects it and jumps to index, so shuffle can never be reshuffled                                                                                                 | apps/site/demos/D3SortableDemo.tsx:117 (D3SortableDemoInner, SegmentedBar allowDeselect + onChange) |     1 |      2 | low      |
| D4  | At its right end the "Time in pass" slider seeks into the next pass, and each further input there adds another pass                                                                                          | apps/site/demos/ClockDemo.tsx:56 (ClockDemo, Slider onInput)                                        |     2 |      3 | medium   |
| D5  | After one failed texture load the Ripple panel stays blank for good, even after a remount                                                                                                                    | apps/site/demos/CustomShaderDemo.tsx:59 (useWeaselMarkTexture)                                      |     2 |      1 | low      |
| D6  | The Ripple panel stays blank if the mark image finishes loading between render and effect, because the load is missed                                                                                        | apps/site/demos/CustomShaderDemo.tsx:60 (useWeaselMarkTexture)                                      |     5 |      1 | low      |
