# diagram.outlines: saturation

Repeated blind reviews of the area `diagram.outlines` (12 files, 1074 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: D15 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report diagram.outlines` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        2 |   0 |        2 |   0 |   2 |        2.0 |    0.0 |     0.0% | $1.05 |    $0.61 |     2.3 |
|   3 | claude |        2 |   1 |        3 |   1 |   1 |        3.0 |    0.0 |     8.3% | $0.97 |    $0.73 |     2.9 |
|   4 | claude |        1 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |     8.6% | $0.74 |    $0.98 |     2.4 |
|   5 | claude |        2 |   0 |        3 |   0 |   2 |        3.0 |    0.0 |     0.0% | $0.78 |    $1.23 |     2.5 |
|   6 | codex  |        1 |   0 |        3 |   0 |   1 |        3.0 |    0.0 |     0.0% | $0.13 |    $1.28 |     0.1 |
|   7 | codex  |        7 |   8 |       11 |   8 |   1 |       23.0 |   12.0 |    40.4% | $0.22 |    $0.37 |     1.4 |
|   8 | codex  |       10 |   3 |       14 |   7 |   5 |       18.3 |    4.3 |    20.8% | $0.43 |    $0.32 |     3.0 |
|   9 | codex  |        5 |   5 |       19 |  12 |   5 |       31.8 |   12.8 |    32.9% | $0.39 |    $0.26 |     1.8 |
|  10 | codex  |        3 |   1 |       20 |  11 |   7 |       27.8 |    7.8 |    26.8% | $0.33 |    $0.26 |     1.2 |
|  11 | codex  |        4 |   1 |       21 |  11 |   6 |       30.2 |    9.2 |    24.8% | $0.32 |    $0.26 |     1.3 |
|  12 | codex  |        4 |   2 |       23 |  12 |   7 |       32.4 |    9.4 |    24.7% | $0.36 |    $0.26 |     1.4 |
|  13 | codex  |        4 |   1 |       24 |  13 |   6 |       37.0 |   13.0 |    25.1% | $0.31 |    $0.26 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       10 |       16.0 |    6.0 |    27.7% |       – |
| all sources    | Chao2     |        13 |       24 |       13.0 |   13.0 |    25.1% |       – |
| codex × claude | Chapman   |         – |       24 |       31.0 |    7.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                        | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A move followed by close (e.g. `M0 0 Z`) passes empty-outline validation and returns an outline that draws nothing instead of throwing              | packages/diagram/src/outlines/fromD.ts:13 (outlineFromD)                     |     1 |     4 |      1 | low      |
| D2  | The component outline's content box reserves only width/4 on the right, so content can overlap the full-size UML icon in narrow components          | packages/diagram/src/outlines/modeling.ts:33 (component outline)             |     1 |     2 |      4 | medium   |
| D3  | The event-based gateway draws a single ring around its pentagon, which is BPMN's instantiating variant rather than the standard event-based gateway | packages/diagram/src/outlines/bpmn.ts:66 (eventGateway)                      |     3 |     0 |      2 | low      |
| D4  | Narrow UML components leave no usable width for their labels.                                                                                       | packages/diagram/src/outlines/modeling.ts:34 (component.content)             |     7 |     1 |      0 | medium   |
| D5  | The subprocess marker extends outside the node when the node is resized to a short height.                                                          | packages/diagram/src/outlines/bpmn.ts:80 (subprocess.detail)                 |     7 |     2 |      0 | low      |
| D6  | Invalid punctuation in SVG path commands is silently skipped.                                                                                       | packages/diagram/src/outlines/fromD.ts:9 (parseUnitD)                        |     7 |     2 |      0 | medium   |
| D7  | Mutating the input content bounds changes an already-created outline.                                                                               | packages/diagram/src/outlines/fromD.ts:39 (outlineFromD)                     |     7 |     2 |      0 | medium   |
| D8  | A square stadium leaves no usable width for its label.                                                                                              | packages/diagram/src/outlines/flowchart.ts:99 (stadium.content)              |     7 |     2 |      0 | medium   |
| D9  | The start state allocates row space outside its painted silhouette.                                                                                 | packages/diagram/src/outlines/states.ts:31 (start)                           |     7 |     1 |      0 | low      |
| D10 | The end state allocates row space outside its painted silhouette.                                                                                   | packages/diagram/src/outlines/states.ts:36 (end)                             |     7 |     1 |      0 | low      |
| D11 | The state bar allocates row space outside its painted silhouette.                                                                                   | packages/diagram/src/outlines/states.ts:51 (bar)                             |     7 |     1 |      0 | low      |
| D12 | Growing a round rectangle, octagon, or cube can reduce the space available for its rows.                                                            | packages/diagram/src/outlines/figures.ts:44 (roundRectOutline.boxForContent) |     8 |     1 |      0 | medium   |
| D13 | A labeled figure can place its side ports outside its painted silhouette.                                                                           | packages/diagram/src/outlines/figures.ts:148 (figureOver)                    |     8 |     1 |      0 | medium   |
| D14 | Disposing one painter can stop outline updates for other painters.                                                                                  | packages/diagram/src/outlines/table.ts:36 (onOutlinesChange)                 |     8 |     1 |      0 | medium   |
| D15 | Stadium content width drops abruptly when the box becomes square                                                                                    | packages/diagram/src/outlines/flowchart.ts:107 (stadium.content)             |     9 |     5 |      0 | medium   |
| D16 | An authored tall state bar places its label below the node after fitting                                                                            | packages/diagram/src/outlines/states.ts:54 (bar.boxForContent)               |     9 |     2 |      0 | medium   |
| D17 | The folder tab loses its top edge at ordinary narrow dimensions                                                                                     | packages/diagram/src/outlines/storage.ts:95 (tabOf)                          |     9 |     1 |      0 | low      |
| D18 | A missing turned outline uses a different fallback from other missing names                                                                         | packages/diagram/src/outlines/table.ts:60 (resolveOutline)                   |     9 |     1 |      0 | low      |
| D19 | A registered outline can intercept another outline's turned form                                                                                    | packages/diagram/src/outlines/table.ts:58 (resolveOutline)                   |     9 |     4 |      0 | low      |
| D20 | Empty SVG geometry can pass the outline factory's drawing check                                                                                     | packages/diagram/src/outlines/fromD.ts:13 (parseUnitD)                       |    10 |     3 |      0 | low      |
| D21 | A tall authored stadium can lose its rows after automatic body sizing                                                                               | packages/diagram/src/outlines/flowchart.ts:114 (stadium.boxForContent)       |    11 |     1 |      0 | medium   |
| D22 | A narrow UML component gives rows zero width even below its glyph                                                                                   | packages/diagram/src/outlines/modeling.ts:35 (component.content)             |    12 |     1 |      0 | medium   |
| D23 | The sequence entity's circle floats above its baseline                                                                                              | packages/diagram/src/outlines/participants.ts:24 (entity)                    |    12 |     1 |      0 | low      |
| D24 | Component content remains off-center after there is room for equal margins                                                                          | packages/diagram/src/outlines/modeling.ts:37 (component.content)             |    13 |     1 |      0 | low      |
