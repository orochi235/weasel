# apps.site.FrontPage: saturation

Repeated blind reviews of the area `apps.site.FrontPage` (10 files, 240 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report apps.site.FrontPage` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.29 |     0.2 |
|   3 | codex  |        1 |   1 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.13 |    $0.21 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| all sources | Chao2     |         3 |        2 |        3.0 |    0.7 |    50.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                            | where                                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Fixed 72 px unbroken wordmark overflows narrow or zoomed viewports, forcing horizontal scrolling; the narrow-width rule only changes card columns | apps/site/FrontPage/FrontPage.module.css:26 (masthead), apps/site/FrontPage/Wordmark.tsx:6 |     2 |     1 | –        |
| D2  | Under forced-colors the clipped-gradient wordmark letters after "w" lose their only fill and become invisible                                     | apps/site/FrontPage/Wordmark.module.css:24                                                 |     3 |     1 | –        |
