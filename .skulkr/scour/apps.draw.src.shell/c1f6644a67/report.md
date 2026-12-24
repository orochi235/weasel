# apps.draw.src.shell: saturation

Repeated blind reviews of the area `apps.draw.src.shell` (11 files, 993 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.30. `skulkr scour report apps.draw.src.shell` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.22 |        – |     2.3 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.44 |        – |     1.2 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.23 |        – |     0.9 |
|   4 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.52 |    $2.41 |     1.4 |
|   5 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.46 |    $2.86 |     1.4 |
|   6 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.21 |    $3.07 |     0.1 |
|   7 | codex  |        1 |   1 |        2 |   2 |   0 |        2.9 |    0.9 |    75.0% | $0.22 |    $1.64 |     0.1 |
|   8 | codex  |        5 |   5 |        7 |   7 |   0 |       25.4 |   18.4 |    95.5% | $0.43 |    $0.53 |     1.8 |
|   9 | codex  |        4 |   1 |        8 |   5 |   3 |       11.7 |    3.7 |    39.5% | $0.29 |    $0.50 |     1.0 |
|  10 | codex  |        5 |   2 |       10 |   7 |   0 |       28.9 |   18.9 |    42.2% | $0.40 |    $0.44 |     1.5 |
|  11 | codex  |        3 |   0 |       10 |   6 |   1 |       16.8 |    6.8 |    30.6% | $0.34 |    $0.47 |     1.2 |
|  12 | codex  |        4 |   1 |       11 |   7 |   1 |       20.6 |    9.6 |    29.7% | $0.36 |    $0.46 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        9 |       13.0 |    4.0 |    21.6% |       – |
| all sources    | Chao2     |        13 |       11 |       12.0 |   10.0 |    47.6% |       – |
| claude × codex | Chapman   |         – |       11 |       21.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                            | where                                                              | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Re-showing the loupe leaves its color readout empty and Copy disabled while the lens reads a color                                                                | apps/draw/src/LoupeProvider.tsx:96 (LoupeProvider, setVisible)     |     4 |      1 |     0 | medium   |
| D2  | Layers panel's synthetic `__background__` row id can collide with a real scene node id, so selecting that node shows document properties and clears the selection | apps/draw/src/LayersPanel.tsx:19, :91 (LayersPanel)                |     7 |      0 |     1 | –        |
| D3  | Selecting Background leaves a measurement picked                                                                                                                  | apps/draw/src/LayersPanel.tsx:102 (LayersContent.onSelect)         |     8 |      0 |     5 | medium   |
| D4  | A measurement row opens selection commands for unrelated artwork                                                                                                  | apps/draw/src/LayersPanel.tsx:115 (LayersContent.onRowContextMenu) |     8 |      0 |     5 | medium   |
| D5  | Canceling a swatch edit leaves the selection's paint action open                                                                                                  | apps/draw/src/ActiveSwatches.tsx:36 (ActiveSwatches)               |     8 |      0 |     4 | medium   |
| D6  | With Selection story cannot exercise Copy or Cut                                                                                                                  | apps/draw/src/CommandBar.stories.tsx:24 (Actions)                  |     8 |      0 |     1 | low      |
| D7  | The command bar's compound slot never renders                                                                                                                     | apps/draw/src/CommandBar.tsx:42 (CommandBar)                       |     8 |      0 |     1 | low      |
| D8  | Single-page exports stay disabled in the CommandBar story after creating a page                                                                                   | apps/draw/src/CommandBar.stories.tsx:56 (Actions)                  |     9 |      0 |     1 | low      |
| D9  | File commands share a mutable document across CommandBar stories                                                                                                  | apps/draw/src/CommandBar.stories.tsx:63 (Actions)                  |    10 |      0 |     2 | low      |
| D10 | Simplify and Fillet open empty popovers in the CommandBar stories                                                                                                 | apps/draw/src/CommandBar.stories.tsx:68 (withActions)              |    10 |      0 |     1 | low      |
| D11 | Command bar stories cannot open surface context menus                                                                                                             | apps/draw/src/CommandBar.stories.tsx:67 (withActions)              |    12 |      0 |     1 | low      |
