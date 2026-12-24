# apps.site.demos_13: saturation

Repeated blind reviews of the area `apps.site.demos_13` (12 files, 944 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.40. `skulkr scour report apps.site.demos_13` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        0 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.00 |    $0.14 |     0.0 |
|   4 | codex  |        5 |   5 |        7 |   7 |   0 |       22.8 |   15.8 |    90.0% | $0.50 |    $0.11 |     2.2 |
|   5 | codex  |        3 |   1 |        8 |   6 |   2 |       15.2 |    7.2 |    51.4% | $0.43 |    $0.15 |     1.7 |
|   6 | codex  |        4 |   1 |        9 |   6 |   1 |       15.3 |    6.3 |    40.2% | $0.37 |    $0.17 |     1.3 |
|   7 | codex  |        4 |   0 |        9 |   5 |   1 |       13.3 |    4.3 |    26.0% | $0.38 |    $0.22 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |        8.1 |    1.1 |    15.3% |       – |
| all sources | Chao2     |         8 |        9 |        7.0 |    4.4 |    26.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                            | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Eraser tests dots against individual pointer samples only, so dots between widely spaced samples survive an erase stroke             | apps/site/demos/SharedBrushSizeDemo.tsx:74                       |     1 |     1 | low      |
| D2  | Changing skin falloff during playback rebinds the rig and restarts both looping tracks at the straight pose, snapping both arms back | apps/site/demos/SkinDemo.tsx:72 (playback effect)                |     2 |     1 | –        |
| D3  | Both brushes discard the final segment of an established drag                                                                        | apps/site/demos/SharedBrushSizeDemo.tsx:43 (brushTool)           |     4 |     4 | medium   |
| D4  | Reset can reopen the spacing trial with the wrong box selected                                                                       | apps/site/demos/SpacingHintsLabDemo.tsx:57 (SpacingTrial)        |     4 |     4 | medium   |
| D5  | The slide demo does not enable the pan its description calls for                                                                     | apps/site/demos/SlideNavigationDemo.tsx:62 (SlideNavigationDemo) |     4 |     1 | medium   |
| D6  | Resizing the slide stage crops the current slide until another navigation action fits a page                                         | apps/site/demos/SlideNavigationDemo.tsx:54 (SlideNavigationDemo) |     4 |     3 | medium   |
| D7  | The checkout sequence sends a confirmation after a declined card                                                                     | apps/site/demos/SequenceDiagramDemo.tsx:28 (DATA)                |     4 |     1 | low      |
| D8  | Reset can open the seeded Spiro curve with a different node selected                                                                 | apps/site/demos/SpiroLabDemo.tsx:89 (SpiroTrial)                 |     5 |     2 | low      |
| D9  | The small-caps readout labels the fallback as a measured font ratio                                                                  | apps/site/demos/SmallCapsDemo.tsx:58 (SmallCapsDemo)             |     6 |     1 | low      |
