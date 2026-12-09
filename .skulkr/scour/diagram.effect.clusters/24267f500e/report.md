# diagram.effect.clusters: saturation

Repeated blind reviews of the area `diagram.effect.clusters` (6 files, 760 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.effect.clusters` rewrites this file from the ledger.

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
| claude      | Chao2     |        18 |        2 |        2.9 |    0.9 |    89.5% |       – |
| all sources | Chao2     |        20 |        3 |        1.0 |    2.8 |    95.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                             | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Pipeline import accepts negative and nonfinite page width/height because they go through the generic numeric check | packages/diagram/src/effect/docShape.ts:100                            |     1 |     1 | –        |
| D2  | Renaming a cluster whose label has leading or trailing spaces records a 'Rename group' edit when nothing changed   | packages/diagram/src/effect/clusterTitle.tsx:44 (useClusterTitle done) |     – |     0 | low      |
| D3  | typeColors uses up a series color for every type that already has its own color, so later types get shifted colors | packages/diagram/src/effect/draw.ts:73 (typeColors)                    |     – |     0 | low      |
