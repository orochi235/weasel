# diagram.data: saturation

Repeated blind reviews of the area `diagram.data` (11 files, 1353 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.63. `skulkr scour report diagram.data` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.16 |    $1.16 |     1.9 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.73 |    $0.63 |     1.6 |
|   3 | claude |        4 |   2 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.88 |    $0.55 |     2.1 |
|   4 | claude |        4 |   3 |        8 |   6 |   1 |       13.6 |    5.6 |    49.1% | $0.85 |    $0.45 |     2.0 |
|   5 | claude |        2 |   0 |        8 |   5 |   1 |       12.0 |    4.0 |    35.0% | $0.91 |    $0.57 |     1.8 |
|   6 | claude |        4 |   2 |       10 |   6 |   2 |       17.5 |    7.5 |    31.1% | $0.90 |    $0.54 |     3.1 |
|   7 | claude |        5 |   1 |       11 |   5 |   4 |       13.7 |    2.7 |    17.9% | $0.65 |    $0.55 |     2.0 |
|   8 | codex  |        1 |   1 |       12 |   6 |   4 |       15.9 |    3.9 |    21.9% | $0.14 |    $0.52 |     0.1 |
|   9 | codex  |        1 |   0 |       12 |   5 |   5 |       14.2 |    2.2 |    16.7% | $0.14 |    $0.53 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        19 |       15 |        9.0 |    8.0 |    34.8% |       – |
| claude × codex | Chapman   |         – |       12 |       23.0 |   11.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                | where                                                                                                                                         | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Deleting a selected off-page tag reports the tag's id to `onDelete` as a data node                                                                                                                    | packages/diagram/src/diagramEditing.ts:64 (removedData)                                                                                       |     1 |      1 |     0 | medium   |
| D2  | Network, BPMN and org-chart diagrams reopen as flowcharts because their types claim no notation, so the notation written for them maps back to flowchart                                              | packages/diagram/src/diagramTypes/doc.ts:46 (diagramNotationOf), packages/diagram/src/diagramTypes/doc.ts:50 (diagramTypeOfNotation)          |     2 |      5 |     0 | medium   |
| D3  | A resize view given only one of onResize/onEditContainer shows resize handles for the other kind of box, then drops the edit when the drag ends                                                       | packages/diagram/src/diagramEditing.ts:111 (createReportResizeAction), packages/diagram/src/diagramEditing.ts:239 (useDiagramEditing actions) |     2 |      4 |     0 | medium   |
| D4  | Under `layered`, an avoid-routed edge's label is placed and boxed from waypoints the edge never draws                                                                                                 | packages/diagram/src/dataEdges.ts:36 (placementOf), :44 (wireLabels), :85 (edgeSpecs)                                                         |     3 |      2 |     0 | low      |
| D5  | Deleting a selected plain group reports nothing to `onDelete`                                                                                                                                         | packages/diagram/src/diagramEditing.ts:58 (removedData)                                                                                       |     3 |      1 |     0 | low      |
| D6  | Layout's label room overrides an edge label the author placed at 'start', 'end' or a fraction                                                                                                         | packages/diagram/src/dataEdges.ts:37 (placementOf)                                                                                            |     4 |      2 |     0 | medium   |
| D7  | Resizing a box after a live layout refits the view to the specs' stale positions                                                                                                                      | packages/diagram/src/diagramFit.ts:122 (useDiagramFit, defaultView memo)                                                                      |     4 |      1 |     0 | low      |
| D8  | Fits and view bounds leave out labels drawn outside boxes                                                                                                                                             | packages/diagram/src/diagramFit.ts:32 (diagramBounds)                                                                                         |     4 |      2 |     0 | low      |
| D9  | The opening fit does not recompute when `fit.bounds` changes, so the view keeps the old bounds                                                                                                        | packages/diagram/src/diagramFit.ts:122 (useDiagramFit, defaultView memo)                                                                      |     6 |      2 |     0 | low      |
| D10 | A custom type catalog without `flowchart` gets a document type value it cannot resolve back to a type                                                                                                 | packages/diagram/src/diagramTypes/doc.ts:25 (diagramTypeDocValue), packages/diagram/src/diagramTypes/doc.ts:35 (diagramTypeDocOf)             |     6 |      1 |     0 | low      |
| D11 | Off-page splits box a nested cluster or fitted region by its local pose instead of its world pose                                                                                                     | packages/diagram/src/dataPages.ts:53 (scenePageSplits)                                                                                        |     7 |      1 |     0 | low      |
| D12 | Fit and view bounds ignore pose rotation, so a rotated body's corners are clipped after Fit                                                                                                           | packages/diagram/src/diagramFit.ts:34 (diagramBounds)                                                                                         |     8 |      0 |     2 | –        |
| D13 | Deleting a region omits diagram descendants nested behind a plain group, since the reporting path recurses only through region children, so nested shapes and their attached connectors go unreported | packages/diagram/src/diagramEditing.ts:39                                                                                                     |     – |      0 |     0 | medium   |
| D14 | DiagramViewApi.fit() and a settled layout fit against a 0 × 0 box while a filling view is still unmeasured                                                                                            | packages/diagram/src/diagramFit.ts:150 (useDiagramFit now, settle, fitNow)                                                                    |     – |      0 |     0 | low      |
| D15 | useDiagramFit's defaultView memo omits fit.bounds from its deps, so the opening fit stays clamped to stale bounds                                                                                     | packages/diagram/src/diagramFit.ts:127 (useDiagramFit, defaultView memo deps)                                                                 |     – |      0 |     0 | low      |
