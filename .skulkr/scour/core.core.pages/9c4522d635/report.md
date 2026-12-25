# core.core.pages: saturation

Repeated blind reviews of the area `core.core.pages` (12 files, 1166 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D7 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report core.core.pages` rewrites this file from the ledger.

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
|   8 | codex  |        4 |   4 |       10 |   6 |   1 |       16.6 |    6.6 |    28.6% | $0.17 |    $0.43 |     0.4 |
|   9 | codex  |        7 |   6 |       16 |  11 |   2 |       42.9 |   26.9 |    39.0% | $0.33 |    $0.29 |     1.4 |
|  10 | codex  |        6 |   3 |       19 |  12 |   3 |       40.6 |   21.6 |    34.4% | $0.34 |    $0.26 |     1.5 |
|  11 | codex  |        6 |   2 |       21 |  12 |   4 |       37.4 |   16.4 |    28.8% | $0.30 |    $0.25 |     1.3 |
|  12 | codex  |        5 |   0 |       21 |   9 |   7 |       26.3 |    5.3 |    17.9% | $0.32 |    $0.27 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       15 |       18.3 |    3.3 |    17.5% |       – |
| all sources    | Chao2     |        12 |       21 |       12.0 |   11.3 |    35.1% |       – |
| codex × claude | Chapman   |         – |       21 |       32.3 |   11.3 |        – |       2 |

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
| D7  | Moving a page past a connector that spans pages changes the connector's stacking position, because orderPages recalculates page slots after every reorder           | packages/core/src/core/pages/pageEdits.ts:52 (orderPages)                                                     |     8 |     5 |      0 | medium   |
| D8  | Moving one endpoint of a grouped connector to another page reparents the connector out of its user group to the run                                                 | packages/core/src/core/pages/pagePlacement.ts:120 (rehomedFollowers)                                          |     8 |     1 |      0 | medium   |
| D9  | Adding the first page to an empty page run leaves existing root artwork outside the pages, even with the pasteboard off                                             | packages/core/src/core/pages/pageEdits.ts:89 (setPages)                                                       |     8 |     2 |      0 | medium   |
| D10 | A box overlapping two pages by equal area can be assigned to the later page, because the tiebreak compares overlap width plus height                                | packages/core/src/core/pages/pages.ts:116 (pageOfBounds)                                                      |     8 |     1 |      0 | low      |
| D11 | Explicit file page assignments are ignored for followers                                                                                                            | packages/core/src/core/pages/placeOnPages.ts:55 (destinations)                                                |     9 |     1 |      0 | low      |
| D12 | Converting a scene to pages can fail on content in a lower locked layer                                                                                             | packages/core/src/core/pages/pageNodes.ts:234 (createPageRun)                                                 |     9 |     2 |      0 | medium   |
| D13 | Initial page-run IDs can collide with initial artwork                                                                                                               | packages/core/src/core/pages/pageNodes.ts:274 (initialPageSpecs)                                              |     9 |     4 |      0 | medium   |
| D14 | Closing the pasteboard while changing layout places artwork using the old layout                                                                                    | packages/core/src/core/pages/placeOnPages.ts:123 (placingOnPageRunWrite)                                      |     9 |     2 |      0 | medium   |
| D15 | Placing artwork that already overlaps a page can move it                                                                                                            | packages/core/src/core/pages/placeOnPages.ts:68 (destinations)                                                |     9 |     2 |      0 | medium   |
| D16 | Closing the pasteboard leaves existing followers in the run after their targets join a page                                                                         | packages/core/src/core/pages/placeOnPages.ts:123 (placingOnPageRunWrite)                                      |     9 |     2 |      0 | medium   |
| D17 | A locked descendant prevents the page edit from deleting its page                                                                                                   | packages/core/src/core/pages/pageEdits.ts:103 (setPages)                                                      |    10 |     1 |      0 | medium   |
| D18 | A page on a higher layer can make ordinary content impossible to place on it                                                                                        | packages/core/src/core/pages/placeOnPages.ts:160 (moveIn)                                                     |    10 |     2 |      0 | medium   |
| D19 | A grouped follower stays clipped to its group's page when its endpoints span pages                                                                                  | packages/core/src/core/pages/placeOnPages.ts:55 (destinations)                                                |    10 |     1 |      0 | medium   |
| D20 | Replacing pages can delete the document before rejecting the new page list                                                                                          | packages/core/src/core/pages/pageNodes.ts:303 (replacePages)                                                  |    11 |     1 |      0 | medium   |
| D21 | A rotated page is painted and picked as an upright rectangle                                                                                                        | packages/core/src/core/pages/pageNodes.ts:155 (placedPagesOf)                                                 |    11 |     1 |      0 | medium   |
