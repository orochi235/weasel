# apps.draw.src_2: saturation

Repeated blind reviews of the area `apps.draw.src_2` (10 files, 930 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.29. `skulkr scour report apps.draw.src_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.02 |    $1.02 |     1.6 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $1.12 |    $1.07 |     1.9 |
|   3 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.43 |    $1.29 |     0.8 |
|   4 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.52 |    $1.55 |     1.0 |
|   5 | claude |        2 |   1 |        3 |   1 |   1 |        3.0 |    0.0 |    11.1% | $0.61 |    $1.23 |     1.3 |
|   6 | codex  |        0 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    11.9% | $0.21 |    $1.30 |     0.1 |
|   7 | codex  |        1 |   1 |        4 |   2 |   1 |        4.4 |    0.4 |    24.5% | $0.22 |    $1.03 |     0.2 |
|   8 | codex  |        3 |   3 |        7 |   5 |   1 |       11.4 |    4.4 |    47.3% | $0.33 |    $0.64 |     1.3 |
|   9 | codex  |        3 |   1 |        8 |   4 |   3 |       10.4 |    2.4 |    25.9% | $0.30 |    $0.60 |     1.0 |
|  10 | codex  |        3 |   1 |        9 |   5 |   1 |       13.5 |    4.5 |    29.9% | $0.27 |    $0.56 |     0.9 |
|  11 | codex  |        3 |   0 |        9 |   4 |   2 |       12.6 |    3.6 |    19.1% | $0.29 |    $0.59 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        5 |        5.4 |    0.4 |    12.5% |       – |
| all sources    | Chao2     |        12 |       10 |       11.0 |   17.0 |    63.0% |       – |
| claude × codex | Chapman   |         – |        9 |       27.0 |   18.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                          | where                                                                       | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Pathfinder mints replacement pieces with the source parent but not the source layer, so they land on the default layer, breaking paint order and possibly having the insert refused under a higher-layer parent | apps/draw/src/booleansAdapter.ts:65                                         |     – |      0 |     0 | medium   |
| D2  | Release compound path's key binding never fires on keyboard layouts where `\|` is not typed as Shift+key                                                                                                        | apps/draw/src/appCommands/actions.tsx:135 (releaseCompoundAction)           |     1 |      3 |     0 | low      |
| D3  | Pathfinder reads an inheriting path's paint as none because pathPaintAt resolves 'inherit' with no inherited paint                                                                                              | apps/draw/src/booleansAdapter.ts:35 (pathPaintAt)                           |     2 |      2 |     0 | medium   |
| D4  | A boolean result drops its source path's shadow and path effect                                                                                                                                                 | apps/draw/src/booleansAdapter.ts:56-63 (drawBooleansAdapter.createPathNode) |     5 |      1 |     0 | low      |
| D5  | Non-shrinking sidebars can squeeze the middle stage to zero width in a narrow window, so the canvas never mounts and the drawing surface disappears                                                             | apps/draw/src/app.css:72, :94, :112; apps/draw/src/Workspace.tsx:182        |     7 |      0 |     1 | –        |
| D6  | The eyedropper samples art at full opacity while the workspace displays it dimmed, so the picked color differs from the one on screen                                                                           | apps/draw/src/Workspace.tsx:210 (Workspace)                                 |     8 |      0 |     1 | medium   |
| D7  | Tabbing to the canvas gives no visible focus indication                                                                                                                                                         | apps/draw/src/app.css:154 (canvas focus rules)                              |     8 |      0 |     4 | medium   |
| D8  | Narrow windows clip the right sidebar                                                                                                                                                                           | apps/draw/src/app.css:119 (.wd-stage)                                       |     8 |      0 |     4 | medium   |
| D9  | A queued filename save can restore retired background metadata                                                                                                                                                  | apps/draw/src/docPersistence.ts:60 (docEntry)                               |     9 |      0 |     1 | medium   |
| D10 | Mode tint covers other visible document pages                                                                                                                                                                   | apps/draw/src/Workspace.tsx:103 (Workspace)                                 |    10 |      0 |     2 | medium   |
