# apps.site.demos_10: saturation

Repeated blind reviews of the area `apps.site.demos_10` (6 files, 828 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.28. `skulkr scour report apps.site.demos_10` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.28 |     0.2 |
|   3 | codex  |        0 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.28 |     0.0 |
|   4 | codex  |        4 |   4 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $0.38 |    $0.13 |     1.5 |
|   5 | codex  |        6 |   4 |        9 |   6 |   3 |       13.8 |    4.8 |    40.0% | $0.36 |    $0.11 |     1.5 |
|   6 | codex  |        3 |   0 |        9 |   5 |   2 |       14.2 |    5.2 |    28.7% | $0.29 |    $0.15 |     1.0 |
|   7 | codex  |        7 |   3 |       12 |   7 |   2 |       22.5 |   10.5 |    29.1% | $0.37 |    $0.14 |     1.6 |
|   8 | codex  |        3 |   0 |       12 |   5 |   4 |       14.7 |    2.7 |    16.3% | $0.38 |    $0.17 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       14.3 |    3.3 |    16.7% |       – |
| all sources | Chao2     |         9 |       12 |        8.0 |    2.8 |    16.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Secondary press on a resize handle opens drag preview ghosts that no pointer session ever cleans up | apps/site/demos/RotatedResizeMathDemo.tsx:176                     |     1 |     2 | low      |
| D2  | Restarting the track briefly shows the previous run's blend                                         | apps/site/demos/RigDemo.tsx:262 (RigDemo)                         |     4 |     3 | low      |
| D3  | Dropping a resize can discard the pointer's final displacement                                      | apps/site/demos/RotatedResizeMathDemo.tsx:113 (handleEnd)         |     4 |     5 | medium   |
| D4  | Cancelling a resize changes which corner the idle ledger reports                                    | apps/site/demos/RotatedResizeMathDemo.tsx:186 (handlePointerDown) |     4 |     4 | low      |
| D5  | Drag previews can paint across neighboring comparison panels                                        | apps/site/demos/RotatedResizeMathDemo.css:2 (.rrmd-ghost)         |     4 |     1 | low      |
| D6  | The rotated resize can strand visible handles outside its pressable area                            | apps/site/demos/RotatedResizeMathDemo.tsx:144 (handlePointerDown) |     5 |     2 | medium   |
| D7  | The median panel stops recovering the correct size on successive drags                              | apps/site/demos/RotatedResizeMathDemo.tsx:93 (handleMove)         |     5 |     1 | low      |
| D8  | Bend rotates any root joint added after the first root                                              | apps/site/demos/RigToolsDemo.tsx:70 (RigTools)                    |     5 |     2 | medium   |
| D9  | Read-only resize comparison panels block touch scrolling                                            | apps/site/demos/RotatedResizeMathDemo.css:1 (.rrmd-panel)         |     5 |     1 | low      |
| D10 | The handle hit region can select a different visible corner than the one pressed                    | apps/site/demos/RotatedResizeMathDemo.tsx:159 (handlePointerDown) |     7 |     2 | medium   |
| D11 | Three fixed panel columns push the comparison off narrow screens                                    | apps/site/demos/RotatedResizeMathDemo.css:12 (.rrmd-grid)         |     7 |     1 | medium   |
| D12 | Routing controls keep a 620px layout when the pane is narrower                                      | apps/site/demos/RoutingDemo.module.css:5 (.demo)                  |     7 |     1 | low      |
