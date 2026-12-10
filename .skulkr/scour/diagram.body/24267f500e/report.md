# diagram.body: saturation

Repeated blind reviews of the area `diagram.body` (12 files, 1464 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.body` rewrites this file from the ledger.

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
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |         9 |        7 |        7.4 |    0.4 |    10.3% |       – |
| all sources | Chao2     |        11 |        9 |        1.0 |    1.8 |    22.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                        | where                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Resizing a diagram body leaves port labels at their old local offsets while port anchors follow the new geometry                                                              | packages/diagram/src/bodyFollower.ts:35                            |     1 |     1 | –        |
| D2  | A queued batched edit is delivered to the latest onEdit callback rather than the one current when the edit was reported, misapplying it to a replaced document or dropping it | packages/diagram/src/batchedEdits.ts:35                            |     – |     0 | low      |
| D3  | relayoutBodies re-measures a row with no row node using the default style, so editing any other row changes that row's height                                                 | packages/diagram/src/bodyRelayout.ts:117 (relayoutBodies)          |     – |     0 | low      |
| D4  | A bounded view's limits come from the specs' poses rather than where a live layout moved the nodes                                                                            | packages/diagram/src/DiagramView.tsx:118 (Inner, viewBounds)       |     – |     0 | medium   |
| D5  | buildBody gives leaves world poses but also sets parent, so spreading them into a rigid scene offsets every row twice                                                         | packages/diagram/src/buildBody.ts:78 (buildBody, leaf)             |     – |     0 | low      |
| D6  | relayoutBodies measures a field row differently from the build, dropping its room                                                                                             | packages/diagram/src/bodyRelayout.ts:119 (relayoutBodies)          |     – |     0 | low      |
| D7  | DiagramViewApi.worldAt returns client coordinates as world coordinates when the canvas is not mounted                                                                         | packages/diagram/src/DiagramView.tsx:256 (useDiagramApi, worldAt)  |     – |     0 | low      |
| D8  | A container stencil's ghost is drawn dashed, but the container it inserts is never dashed                                                                                     | packages/diagram/src/StencilGhost.tsx:28 (StencilGhost)            |     – |     0 | low      |
| D9  | A queued batched edit still calls onEdit after the view has unmounted, because the pending batch is not canceled on unmount                                                   | packages/diagram/src/batchedEdits.ts:36 (useBatchedEdits → gather) |     – |     0 | low      |
