# diagram.effect.editor: saturation

Repeated blind reviews of the area `diagram.effect.editor` (7 files, 915 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report diagram.effect.editor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.45 |    $0.06 |     5.0 |
|   3 | codex  |        8 |   2 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.45 |    $0.09 |     3.9 |
|   4 | codex  |        9 |   3 |       15 |   8 |   2 |       27.0 |   12.0 |    25.4% | $0.42 |    $0.10 |     4.6 |
|   5 | codex  |        9 |   2 |       17 |   8 |   3 |       25.5 |    8.5 |    18.2% | $0.44 |    $0.11 |     3.7 |
|   6 | codex  |        7 |   0 |       17 |   8 |   1 |       28.7 |   11.7 |    17.3% | $0.46 |    $0.14 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       24.4 |    8.4 |    15.2% |       – |
| all sources | Chao2     |        25 |       23 |        6.0 |   16.0 |    17.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                | where                                                                                                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Delete ignores a selected effect group: a group-only deletion makes no edit, and a mixed selection deletes the rest but leaves the group                              | packages/diagram/src/effect/editorHandlers.ts:118 (deletion report handler)                                                                      |     1 |     1 | –        |
| D2  | nextStageId mints an id a cluster already has, so adding a stage makes that cluster vanish                                                                            | packages/diagram/src/effect/edit.ts:17 (nextStageId)                                                                                             |     – |     0 | medium   |
| D3  | canConnect counts an id-less or repeated-id wire as feeding its own input while its end is dragged                                                                    | packages/diagram/src/effect/editorHandlers.ts:96 (editHandlers → canConnect)                                                                     |     – |     0 | medium   |
| D4  | A wire id equal to a stage id (or a minted id colliding across the wire and stage namespaces) makes diagramScene throw, and checkPipeline never reports the collision | packages/diagram/src/effect/edit.ts:20 (nextWireId), edit.ts:15 (nextStageId), packages/diagram/src/effect/check.ts:98 (checkPipeline wire loop) |     – |     0 | medium   |
| D5  | Reordering lanes drops every laneOrder entry whose type has no stage yet                                                                                              | packages/diagram/src/effect/editorReorder.ts:117 (laneMove)                                                                                      |     – |     0 | low      |
| D6  | Clearing a route that does not exist still sends an 'Edit route' edit under nodeGraph                                                                                 | packages/diagram/src/effect/editorHandlers.ts:111 (editHandlers onEditRoute)                                                                     |     – |     0 | low      |
| D7  | The cluster reorder counts order items that have no drawn box as drawn, while the stage reorder drops them                                                            | packages/diagram/src/effect/editorReorder.ts:136 (clusterReorder moved)                                                                          |     – |     0 | low      |
| D8  | A wire pick can move to another wire when generated edge IDs change                                                                                                   | packages/diagram/src/effect/editorPicks.ts:34 (useEditorPicks)                                                                                   |     2 |     5 | medium   |
| D9  | A lane reorder can move a different lane after a document update during the drag                                                                                      | packages/diagram/src/effect/editorReorder.ts:111 (laneMove)                                                                                      |     2 |     5 | medium   |
| D10 | Step cut labels overlap at ordinary numeric values                                                                                                                    | packages/diagram/src/effect/glyphs.ts:51 (stepAlong)                                                                                             |     2 |     5 | medium   |
| D11 | A collapsed rack edge advertises a reconnect that the editor discards                                                                                                 | packages/diagram/src/effect/editorHandlers.ts:90 (editHandlers.canConnect)                                                                       |     2 |     5 | medium   |
| D12 | A rack chain override can disable or contradict editor reordering                                                                                                     | packages/diagram/src/effect/editorMapping.ts:83 (drawLook)                                                                                       |     2 |     1 | medium   |
| D13 | An image Decision reports a branch even when it has no image to send                                                                                                  | packages/diagram/src/effect/image/evaluators.ts:79 (imageEvaluators.decision)                                                                    |     2 |     3 | medium   |
| D14 | A comparator draws an explicit split input as a signal                                                                                                                | packages/diagram/src/effect/glyphs.ts:98 (comparator)                                                                                            |     2 |     1 | low      |
| D15 | Lanes places automatic labels before it knows where manual labels sit                                                                                                 | packages/diagram/src/effect/editorMapping.ts:68 (editorScene)                                                                                    |     2 |     1 | medium   |
| D16 | Reconnecting to the same logical port wipes saved routes                                                                                                              | packages/diagram/src/effect/edit.ts:103 (reconnectWire)                                                                                          |     2 |     4 | medium   |
| D17 | A fork's coincident port anchors make some branches unreachable with the pointer                                                                                      | packages/diagram/src/effect/glyphs.ts:164 (onDot)                                                                                                |     3 |     4 | medium   |
| D18 | The editor rejects a documented decision-branch rejoin                                                                                                                | packages/diagram/src/effect/edit.ts:164 (inputFed)                                                                                               |     3 |     2 | medium   |
| D19 | A stage drag lands in the wrong gap when another stage is inserted mid-drag                                                                                           | packages/diagram/src/effect/editorReorder.ts:78 (stageMove)                                                                                      |     4 |     3 | medium   |
| D20 | Image decisions silently compare an array when the test port takes many wires                                                                                         | packages/diagram/src/effect/image/evaluators.ts:77 (decision)                                                                                    |     4 |     1 | medium   |
| D21 | A collapsed stage suppresses a visible controlled cluster pick                                                                                                        | packages/diagram/src/effect/editorMapping.ts:76 (editorScene)                                                                                    |     4 |     1 | low      |
| D22 | The editor reports a wire mapping for edges hidden by rack collapse                                                                                                   | packages/diagram/src/effect/editorMapping.ts:78 (editorScene)                                                                                    |     5 |     1 | low      |
| D23 | Image decision routing can emit an array on a scalar output                                                                                                           | packages/diagram/src/effect/image/evaluators.ts:79 (imageEvaluators.decision)                                                                    |     5 |     1 | low      |
