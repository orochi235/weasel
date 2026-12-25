# apps.site.Packages: saturation

Repeated blind reviews of the area `apps.site.Packages` (18 files, 1033 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report apps.site.Packages` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.15 |     0.2 |
|   3 | codex  |        1 |   1 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.14 |    $0.15 |     0.2 |
|   4 | codex  |        3 |   3 |        6 |   6 |   0 |       17.3 |   11.3 |    88.2% | $0.29 |    $0.12 |     0.9 |
|   5 | codex  |        4 |   3 |        9 |   8 |   1 |       20.2 |   11.2 |    75.3% | $0.27 |    $0.11 |     0.9 |
|   6 | codex  |        3 |   0 |        9 |   6 |   2 |       16.5 |    7.5 |    40.7% | $0.29 |    $0.14 |     1.1 |
|   7 | codex  |        4 |   2 |       11 |   7 |   3 |       18.0 |    7.0 |    36.0% | $0.31 |    $0.15 |     1.2 |
|   8 | codex  |        3 |   1 |       12 |   7 |   3 |       19.1 |    7.1 |    31.2% | $0.30 |    $0.16 |     1.0 |
|   9 | codex  |        3 |   0 |       12 |   6 |   3 |       17.3 |    5.3 |    23.2% | $0.34 |    $0.19 |     1.2 |
|  10 | codex  |        4 |   1 |       13 |   7 |   3 |       20.4 |    7.4 |    23.7% | $0.28 |    $0.19 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       10 |       12.3 |    2.3 |    13.3% |       – |
| all sources | Chao2     |        10 |       13 |       10.0 |    7.4 |    23.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A successful reference response of JSON null is cached as loaded but treated as pending, so the package page stays loading forever with no error or retry                                         | apps/site/Packages/reference/Reference.tsx:25                                        |     1 |     1 | low      |
| D2  | A reference response with the wrong JSON shape is cached as valid, so the viewer crashes during render instead of showing the load error, and the bad response is reused when the tab is reopened | apps/site/Packages/reference/Reference.tsx:17 (fetch cache), ReferenceView.tsx:12    |     2 |     1 | –        |
| D3  | A malformed or truncated JSON reference response on a 2xx status is reported as an unbuilt reference instead of a load error                                                                      | apps/site/Packages/reference/Reference.tsx:24                                        |     3 |     1 | –        |
| D4  | Rebuilding the reference leaves previously viewed packages stale until a full reload                                                                                                              | apps/site/Packages/reference/Reference.tsx:31 (loadReference)                        |     4 |     5 | medium   |
| D5  | Long import specifiers overflow the Overview facts column on phones                                                                                                                               | apps/site/Packages/Packages.module.css:149 (Overview facts styles)                   |     4 |     5 | medium   |
| D6  | Loading package documentation gives screen-reader users no status                                                                                                                                 | apps/site/Packages/Loading.tsx:14 (Loading)                                          |     4 |     1 | low      |
| D7  | Malformed reference payloads can pass requireReference validation and crash rendering                                                                                                             | apps/site/Packages/reference/Reference.tsx:16 (requireReference)                     |     5 |     4 | medium   |
| D8  | Reference artifacts for the wrong package are accepted and rendered under the requested package                                                                                                   | apps/site/Packages/reference/Reference.tsx:16 (requireReference)                     |     5 |     2 | medium   |
| D9  | Guide links cannot open a guide whose filename contains a space or non-ASCII text                                                                                                                 | apps/site/Packages/Guides.tsx:28 (Guides), apps/site/Packages/Guides.tsx:13 (Guides) |     5 |     2 | medium   |
| D10 | The core overview sends readers to a nonexistent site path for the export README                                                                                                                  | apps/site/Packages/Overview.tsx:41 (Overview)                                        |     7 |     2 | medium   |
| D11 | The labkit overview's Auto link leaves the overview                                                                                                                                               | apps/site/Packages/Overview.tsx:42 (Overview)                                        |     7 |     1 | medium   |
| D12 | Reference parameter details drop the rest marker shown in the declaration                                                                                                                         | apps/site/Packages/reference/Callable.tsx:14 (CallDetails)                           |     8 |     1 | low      |
| D13 | Reference entry navigation overflows on narrow phones                                                                                                                                             | apps/site/Packages/reference/Reference.module.css:18 (.entries)                      |    10 |     1 | low      |
