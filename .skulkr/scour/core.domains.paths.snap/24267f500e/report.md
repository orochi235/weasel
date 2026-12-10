# core.domains.paths.snap: saturation

Repeated blind reviews of the area `core.domains.paths.snap` (13 files, 1096 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report core.domains.paths.snap` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.0 |    0.0 |    11.1% |       – |
| all sources | Chao2     |         2 |        2 |        1.0 |    0.0 |    11.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | Path snap index cache key omits scroll generation, so after scrolling a container the index returns snap targets at the old positions                                               | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:45 |     1 |     1 | medium   |
| D2  | Path snap index passes the committed node with only the shown pose to nodeSnapGeometry, so a shown data override's displayed path is ignored and snaps follow the committed outline | packages/core/src/domains/paths/pathSnap/sceneIndex.ts:58 |     – |     0 | low      |
