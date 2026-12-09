# diagram.effect.chart: saturation

Repeated blind reviews of the area `diagram.effect.chart` (5 files, 875 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.effect.chart` rewrites this file from the ledger.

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
| claude      | Chao2     |        18 |        6 |        8.8 |    2.8 |    38.9% |       – |
| all sources | Chao2     |        20 |        7 |        1.0 |    4.8 |    44.5% |       – |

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
