# diagram.effect.editor: saturation

Repeated blind reviews of the area `diagram.effect.editor` (7 files, 915 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.effect.editor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |        18 |        6 |        6.9 |    0.9 |    13.8% |       – |
| all sources | Chao2     |        20 |        7 |        1.0 |    2.1 |    20.0% |       – |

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
