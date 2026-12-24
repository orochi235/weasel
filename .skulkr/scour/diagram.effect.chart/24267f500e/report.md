# diagram.effect.chart: saturation

Repeated blind reviews of the area `diagram.effect.chart` (5 files, 875 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report diagram.effect.chart` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.40 |    $0.08 |     1.3 |
|   3 | codex  |       11 |   8 |       15 |  12 |   3 |       31.0 |   16.0 |    53.3% | $0.48 |    $0.07 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       14 |       24.1 |   10.1 |    41.9% |       – |
| all sources | Chao2     |        22 |       21 |        3.0 |   30.5 |    55.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | addStage with no point can place the new stage inside a group's box via freeSpot without making it a member of that group | packages/diagram/src/effect/EffectEditor.tsx:158 (addStage, freeSpot branch)                         |     – |     0 | low      |
| D2  | Dot-joined stage/port endpoint keys collide when IDs contain dots, so the checker reports a false duplicate connection    | packages/diagram/src/effect/check.ts:119                                                             |     1 |     1 | –        |
| D3  | moveRunInChain picks a moved run's unwired main port without regard to type or control, refusing valid moves              | packages/diagram/src/effect/chainEdit.ts:85 (moveRunInChain)                                         |     – |     0 | low      |
| D4  | clusterContents and clusterParents disagree with how clusters are drawn when a member is named twice or clusters loop     | packages/diagram/src/effect/clusterEdit.ts:150 (clusterContents), clusterEdit.ts:44 (clusterParents) |     – |     0 | low      |
| D5  | checkPipeline does not report a cluster that names the same member twice                                                  | packages/diagram/src/effect/check.ts:138 (checkPipeline, duplicate-member)                           |     – |     0 | low      |
| D6  | clusterStages deletes a boxed cluster it empties, whereas moveToCluster keeps it                                          | packages/diagram/src/effect/clusterEdit.ts:93 (clusterStages)                                        |     – |     0 | low      |
| D7  | checkPipeline does not report two wires feeding an input that does not accept many                                        | packages/diagram/src/effect/check.ts:96 (checkPipeline, wire loop)                                   |     – |     0 | low      |
| D8  | Lane and rack charts throw before reserved IDs are reported                                                               | packages/diagram/src/effect/EffectChart.tsx:100 (EffectChart)                                        |     2 |     1 | medium   |
| D9  | Adding a stage can give it the ID just assigned to an existing wire                                                       | packages/diagram/src/effect/EffectEditor.tsx:148 (EffectEditor.addStage)                             |     2 |     1 | medium   |
| D10 | Moving the tail to the front can reject a compatible port pair                                                            | packages/diagram/src/effect/chainEdit.ts:91 (moveRunInChain)                                         |     2 |     2 | medium   |
| D11 | Moving a stale stage selection creates an invalid group member                                                            | packages/diagram/src/effect/clusterEdit.ts:142 (moveToCluster)                                       |     2 |     2 | medium   |
| D12 | Removing a group by a stage ID can delete the stage's parent group                                                        | packages/diagram/src/effect/clusterEdit.ts:113 (removeClusters)                                      |     2 |     1 | low      |
| D13 | Validation misses collisions between explicit and generated wire IDs                                                      | packages/diagram/src/effect/check.ts:94 (checkPipeline)                                              |     2 |     2 | medium   |
| D14 | Moving a cluster member to its current parent changes the member order                                                    | packages/diagram/src/effect/clusterEdit.ts:145 (moveToCluster)                                       |     3 |     1 | low      |
| D15 | Grouping siblings in a repaired drawing can leave an earlier group still claiming them                                    | packages/diagram/src/effect/clusterEdit.ts:90 (clusterStages)                                        |     3 |     1 | medium   |
| D16 | Dissolving a displayed root in a cyclic document recreates a reference to the deleted group                               | packages/diagram/src/effect/clusterEdit.ts:105 (dissolveCluster)                                     |     3 |     1 | medium   |
| D17 | A missing cluster member can be mistaken for a drawn stage                                                                | packages/diagram/src/effect/clusterEdit.ts:157 (clusterContents)                                     |     3 |     1 | low      |
| D18 | The checker accepts a wire that connects a stage to itself                                                                | packages/diagram/src/effect/check.ts:114 (checkPipeline)                                             |     3 |     1 | medium   |
| D19 | The chart drops the page layer supplied by a custom look                                                                  | packages/diagram/src/effect/EffectChart.tsx:105 (EffectChart)                                        |     3 |     1 | low      |
| D20 | Grouping can mint a cluster whose title ID collides with a stage                                                          | packages/diagram/src/effect/clusterEdit.ts:69 (nextClusterId)                                        |     3 |     1 | medium   |
| D21 | A wire can claim the ID of a generated lane without being reported as reserved                                            | packages/diagram/src/effect/check.ts:44 (assertNoReservedIds)                                        |     3 |     1 | medium   |
