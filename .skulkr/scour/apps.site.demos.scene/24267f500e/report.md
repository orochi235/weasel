# apps.site.demos.scene: saturation

Repeated blind reviews of the area `apps.site.demos.scene` (5 files, 861 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.28. `skulkr scour report apps.site.demos.scene` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        0 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.00 |    $0.14 |     0.0 |
|   4 | codex  |        5 |   5 |        7 |   7 |   0 |       22.8 |   15.8 |    90.0% | $0.28 |    $0.08 |     1.0 |
|   5 | codex  |        4 |   2 |        9 |   7 |   2 |       18.8 |    9.8 |    55.7% | $0.35 |    $0.10 |     1.2 |
|   6 | codex  |        7 |   2 |       11 |   6 |   3 |       16.0 |    5.0 |    27.8% | $0.34 |    $0.11 |     1.2 |
|   7 | codex  |        5 |   1 |       12 |   6 |   3 |       17.1 |    5.1 |    22.4% | $0.33 |    $0.13 |     1.2 |
|   8 | codex  |        6 |   0 |       12 |   6 |   0 |       25.1 |   13.1 |    19.6% | $0.36 |    $0.16 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       14.8 |    4.8 |    12.7% |       – |
| all sources | Chao2     |         9 |       12 |        8.0 |   13.3 |    19.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                              | where                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | Box move action has no end callback, so a release point differing from the last move sample leaves the box short of where it was released                                                           | apps/site/demos/RoutingDemo.tsx:147 (box move action)   |     1 |     1 | low      |
| D2  | Pointer session opened by the Routing demo has no kept cancel handle or unmount cleanup, so a mid-press unmount without pointer capture leaves listeners processing input against the detached demo | apps/site/demos/RoutingDemo.tsx:315                     |     2 |     1 | –        |
| D3  | Click routing and click actions use different targets, so the routed click and the action it runs can disagree on what was clicked                                                                  | apps/site/demos/RoutingDemo.tsx:72 (makeActions)        |     4 |     5 | medium   |
| D4  | A second touch can leave the first pointer session running after unmount                                                                                                                            | apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)     |     4 |     5 | medium   |
| D5  | Hand panning applies client pixels as SVG units                                                                                                                                                     | apps/site/demos/RoutingDemo.tsx:269 (context)           |     4 |     1 | low      |
| D6  | Reset does not reopen the scribble for Sand                                                                                                                                                         | apps/site/demos/SandLabDemo.tsx:81 (BrushTrial)         |     4 |     4 | medium   |
| D7  | The scale comparison overflows a narrow demo pane                                                                                                                                                   | apps/site/demos/ScaleDemo.module.css:5 (.demo)          |     4 |     3 | medium   |
| D8  | Canceling a move leaves the selection changed instead of restoring the selection from before the press                                                                                              | apps/site/demos/RoutingDemo.tsx:160 (makeActions, move) |     5 |     3 | low      |
| D9  | A release beyond the drag threshold, with no earlier move sample past it, can be routed as a click                                                                                                  | apps/site/demos/RoutingDemo.tsx:341 (onPointerDown)     |     5 |     3 | medium   |
| D10 | A straight marquee can select boxes even though it encloses no area                                                                                                                                 | apps/site/demos/RoutingDemo.tsx:190 (makeActions)       |     6 |     1 | low      |
| D11 | The rulers switch away from the units the demo advertises                                                                                                                                           | apps/site/demos/RulersDemo.tsx:14 (RulersDemo)          |     6 |     1 | low      |
| D12 | A recovered release can generate a click at an unrelated point                                                                                                                                      | apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)     |     7 |     1 | low      |
