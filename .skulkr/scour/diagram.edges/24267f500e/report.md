# diagram.edges: saturation

Repeated blind reviews of the area `diagram.edges` (22 files, 2292 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.04. `skulkr scour report diagram.edges` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.24 |        – |     2.0 |
|   2 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.46 |    $1.70 |     1.5 |
|   3 | claude |        3 |   2 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.65 |    $0.79 |     1.7 |
|   4 | claude |        2 |   1 |        4 |   3 |   0 |        6.3 |    2.3 |    37.5% | $0.94 |    $0.82 |     2.2 |
|   5 | claude |        1 |   0 |        4 |   3 |   0 |        6.4 |    2.4 |    34.3% | $1.16 |    $1.11 |     2.7 |
|   6 | claude |        0 |   0 |        4 |   3 |   0 |        6.5 |    2.5 |    35.7% | $0.73 |    $1.30 |     2.6 |
|   7 | claude |        2 |   1 |        5 |   3 |   1 |        6.3 |    1.3 |    30.0% | $0.79 |    $1.19 |     2.2 |
|   8 | codex  |        1 |   1 |        6 |   4 |   1 |        8.6 |    2.6 |    37.3% | $0.14 |    $1.02 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         7 |        5 |        6.3 |    1.3 |    30.0% |       – |
| all sources    | Chao2     |         9 |        6 |        8.0 |    5.0 |    45.5% |       – |
| claude × codex | Chapman   |         – |        6 |       11.0 |    5.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                                      | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A label added by double-click is set in the built-in face, not the diagram's theme face                                                                                         | packages/diagram/src/edgeLabel.ts:25 (LABEL_STYLE, used by beginEditing via edgeLabelSpec) |     2 |      4 |     0 | medium   |
| D2  | Edge-end handles are routed without the edge's own routing options                                                                                                              | packages/diagram/src/edgeEndLayer.ts:72 (createEdgeEnds)                                   |     3 |      1 |     0 | low      |
| D3  | entryMemo keeps every primitive key it ever sees, growing without bound                                                                                                         | packages/diagram/src/entryMemo.ts:19 (entryMemo)                                           |     3 |      1 |     0 | low      |
| D4  | labelSize measures label width at an unset font size but sets its height for size 10, so width and height disagree                                                              | packages/diagram/src/edgeLabel.ts:30 (labelSize)                                           |     4 |      2 |     0 | low      |
| D5  | A cluster's depth overlap in a 3D force run is measured from its body-center range, not its box, so clusters clear in depth get pushed apart and overlapping ones can be missed | packages/diagram/src/forceClusters.ts:149 (inDepth)                                        |     7 |      1 |     0 | low      |
| D6  | A body locked during font loading keeps fallback metrics after unlock, since the face generation is marked handled before locked content is skipped                             | packages/diagram/src/faceRemeasure.ts:66                                                   |     8 |      0 |     1 | –        |
