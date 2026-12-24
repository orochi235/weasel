# apps.site.demos_17: saturation

Repeated blind reviews of the area `apps.site.demos_17` (14 files, 1339 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.26. `skulkr scour report apps.site.demos_17` rewrites this file from the ledger.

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
|   6 | codex  |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    41.7% | $0.14 |    $1.17 |     0.1 |
|   7 | codex  |        1 |   1 |        4 |   3 |   1 |        5.3 |    1.3 |    54.0% | $0.14 |    $0.91 |     0.2 |
|   8 | codex  |        0 |   0 |        4 |   3 |   1 |        5.3 |    1.3 |    54.8% | $0.00 |    $0.91 |     0.0 |
|   9 | codex  |        5 |   4 |        8 |   7 |   1 |       17.3 |    9.3 |    75.1% | $0.28 |    $0.49 |     0.9 |
|  10 | codex  |        4 |   1 |        9 |   5 |   4 |       11.8 |    2.8 |    32.7% | $0.28 |    $0.47 |     0.9 |
|  11 | codex  |        5 |   1 |       10 |   5 |   2 |       15.7 |    5.7 |    25.7% | $0.29 |    $0.45 |     0.9 |
|  12 | codex  |        5 |   1 |       11 |   5 |   3 |       14.8 |    3.8 |    19.6% | $0.32 |    $0.44 |     1.1 |
|  13 | codex  |        4 |   1 |       12 |   5 |   3 |       15.8 |    3.8 |    16.8% | $0.36 |    $0.43 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        8 |        8.8 |    0.8 |     6.1% |       – |
| all sources    | Chao2     |        14 |       12 |       13.0 |   27.0 |    69.2% |       – |
| claude × codex | Chapman   |         – |       12 |       39.0 |   27.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                      | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | TweenLabDemo seeds its tween from the schema defaults, not the trial's config                                                                              | apps/site/demos/TweenLabDemo.tsx:64 (createLabScene)                       |     1 |      2 |     0 | medium   |
| D2  | TrialClockDemo keeps its own play direction beside labkit's transport, so the two disagree and the demo drops the transport's speed                        | apps/site/demos/TrialClockDemo.tsx:17 (Controls)                           |     2 |      1 |     0 | medium   |
| D3  | ToolReflectionDemo's conflicts panel passes the whole tool registry to findConflicts, which its own doc says over-reports conflicts                        | apps/site/demos/ToolReflectionDemo.tsx:33 (ToolReflectionDemoInner)        |     5 |      1 |     0 | medium   |
| D4  | A mid-run click starts its animation from the previous target colors, not the ones on screen, and stacks a second animation on the stroke beside the first | apps/site/demos/VertexColorAnimationDemo.tsx:67                            |     6 |      0 |     2 | low      |
| D5  | OKLCh checkbox only applies to Cycle; Tween and Stagger ignore the selected interpolation space                                                            | apps/site/demos/VertexColorAnimationDemo.tsx:89                            |     7 |      0 |     1 | –        |
| D6  | Frame export demo says "saved" even when blocked or declined downloads leave frames missing                                                                | apps/site/demos/TimelineFramesDemo.tsx:77–79                               |     – |      0 |     0 | low      |
| D7  | Route reflection requires desktop-width space even on narrow screens                                                                                       | apps/site/demos/ToolReflectionDemo.module.css:10 (.grid)                   |     9 |      0 |     4 | medium   |
| D8  | Secondary mouse presses change the active produce option                                                                                                   | apps/site/demos/UiInputDemo.tsx:61 (UiInputDemo)                           |     9 |      0 |     2 | low      |
| D9  | The measurement demo exceeds narrow content widths                                                                                                         | apps/site/demos/UiLogicDemo.module.css:5 (.demo)                           |     9 |      0 |     4 | medium   |
| D10 | Pause cycle resets the wave to its original colors                                                                                                         | apps/site/demos/VertexColorAnimationDemo.tsx:96 (VertexColorAnimationDemo) |     9 |      0 |     5 | medium   |
| D11 | Modified navigation keys are consumed as list navigation                                                                                                   | apps/site/demos/UiInputDemo.tsx:26 (onKeyDown)                             |    10 |      0 |     3 | low      |
| D12 | The max-width slider does not constrain the DOM comparison button                                                                                          | apps/site/demos/UiLogicDemo.tsx:87 (UiLogicDemo)                           |    11 |      0 |     1 | medium   |
| D13 | Clearing the label leaves a phantom label and gap in the button measurement                                                                                | apps/site/demos/UiLogicDemo.tsx:56 (UiLogicDemo)                           |    12 |      0 |     2 | medium   |
| D14 | The route table omits action-owned bindings that the conflict scan considers                                                                               | apps/site/demos/ToolReflectionDemo.tsx:40 (ToolReflectionDemoInner)        |    13 |      0 |     1 | low      |
