# diagram.layered.ordering: saturation

Repeated blind reviews of the area `diagram.layered.ordering` (10 files, 1396 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.layered.ordering` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| all sources | Chao2     |         2 |        2 |        1.0 |    0.5 |    33.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------|------:|------:|----------|
| D1  | Label row assignment rescans and filters every labeled gap per rank/label lookup, making row numbering quadratic on long labeled chains   | packages/diagram/src/layered/expand.ts:67 |     – |     0 | low      |
| D2  | Level-edge obstruction check uses endpoint box centers instead of named port positions, missing boxes in the actual port-to-port corridor | packages/diagram/src/layered/level.ts:117 |     1 |     1 | –        |
