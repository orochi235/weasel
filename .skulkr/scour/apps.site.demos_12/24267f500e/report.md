# apps.site.demos_12: saturation

Repeated blind reviews of the area `apps.site.demos_12` (12 files, 926 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report apps.site.demos_12` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.28 |     0.1 |
|   3 | codex  |        0 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.28 |     0.0 |
|   4 | codex  |        7 |   7 |        8 |   7 |   1 |       15.9 |    7.9 |    71.0% | $0.41 |    $0.09 |     1.8 |
|   5 | codex  |        5 |   2 |       10 |   6 |   4 |       13.6 |    3.6 |    32.1% | $0.34 |    $0.10 |     1.4 |
|   6 | codex  |        5 |   0 |       10 |   4 |   3 |       12.2 |    2.2 |    16.2% | $0.43 |    $0.15 |     1.7 |
|   7 | codex  |        6 |   2 |       12 |   5 |   4 |       14.7 |    2.7 |    15.8% | $0.34 |    $0.15 |     1.4 |
|   8 | codex  |        6 |   2 |       14 |   5 |   6 |       15.8 |    1.8 |    12.0% | $0.33 |    $0.15 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       15.0 |    2.0 |    11.5% |       – |
| all sources | Chao2     |         9 |       14 |        8.0 |    2.2 |    12.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                  | where                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Play ignores a rejected audio unlock: the demo stays labeled stopped, shows no error, and leaves an unhandled rejection | apps/site/demos/ScoreDemo.tsx:83                                   |     1 |     2 | low      |
| D2  | The score roll uses the wrong chord after a cue change                                                                  | apps/site/demos/ScoreDemo.tsx:119 (ScoreDemo)                      |     4 |     4 | medium   |
| D3  | The score display advances before the corresponding bar sounds                                                          | apps/site/demos/ScoreDemo.tsx:81 (ScoreDemo)                       |     4 |     5 | low      |
| D4  | Returning focus to the game silently overrides an explicit pause                                                        | apps/site/demos/SceneScrollerDemo.tsx:271 (SceneScrollerDemoInner) |     4 |     5 | medium   |
| D5  | Starting from the toolbar runs the game without giving it keyboard input                                                | apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner) |     4 |     1 | medium   |
| D6  | The scrolling grid cannot wheel-pan outside its container                                                               | apps/site/demos/ScrollingGridDemo.tsx:43 (ScrollingGridDemo)       |     4 |     2 | low      |
| D7  | The property panel gives Windows and Linux users the wrong multiselect shortcut                                         | apps/site/demos/SelectionPanelDemo.tsx:42 (SelectionPanelDemo)     |     4 |     2 | low      |
| D8  | The selection convention control hides the supported Ctrl shortcut                                                      | apps/site/demos/SelectDemo.tsx:18 (CONVENTIONS)                    |     4 |     2 | low      |
| D9  | A second play press cannot cancel a pending audio start                                                                 | apps/site/demos/ScoreDemo.tsx:72 (toggle)                          |     5 |     2 | low      |
| D10 | The side-scroller advertises a start action after the game ends                                                         | apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner) |     5 |     2 | low      |
| D11 | The platformer's frame-time readout hides stalls beyond 100 ms                                                          | apps/site/demos/SceneScrollerDemo.tsx:142 (SceneScrollerDemoInner) |     7 |     1 | low      |
| D12 | The platformer advertises a movement key it never handles                                                               | apps/site/demos/SceneScrollerDemo.tsx:328 (SceneScrollerDemoInner) |     7 |     1 | low      |
| D13 | The pause button leaves the ending animation running                                                                    | apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner) |     8 |     1 | low      |
| D14 | A single swarm spawns pairs of walkers on identical trajectories                                                        | apps/site/demos/SceneScrollerDemo.tsx:254 (swarm)                  |     8 |     1 | low      |
