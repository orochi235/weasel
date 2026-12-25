# apps.site.FrontPage: saturation

Repeated blind reviews of the area `apps.site.FrontPage` (10 files, 240 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.73). The next defect should cost about $0.33. `skulkr scour report apps.site.FrontPage` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.15 |        – |     0.1 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.29 |     0.2 |
|   3 | codex  |        1 |   1 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.13 |    $0.21 |     0.2 |
|   4 | codex  |        4 |   4 |        6 |   6 |   0 |       17.3 |   11.3 |    88.2% | $0.28 |    $0.12 |     1.0 |
|   5 | codex  |        3 |   1 |        7 |   5 |   2 |       12.0 |    5.0 |    46.3% | $0.26 |    $0.14 |     0.9 |
|   6 | codex  |        1 |   0 |        7 |   5 |   1 |       11.2 |    4.2 |    46.3% | $0.24 |    $0.17 |     0.8 |
|   7 | codex  |        3 |   0 |        7 |   4 |   1 |        9.6 |    2.6 |    28.4% | $0.23 |    $0.20 |     0.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        5.4 |    0.4 |    13.6% |       – |
| all sources | Chao2     |         7 |        7 |        7.0 |    2.6 |    28.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                            | where                                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Fixed 72 px unbroken wordmark overflows narrow or zoomed viewports, forcing horizontal scrolling; the narrow-width rule only changes card columns | apps/site/FrontPage/FrontPage.module.css:26 (masthead), apps/site/FrontPage/Wordmark.tsx:6 |     2 |     1 | –        |
| D2  | Under forced-colors the clipped-gradient wordmark letters after "w" lose their only fill and become invisible                                     | apps/site/FrontPage/Wordmark.module.css:24                                                 |     3 |     1 | –        |
| D3  | Narrow viewports force link titles outside their cards                                                                                            | apps/site/FrontPage/FrontPage.module.css:63 (.links)                                       |     4 |     4 | low      |
| D4  | Get started's install step leaves its first scene with unresolved imports                                                                         | apps/site/FrontPage/GetStarted.tsx:13 (GetStarted)                                         |     4 |     2 | medium   |
| D5  | Get started's sections appear as peers of the article title in heading navigation                                                                 | apps/site/FrontPage/GetStarted.tsx:11 (GetStarted)                                         |     4 |     3 | low      |
| D6  | The wordmark loses five letters when printing suppresses background images                                                                        | apps/site/FrontPage/Wordmark.module.css:25 (.tail)                                         |     4 |     1 | low      |
| D7  | The version pill covers the end of the wordmark at narrow zoomed widths                                                                           | apps/site/FrontPage/FrontPage.module.css:33 (.version)                                     |     5 |     1 | low      |
