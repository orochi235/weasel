# apps.site.shell: saturation

Repeated blind reviews of the area `apps.site.shell` (25 files, 1923 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.08. `skulkr scour report apps.site.shell` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.01 |    $1.01 |     2.7 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.89 |    $0.95 |     3.0 |
|   3 | claude |        3 |   2 |        4 |   3 |   1 |        5.0 |    1.0 |    45.0% | $0.69 |    $0.65 |     2.0 |
|   4 | claude |        1 |   0 |        4 |   2 |   2 |        4.8 |    0.8 |    20.0% | $0.86 |    $0.86 |     3.2 |
|   5 | claude |        0 |   0 |        4 |   2 |   2 |        4.8 |    0.8 |    22.2% | $0.49 |    $0.98 |     2.4 |
|   6 | codex  |        1 |   1 |        5 |   3 |   2 |        6.9 |    1.9 |    33.8% | $0.22 |    $0.83 |     0.2 |
|   7 | codex  |        1 |   0 |        5 |   2 |   3 |        5.6 |    0.6 |    16.7% | $0.14 |    $0.86 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        4 |        4.8 |    0.8 |    22.2% |       – |
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         7 |        5 |        7.0 |    4.0 |    44.4% |       – |
| claude × codex | Chapman   |         – |        5 |        9.0 |    4.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                               | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|------:|-------:|------:|----------|
| D1  | A tag filter carried over from the other release page is applied with no chip to turn it off                                         | apps/site/ReleaseHistory.tsx:126 (useReleaseFilter) |     1 |      2 |     0 | medium   |
| D2  | The "Packages" nav link is not marked active on a package's own page, though "Releases" is marked active on its sub-page             | apps/site/SiteNav.tsx:67 (ownsPage)                 |     2 |      2 |     0 | low      |
| D3  | The site hardcodes the `Unreleased` label instead of reading the changelogs plugin's constant                                        | apps/site/ReleaseSection.tsx:18 (UNRELEASED)        |     3 |      1 |     0 | low      |
| D4  | The Features table leaves out the actions a preset's tools bind, though its own text says a canvas registers them                    | apps/site/Features/Features.tsx:76 (Features)       |     3 |      1 |     0 | low      |
| D5  | Opening the other release index link in a new tab keeps the version query param, so the same index reopens instead of the linked one | apps/site/ReleaseHistory.tsx:105                    |     6 |      0 |     2 | low      |
