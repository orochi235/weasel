# diagram.avoid.search: saturation

Repeated blind reviews of the area `diagram.avoid.search` (11 files, 1493 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.avoid.search` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| all sources | Chao2     |         2 |        3 |        1.0 |    1.5 |    50.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------|------:|------:|----------|
| D1  | Exhausted preview budget returns old preview route for a now-locked connector before checking locked                               | packages/diagram/src/avoid/router.ts:209     |     – |     0 | low      |
| D2  | Early return on no eligible edges keeps stale held routes and committed input, so a returning edge ID reuses an unmaintained route | packages/diagram/src/avoid/specRoutes.ts:129 |     1 |     1 | –        |
| D3  | Labels of non-avoiding connectors are not obstacles, so avoiding connectors route through them                                     | packages/diagram/src/avoid/sceneInput.ts:85  |     1 |     1 | –        |
