# diagram.body: saturation

Repeated blind reviews of the area `diagram.body` (13 files, 1464 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report diagram.body` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.35 |    $0.06 |     1.6 |
|   3 | codex  |        7 |   1 |        9 |   3 |   6 |        9.5 |    0.5 |     6.7% | $0.35 |    $0.09 |     1.4 |
|   4 | codex  |        9 |   4 |       13 |   7 |   1 |       20.9 |    7.9 |    26.6% | $0.37 |    $0.09 |     1.6 |
|   5 | codex  |       16 |   7 |       20 |  11 |   3 |       36.1 |   16.1 |    24.2% | $0.73 |    $0.10 |     3.8 |
|   6 | codex  |       10 |   2 |       22 |  11 |   5 |       32.1 |   10.1 |    18.6% | $0.45 |    $0.11 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       29.0 |    8.0 |    16.3% |       – |
| all sources | Chao2     |        16 |       30 |        6.0 |   10.2 |    20.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                        | where                                                                                                            | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Resizing a diagram body leaves port labels at their old local offsets while port anchors follow the new geometry                                                              | packages/diagram/src/bodyFollower.ts:35                                                                          |     1 |     1 | –        |
| D2  | A queued batched edit is delivered to the latest onEdit callback rather than the one current when the edit was reported, misapplying it to a replaced document or dropping it | packages/diagram/src/batchedEdits.ts:35                                                                          |     – |     0 | low      |
| D3  | relayoutBodies re-measures a row with no row node using the default style, so editing any other row changes that row's height                                                 | packages/diagram/src/bodyRelayout.ts:117 (relayoutBodies)                                                        |     – |     0 | low      |
| D4  | A bounded view's limits come from the specs' poses rather than where a live layout moved the nodes                                                                            | packages/diagram/src/DiagramView.tsx:118 (Inner, viewBounds)                                                     |     – |     0 | medium   |
| D5  | buildBody gives leaves world poses but also sets parent, so spreading them into a rigid scene offsets every row twice                                                         | packages/diagram/src/buildBody.ts:78 (buildBody, leaf)                                                           |     – |     0 | low      |
| D6  | relayoutBodies measures a field row differently from the build, dropping its room                                                                                             | packages/diagram/src/bodyRelayout.ts:119 (relayoutBodies)                                                        |     – |     0 | low      |
| D7  | DiagramViewApi.worldAt returns client coordinates as world coordinates when the canvas is not mounted                                                                         | packages/diagram/src/DiagramView.tsx:256 (useDiagramApi, worldAt)                                                |     – |     0 | low      |
| D8  | A container stencil's ghost is drawn dashed, but the container it inserts is never dashed                                                                                     | packages/diagram/src/StencilGhost.tsx:28 (StencilGhost)                                                          |     – |     0 | low      |
| D9  | A queued batched edit still calls onEdit after the view has unmounted, because the pending batch is not canceled on unmount                                                   | packages/diagram/src/batchedEdits.ts:36 (useBatchedEdits → gather)                                               |     – |     0 | low      |
| D10 | Applying an edit with pin disabled leaves previously pinned items pinned                                                                                                      | packages/diagram/src/applyEdit.ts:36 (applyDiagramEdit), packages/diagram/src/applyEdit.ts:62 (applyNodeResizes) |     2 |     5 | medium   |
| D11 | Bodies with a slot or port row silently lose their dividers                                                                                                                   | packages/diagram/src/bodyRules.ts:9 (bodyRules)                                                                  |     2 |     5 | medium   |
| D12 | A released lane's members are persisted behind its pool                                                                                                                       | packages/diagram/src/applyEdit.ts:105 (release)                                                                  |     2 |     1 | medium   |
| D13 | Fields with a multiline label and value receive too little height                                                                                                             | packages/diagram/src/body.ts:161 (measureRow)                                                                    |     2 |     5 | medium   |
| D14 | A multiline header aside is fitted only to the title's height                                                                                                                 | packages/diagram/src/body.ts:140 (headerBand)                                                                    |     2 |     5 | medium   |
| D15 | Relayout forgets an empty header that has a visible aside                                                                                                                     | packages/diagram/src/bodyRelayout.ts:151 (relayoutBodies)                                                        |     2 |     5 | medium   |
| D16 | A palette ghost understates the size of a stencil that grows on insertion                                                                                                     | packages/diagram/src/StencilGhost.tsx:24 (StencilGhost)                                                          |     2 |     4 | medium   |
| D17 | Row port labels on a diamond do not align with the resolved ports                                                                                                             | packages/diagram/src/body.ts:370 (bodyTrait)                                                                     |     3 |     1 | medium   |
| D18 | Port rows keep a 16 px slot even when their labels need multiple lines                                                                                                        | packages/diagram/src/body.ts:174 (measureRow)                                                                    |     4 |     2 | medium   |
| D19 | Header text can sit outside a diamond's painted header                                                                                                                        | packages/diagram/src/body.ts:266 (stackRows)                                                                     |     4 |     1 | medium   |
| D20 | Resizing a body with ports leaves its text and slots at the old layout                                                                                                        | packages/diagram/src/bodyFollower.ts:35 (restacked)                                                              |     4 |     2 | medium   |
| D21 | A synchronous unmount from an individual edit callback can schedule a batch after cleanup                                                                                     | packages/diagram/src/batchedEdits.ts:48 (useBatchedEdits)                                                        |     4 |     2 | low      |
| D22 | DiagramView resizes a body's outline live while its rows keep their old layout                                                                                                | packages/diagram/src/DiagramView.tsx:173 (Inner)                                                                 |     5 |     1 | medium   |
| D23 | Port rows and labels drift from a fresh layout when a body is resized                                                                                                         | packages/diagram/src/bodyFollower.ts:40 (restacked)                                                              |     5 |     2 | medium   |
| D24 | A tall labeled bar can still have zero content space after fitting                                                                                                            | packages/diagram/src/bodyFit.ts:38 (growToFit)                                                                   |     5 |     1 | medium   |
| D25 | Releasing a container teleports members whose positions came from layout                                                                                                      | packages/diagram/src/applyEdit.ts:42 (applyDiagramEdit)                                                          |     5 |     1 | medium   |
| D26 | Chain's second placement pass moves nodes pinned through an iterator                                                                                                          | packages/diagram/src/chain.ts:128 (chainPlan)                                                                    |     5 |     1 | medium   |
| D27 | Chain adds side-track clearance even when there are no side tracks                                                                                                            | packages/diagram/src/chain.ts:127 (chainPlan)                                                                    |     5 |     2 | low      |
| D28 | Bodies built with a rotated pose give their rows unrotated centers                                                                                                            | packages/diagram/src/buildBody.ts:89 (buildBody)                                                                 |     5 |     1 | medium   |
| D29 | A synchronous legacy callback can redirect a queued edit to the wrong handler                                                                                                 | packages/diagram/src/batchedEdits.ts:47 (useBatchedEdits)                                                        |     6 |     1 | medium   |
| D30 | A generated header aside ID can collide with a distinct authored row ID                                                                                                       | packages/diagram/src/buildBody.ts:104 (buildBody)                                                                |     6 |     1 | low      |
