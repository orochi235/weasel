# apps.site_3: saturation

Repeated blind reviews of the area `apps.site_3` (6 files, 1966 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $3.54. `skulkr scour report apps.site_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $1.14 |        – |     1.0 |
|   2 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |   100.0% | $0.69 |    $1.83 |     1.8 |
|   3 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |   100.0% | $0.55 |    $2.39 |     1.7 |
|   4 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |   100.0% | $0.43 |    $2.82 |     1.4 |
|   5 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |   100.0% | $0.38 |    $3.20 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |         5 |        1 |        1.0 |    0.0 |   100.0% |       – |
| all sources | Chao2     |         6 |        1 |        1.0 |    0.0 |   100.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                       | first | claude | severity |
|-----|----------------------------------------------------------------------------------|---------------------------------------------|------:|-------:|----------|
| D1  | Site `renderWithIcons` drops the site's icon tables when a caller passes `icons` | apps/site/testIcons.ts:12 (renderWithIcons) |     2 |      1 | low      |
