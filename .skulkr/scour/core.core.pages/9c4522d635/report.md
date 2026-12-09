# core.core.pages: saturation

Repeated blind reviews of the area `core.core.pages` (11 files, 1166 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.2%). The next defect should cost about $1.49. `skulkr scour report core.core.pages` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.2 |
|   2 | claude |        2 |   2 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.97 |    $0.23 |     1.8 |
|   3 | claude |        3 |   1 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $1.35 |    $0.41 |     2.7 |
|   4 | claude |        3 |   0 |        6 |   3 |   1 |        7.1 |    1.1 |    22.3% | $0.62 |    $0.52 |     1.7 |
|   5 | claude |        3 |   0 |        6 |   2 |   2 |        6.8 |    0.8 |     9.5% | $0.63 |    $0.62 |     2.1 |
|   6 | codex  |        1 |   0 |        6 |   2 |   1 |        6.4 |    0.4 |    11.1% | $0.22 |    $0.66 |     0.1 |
|   7 | codex  |        1 |   0 |        6 |   2 |   1 |        6.4 |    0.4 |    10.7% | $0.22 |    $0.70 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        4 |        5.0 |    1.0 |    45.0% |       – |
| claude         | Chao2     |         4 |        4 |        4.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         7 |        6 |        7.0 |    1.3 |    18.2% |       – |
| codex × claude | Chapman   |         – |        6 |        7.3 |    1.3 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                              | where                                                                                                         | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A removed root ID passes the placement filter because s.get(id)?.parent == null accepts undefined, and placement throws later while measuring its pose              | packages/core/src/core/pages/placeOnPages.ts:99 (placeOnPages)                                                |     1 |     1 |      0 | low      |
| D2  | Page edits pass unvalidated dimensions such as NaN width to layoutPages, putting NaN into later page positions and building layouts the migration validator rejects | packages/core/src/core/pages/pageEdits.ts:174                                                                 |     1 |     1 |      3 | medium   |
| D3  | When two pages overlap a box by the same positive area, the tiebreak goes by span and picks the later page instead of the documented earlier one                    | packages/core/src/core/pages/pages.ts:109 (overlap score)                                                     |     1 |     1 |      0 | low      |
| D4  | A box that only touches a page's outside edge counts as on that page, so with the pasteboard on it is placed on the page and clipped out of sight                   | packages/core/src/core/pages/pages.ts:107 (overlap / pageOfBounds)                                            |     2 |     2 |      2 | medium   |
| D5  | pagesDocFault accepts a saved page with a non-string name or non-object meta, and accepts duplicate page ids                                                        | packages/core/src/core/pages/pageNodes.ts:52 (pagesDocFault)                                                  |     2 |     0 |      4 | low      |
| D6  | Removing the last page leaves a paged scene with no pages, so pages added later never collect top-level content                                                     | packages/core/src/core/pages/pageEdits.ts:124 (edit), packages/core/src/core/pages/pageEdits.ts:89 (setPages) |     3 |     0 |      2 | low      |
