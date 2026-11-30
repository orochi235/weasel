# apps.site.demos.part1_1: saturation

Repeated blind reviews of the area `apps.site.demos.part1_1` (21 files, 2169 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.3%). The next defect should cost about $2.69. `skulkr scour report apps.site.demos.part1_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.54 |    $0.51 |     3.3 |
|   2 | claude |        2 |   2 |        5 |   5 |   0 |       10.0 |    5.0 |   100.0% | $0.71 |    $0.45 |     1.9 |
|   3 | claude |        1 |   0 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $0.74 |    $0.60 |     2.0 |
|   4 | claude |        4 |   2 |        7 |   4 |   2 |       10.0 |    3.0 |    27.3% | $0.76 |    $0.54 |     1.9 |
|   5 | claude |        2 |   0 |        7 |   4 |   0 |       11.8 |    4.8 |    30.8% | $1.08 |    $0.69 |     2.6 |
|   6 | claude |        3 |   1 |        8 |   4 |   1 |       10.5 |    2.5 |    22.7% | $0.70 |    $0.69 |     2.2 |
|   7 | claude |        3 |   2 |       10 |   6 |   1 |       16.4 |    6.4 |    29.9% | $1.55 |    $0.71 |     4.1 |
|   8 | claude |        1 |   0 |       10 |   5 |   2 |       15.5 |    5.5 |    22.4% | $0.72 |    $0.78 |     1.8 |
|   9 | claude |        1 |   0 |       10 |   4 |   3 |       12.4 |    2.4 |    16.0% | $0.58 |    $0.84 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |         9 |       10 |       12.4 |    2.4 |    16.0% |       – |
| all sources | Chao2     |        10 |       10 |       12.4 |    2.4 |    16.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                                                         | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | "save to JSON" drops the loaded clip's `ranges` and `duration`                                                      | apps/site/demos/ClipDemo.tsx:83 (save)                                                                        |     1 |      3 | medium   |
| D2  | The overview inset cuts off about a third of the randomly placed nodes                                              | apps/site/demos/CanvasViewDemo.tsx:66 (OVERVIEW)                                                              |     1 |      3 | low      |
| D3  | A typed fractional column count draws a short grid and a "6.5 across" caption                                       | apps/site/demos/AutoControlsDemo.tsx:44 (cols), :33 (gridBars)                                                |     1 |      2 | low      |
| D4  | A card removed mid-animation gets its effect entry recreated by the stagger/breathing onTick and it is never pruned | apps/site/demos/AnimationDemo.tsx:162 (AnimationCards, addBatch stagger onTick), also :132 (breathing onTick) |     2 |      2 | low      |
| D5  | A capture resolving after unmount leaks its object URL and appears on the next visit                                | apps/site/demos/AnnotationCaptureDemo.tsx:96 (onCapture → publish), :115 (unmount cleanup)                    |     2 |      5 | low      |
| D6  | ClipDemo's effect forces `loop: true` over the loaded clip's own loop setting, and save then omits `loop`           | apps/site/demos/ClipDemo.tsx:55 (ClipDemo effect)                                                             |     4 |      1 | low      |
| D7  | Bend lab's opening and reset scene ignores the trial's config                                                       | apps/site/demos/BendAlongLabDemo.tsx:50 (createLabScene)                                                      |     4 |      2 | low      |
| D8  | An error message left by a failed load is still shown after a later save succeeds                                   | apps/site/demos/ClipDemo.tsx:84 (save)                                                                        |     6 |      1 | low      |
| D9  | A toClip throw in save escapes the click handler instead of being reported the way load reports errors              | apps/site/demos/ClipDemo.tsx:80 (save)                                                                        |     7 |      1 | low      |
| D10 | base() returns empty markup when the pane is unmounted, so the capture throws instead of exporting the marks        | apps/site/demos/AnnotationCaptureDemo.tsx:110 (targets → base)                                                |     7 |      1 | low      |
