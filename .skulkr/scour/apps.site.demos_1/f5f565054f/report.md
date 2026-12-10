# apps.site.demos_1: saturation

Repeated blind reviews of the area `apps.site.demos_1` (21 files, 2191 lines) at the frozen commit
`f5f565054f`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.60). The next defect should cost about $1.71. `skulkr scour report apps.site.demos_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.46 |        – |     2.6 |
|   2 | claude |        2 |   2 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.49 |    $0.97 |     1.9 |
|   3 | claude |        0 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.58 |    $1.26 |     2.3 |
|   4 | claude |        1 |   1 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $1.01 |    $1.18 |     2.4 |
|   5 | claude |        1 |   0 |        3 |   2 |   1 |        3.4 |    0.4 |    40.0% | $0.67 |    $1.40 |     1.5 |
|   6 | codex  |        1 |   1 |        4 |   3 |   1 |        5.3 |    1.3 |    52.9% | $0.22 |    $1.11 |     0.1 |
|   7 | codex  |        1 |   0 |        4 |   2 |   2 |        4.9 |    0.9 |    25.0% | $0.14 |    $1.14 |     0.1 |
|   8 | codex  |        1 |   1 |        5 |   3 |   1 |        6.3 |    1.3 |    34.2% | $0.14 |    $0.94 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        3 |        3.4 |    0.4 |    40.0% |       – |
| codex          | Chao2     |         3 |        4 |        8.0 |    4.0 |    75.0% |       – |
| all sources    | Chao2     |         8 |        5 |        8.0 |    1.3 |    34.2% |       – |
| claude × codex | Chapman   |         – |        5 |        5.7 |    0.7 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                                   | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Ending the breathing pulse resets the card's effect but never repaints, so the card can stay drawn mid-pulse                                                   | apps/site/demos/AnimationDemo.tsx:139 (AnimationCards, breathing effect cleanup)        |     2 |      1 |     0 | low      |
| D2  | `enable audio` drops a rejected unlock as an unhandled promise rejection                                                                                       | apps/site/demos/AudioDemo.tsx:172 (AudioDemo, enable)                                   |     2 |      1 |     1 | low      |
| D3  | Two mounted AnnotationCaptureDemos share one module-scope paneRef, so one captures the other's pane and unmounting one blanks the other's base                 | apps/site/demos/AnnotationCaptureDemo.tsx:18 (paneRef)                                  |     4 |      2 |     1 | low      |
| D4  | Shrinking the stage below the PiP view's fixed 240x160 viewport pushes the view off the canvas (negative top, nested zoom view at x=162 on a 120px-wide stage) | apps/site/demos/CanvasViewDemo.tsx:114                                                  |     6 |      0 |     1 | low      |
| D5  | The latest capture result is held at module scope, so a capture in one AnnotationCaptureDemo instance shows up in every other instance's capture panel         | apps/site/demos/AnnotationCaptureDemo.tsx:17 (module-level latest capture, read at :57) |     8 |      0 |     1 | –        |
