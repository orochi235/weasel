# diagram.stencils: saturation

Repeated blind reviews of the area `diagram.stencils` (14 files, 460 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report diagram.stencils` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.13 |        – |     0.1 |
|   3 | codex  |        3 |   3 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.18 |    $0.15 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        5.0 |    2.0 |    66.7% |       – |
| all sources | Chao2     |         3 |        3 |        3.0 |    2.0 |    66.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                        | where                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | The architecture Disk tool shows a database cylinder          | packages/diagram/src/stencils/architecture.ts:14 (ARCHITECTURE_STENCILS)   |     3 |     1 | low      |
| D2  | The stencil fixture checks header text against the wrong area | packages/diagram/src/stencils/stencils.fixture.ts:64 (expectStencilBuilds) |     3 |     1 | low      |
| D3  | The C4 palette omits component databases and queues           | packages/diagram/src/stencils/c4.ts:43 (C4_STENCILS)                       |     3 |     1 | low      |
