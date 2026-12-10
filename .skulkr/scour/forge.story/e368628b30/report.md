# forge.story: saturation

Repeated blind reviews of the area `forge.story` (12 files, 612 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.68. `skulkr scour report forge.story` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.55 |    $0.71 |     0.8 |
|   3 | claude |        1 |   1 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.73 |    $0.72 |     1.3 |
|   4 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    20.0% | $0.49 |    $0.97 |     1.2 |
|   5 | claude |        0 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    22.2% | $0.17 |    $1.05 |     0.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         5 |        2 |        5.0 |    1.0 |    33.3% |       – |
| codex × claude | Chapman   |         – |        2 |        3.0 |    1.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                        | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A missing indexed export is silently dropped from its component page while its entry still feeds shared tags, gallery/lab IDs and descriptions, so the index appears loaded with no stories | packages/forge/src/story/indexBundle.ts:80                   |     1 |     1 |      0 | medium   |
| D2  | An index page's custom render is taken from whichever file appears first in the index rather than from the primary file                                                                     | packages/forge/src/story/indexBundle.ts:92 (loadIndexBundle) |     3 |     0 |      2 | low      |
