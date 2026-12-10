# apps.site.demos_17: saturation

Repeated blind reviews of the area `apps.site.demos_17` (15 files, 1339 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.00. `skulkr scour report apps.site.demos_17` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.61 |    $0.61 |     1.0 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.65 |    $0.63 |     1.5 |
|   3 | claude |        0 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.86 |    $1.06 |     1.6 |
|   4 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    20.0% | $0.70 |    $1.41 |     1.4 |
|   5 | claude |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    40.0% | $0.55 |    $1.12 |     1.2 |
|   6 | codex  |        1 |   1 |        4 |   3 |   1 |        5.3 |    1.3 |    52.9% | $0.14 |    $0.88 |     0.1 |
|   7 | codex  |        1 |   1 |        5 |   4 |   1 |        7.6 |    2.6 |    61.5% | $0.14 |    $0.73 |     0.2 |
|   8 | codex  |        0 |   0 |        5 |   4 |   1 |        7.6 |    2.6 |    62.2% | $0.00 |    $0.73 |     0.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        2 |        2.8 |    0.8 |    60.0% |       – |
| claude         | Chao2     |         5 |        3 |        3.4 |    0.4 |    40.0% |       – |
| all sources    | Chao2     |         9 |        5 |        8.0 |    6.0 |    62.7% |       – |
| claude × codex | Chapman   |         – |        5 |       11.0 |    6.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                               | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | TweenLabDemo seeds its tween from the schema defaults, not the trial's config                                                                              | apps/site/demos/TweenLabDemo.tsx:64 (createLabScene)                |     1 |      2 |     0 | medium   |
| D2  | TrialClockDemo keeps its own play direction beside labkit's transport, so the two disagree and the demo drops the transport's speed                        | apps/site/demos/TrialClockDemo.tsx:17 (Controls)                    |     2 |      1 |     0 | medium   |
| D3  | ToolReflectionDemo's conflicts panel passes the whole tool registry to findConflicts, which its own doc says over-reports conflicts                        | apps/site/demos/ToolReflectionDemo.tsx:33 (ToolReflectionDemoInner) |     5 |      1 |     0 | medium   |
| D4  | A mid-run click starts its animation from the previous target colors, not the ones on screen, and stacks a second animation on the stroke beside the first | apps/site/demos/VertexColorAnimationDemo.tsx:67                     |     6 |      0 |     1 | low      |
| D5  | OKLCh checkbox only applies to Cycle; Tween and Stagger ignore the selected interpolation space                                                            | apps/site/demos/VertexColorAnimationDemo.tsx:89                     |     7 |      0 |     1 | –        |
