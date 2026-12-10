# diagram.outlines: saturation

Repeated blind reviews of the area `diagram.outlines` (11 files, 1074 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.85. `skulkr scour report diagram.outlines` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |       13 |       18.3 |    5.3 |    28.1% |       – |
| all sources    | Chao2     |         8 |       14 |        8.0 |    4.3 |    20.8% |       – |
| codex × claude | Chapman   |         – |       14 |       17.7 |    3.7 |        – |       2 |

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
