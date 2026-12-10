# apps.draw: saturation

Repeated blind reviews of the area `apps.draw` (16 files, 1342 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.81. `skulkr scour report apps.draw` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.37 |     0.1 |
|   3 | codex  |        1 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.21 |    $0.29 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.0 |    0.0 |    16.7% |       – |
| all sources | Chao2     |         3 |        2 |        3.0 |    0.0 |    16.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                        | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Export aliases in a multiline export list are not indexed because brace lists are matched only within single lines, so the aliased name cannot be looked up | apps/draw/vite-plugin-source-index/exportInfo.ts:48 (indexExports)           |     1 |     2 | low      |
| D2  | Index keyed by bare name keeps the first declaration, so same-named declarations in different packages resolve to the wrong one                             | apps/draw/vite-plugin-source-index/exportInfo.ts:36 (and sourceLookup.ts:10) |     3 |     1 | –        |
