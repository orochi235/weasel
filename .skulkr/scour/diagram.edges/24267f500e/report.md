# diagram.edges: saturation

Repeated blind reviews of the area `diagram.edges` (26 files, 2292 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report diagram.edges` rewrites this file from the ledger.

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
|   9 | codex  |        8 |   8 |       14 |  12 |   1 |       43.3 |   29.3 |    65.3% | $0.48 |    $0.47 |     2.2 |
|  10 | codex  |        8 |   5 |       19 |  14 |   4 |       41.0 |   22.1 |    50.6% | $0.42 |    $0.37 |     1.7 |
|  11 | codex  |        7 |   4 |       23 |  16 |   5 |       46.3 |   23.3 |    45.6% | $0.50 |    $0.33 |     2.2 |
|  12 | codex  |        5 |   1 |       24 |  15 |   6 |       41.2 |   17.2 |    36.8% | $0.50 |    $0.33 |     2.0 |
|  13 | codex  |        6 |   3 |       27 |  16 |   8 |       41.8 |   14.8 |    33.6% | $0.36 |    $0.31 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       21 |       29.2 |    8.2 |    27.3% |       – |
| all sources    | Chao2     |        14 |       27 |       13.0 |  110.0 |    80.3% |       – |
| claude × codex | Chapman   |         – |       27 |      137.0 |  110.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                          | where                                                                                                                                | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A label added by double-click is set in the built-in face, not the diagram's theme face                                                                                         | packages/diagram/src/edgeLabel.ts:25 (LABEL_STYLE, used by beginEditing via edgeLabelSpec)                                           |     2 |      4 |     0 | medium   |
| D2  | Edge-end handles are routed without the edge's own routing options                                                                                                              | packages/diagram/src/edgeEndLayer.ts:72 (createEdgeEnds)                                                                             |     3 |      1 |     0 | low      |
| D3  | entryMemo keeps every primitive key it ever sees, growing without bound                                                                                                         | packages/diagram/src/entryMemo.ts:19 (entryMemo)                                                                                     |     3 |      1 |     0 | low      |
| D4  | labelSize measures label width at an unset font size but sets its height for size 10, so width and height disagree                                                              | packages/diagram/src/edgeLabel.ts:30 (labelSize)                                                                                     |     4 |      2 |     0 | low      |
| D5  | A cluster's depth overlap in a 3D force run is measured from its body-center range, not its box, so clusters clear in depth get pushed apart and overlapping ones can be missed | packages/diagram/src/forceClusters.ts:149 (inDepth)                                                                                  |     7 |      1 |     0 | low      |
| D6  | A body locked during font loading keeps fallback metrics after unlock, since the face generation is marked handled before locked content is skipped                             | packages/diagram/src/faceRemeasure.ts:66                                                                                             |     8 |      0 |     1 | –        |
| D7  | Network, BPMN and org-chart diagrams reopen as flowcharts because their types claim no notation, so the notation written for them maps back to flowchart                        | packages/diagram/src/diagramTypes/doc.ts:46 (diagramNotationOf), packages/diagram/src/diagramTypes/doc.ts:50 (diagramTypeOfNotation) |     – |      0 |     0 | medium   |
| D8  | A custom type catalog without `flowchart` gets a document type value it cannot resolve back to a type                                                                           | packages/diagram/src/diagramTypes/doc.ts:25 (diagramTypeDocValue), packages/diagram/src/diagramTypes/doc.ts:35 (diagramTypeDocOf)    |     – |      0 |     0 | low      |
| D9  | A double-click on a displaced edge label never reaches the edit action                                                                                                          | packages/diagram/src/edgeLabel.ts:176 (editEdgeLabelBinding)                                                                         |     9 |      0 |     2 | medium   |
| D10 | Connect previews and committed edges disagree on the fallback router                                                                                                            | packages/diagram/src/edge.ts:88 (resolveRouter)                                                                                      |     9 |      0 |     2 | medium   |
| D11 | Missing named ports are documented to choose the nearest attachment                                                                                                             | packages/diagram/src/edgeTrait.ts:13 (EdgeEnd.port)                                                                                  |     9 |      0 |     2 | low      |
| D12 | A diagram type with omitted notations cannot read back its emitted notation in a single-type catalog                                                                            | packages/diagram/src/diagramTypes/doc.ts:55 (diagramTypeOfNotation)                                                                  |     9 |      0 |     3 | low      |
| D13 | Diagram type stroke defaults disagree on whether an omitted dash inherits                                                                                                       | packages/diagram/src/diagramTypes/types.ts:29 (DiagramTypeEdge.dash)                                                                 |     9 |      0 |     1 | low      |
| D14 | Force layout ignores the painted minimum width of a cluster                                                                                                                     | packages/diagram/src/forceClusters.ts:78 (boxOf)                                                                                     |     9 |      0 |     5 | medium   |
| D15 | Cluster separation pushes against the same sibling cluster twice through its members                                                                                            | packages/diagram/src/forceClusters.ts:193 (separateClusters)                                                                         |     9 |      0 |     1 | medium   |
| D16 | Off-page stubs still depend on successful routing across the page gap                                                                                                           | packages/diagram/src/edge.ts:223 (edgeRouter)                                                                                        |     9 |      0 |     1 | low      |
| D17 | Releasing a memoized tuple can retain its value through a longer tuple that shares its prefix                                                                                   | packages/diagram/src/entryMemo.ts:36 (entryMemo)                                                                                     |    10 |      0 |     1 | low      |
| D18 | A memo builder that throws leaves its tuple held                                                                                                                                | packages/diagram/src/entryMemo.ts:28 (entryMemo)                                                                                     |    10 |      0 |     1 | low      |
| D19 | Double-clicking a locked connector can add a label to it                                                                                                                        | packages/diagram/src/edgeLabel.ts:104 (edgeUnder)                                                                                    |    10 |      0 |     2 | medium   |
| D20 | A later pinned body does not trigger the initial nudge of its coincident neighbor                                                                                               | packages/diagram/src/forceTerms.ts:204 (separate)                                                                                    |    10 |      0 |     2 | low      |
| D21 | An explicit edge-end pose descriptor can lose to the path's frame                                                                                                               | packages/diagram/src/edgeEndLayer.ts:75 (createEdgeEnds)                                                                             |    10 |      0 |     2 | low      |
| D22 | An empty diagram-type catalog loses saved stencil-group choices                                                                                                                 | packages/diagram/src/diagramTypes/doc.ts:39 (diagramTypeDocOf)                                                                       |    11 |      0 |     1 | low      |
| D23 | Explicit connector IDs can collide with generated label IDs                                                                                                                     | packages/diagram/src/edgeLabel.ts:37 (edgeLabelIdOf)                                                                                 |    11 |      0 |     1 | medium   |
| D24 | DiagramView accepts router names that it cannot report                                                                                                                          | packages/diagram/src/diagramViewProps.ts:222 (DiagramViewProps.portOptions)                                                          |    11 |      0 |     2 | low      |
| D25 | Connector-label editing can redirect a click on a locked end label to the middle label                                                                                          | packages/diagram/src/edgeLabel.ts:104 (edgeUnder)                                                                                    |    11 |      0 |     1 | medium   |
| D26 | Sibling reorders can move obstacles without refreshing diagram routes                                                                                                           | packages/diagram/src/editSummary.ts:4 (changedDiagramIds)                                                                            |    12 |      0 |     1 | medium   |
| D27 | A new middle label added by editing ignores the connector's theme role                                                                                                          | packages/diagram/src/edgeLabel.ts:133 (beginEditing)                                                                                 |    13 |      0 |     1 | medium   |
| D28 | Reentrant measurement can miss an unlock, so the unlocked body is not remeasured                                                                                                | packages/diagram/src/faceRemeasure.ts:90 (installFaceRemeasure)                                                                      |    13 |      0 |     1 | low      |
| D29 | Container-only editing leaves the documented default keyboard shortcuts disabled                                                                                                | packages/diagram/src/diagramViewProps.ts:195 (DiagramViewProps.enableKeybindings)                                                    |    13 |      0 |     1 | low      |
